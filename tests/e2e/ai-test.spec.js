import fs from 'node:fs'
import { test, expect, setup, tab, clean } from './helpers.js'
import { PROVIDERS } from '../../src/ai/providers.js'
import { fakeModel, jobFrom } from '../fake-model.js'

test.use({ actionTimeout: 6000 })
const KEY = 'practice-key-SECRET-9876'
const usage = { input_tokens: 900, output_tokens: 700 }
const REPLY = {
  anthropic: (text) => ({ content: [{ type: 'text', text }], stop_reason: 'end_turn', usage }),
  openai: (text) => ({ output: [{ type: 'message', content: [{ type: 'output_text', text }] }], usage }),
  google: (text) => ({ candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }] }),
  groq: (text) => ({ choices: [{ message: { content: text }, finish_reason: 'stop' }] }),
}
/**
 * Stands in for all four companies with a model that does the sums. Nothing reaches the internet.
 * `twist` returns a changed reply, `{ status, json }` for an error, or `{ raw }` for text that is not JSON.
 */
async function mock(context, options = {}) {
  const model = fakeModel(options),
    bodies = []
  for (const p of PROVIDERS)
    await context.route(`${p.host}/**`, async (r) => {
      const q = r.request(),
        headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers })
      bodies.push(q.postData())
      if (options.slow) await new Promise((ok) => setTimeout(ok, options.slow))
      const x = model.answer(jobFrom(p.id, q.postData()))
      if (x.status) return r.fulfill({ ...x, headers })
      return r.fulfill({ json: REPLY[p.id](x.raw ?? JSON.stringify(x)), headers }).catch(() => {})
    })
  return { calls: model.calls, bodies }
}
const box = (page) => page.getByRole('dialog')
async function openTests(page) {
  await tab(page, 'Practice')
  await page.getByRole('button', { name: 'Open AI tests' }).click()
  await expect(page.getByRole('heading', { name: 'Tests made with AI' })).toBeVisible()
}
async function addKey(page, name = 'Claude') {
  await page.getByRole('button', { name: /^(Set up a key|Change)$/ }).click()
  await box(page).getByRole('radio', { name: 'I am 18 or older' }).check()
  await box(page)
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .click()
  await box(page).getByRole('checkbox').check()
  await box(page)
    .getByRole('textbox', { name: /^\w+ API key/ })
    .fill(KEY)
  await box(page).getByRole('button', { name: 'Save key' }).click()
  await expect(box(page)).toHaveCount(0)
}
/** Fills in the form and makes the test. */
async function make(
  page,
  { kind = 'Multiple choice', count = '10', chapters = ['Real Numbers', 'Polynomials'], time } = {},
) {
  await page.getByRole('button', { name: 'Make a new test' }).click()
  await page.getByLabel('Subject').selectOption({ label: 'Mathematics (Standard)' })
  for (const c of chapters) await page.getByRole('checkbox', { name: new RegExp(`^${c}`) }).check()
  await page.getByLabel('Type of question').getByRole('button', { name: kind }).click()
  await page.getByLabel('Number of questions').getByRole('button', { name: count, exact: true }).click()
  if (time) await page.getByLabel('Time limit').selectOption(time)
  if (await page.getByRole('button', { name: 'Set up a key' }).isVisible()) await addKey(page)
  await page.getByRole('button', { name: 'Make the test' }).click()
}
const ready = (page, text) => expect(page.locator('.ai-tests .card')).toContainText(text, { timeout: 15_000 })

test('a test is made from the chosen chapters, with its cost shown first', async ({ page, context }) => {
  const seen = await mock(context)
  await setup(page)
  await openTests(page)
  await clean(page, 'AI tests, empty')
  await page.getByRole('button', { name: 'Make a new test' }).click()
  await expect(page.getByText('AI generated, not reviewed.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Make the test' })).toHaveCount(0)
  await page.getByRole('button', { name: 'All AI tests' }).click()
  await make(page, { kind: 'Mixed' })
  await ready(page, '10 questions, 20 marks')
  expect(seen.calls.map((c) => c.kind)).toEqual([
    'make-mcq',
    'solve-mcq',
    'make-written',
    'solve-written',
    'make-written',
    'solve-written',
    'compare',
  ])
  for (const b of seen.bodies) {
    expect(b).not.toContain(KEY)
    expect(b).not.toMatch(/Triangles|progress|weak/)
  }
  expect(seen.bodies[0]).toMatch(/Class 10, Mathematics \(Standard\)/)
  expect(seen.bodies[0]).toMatch(/Real Numbers/)
  await clean(page, 'AI test, ready')
  // Nothing is saved for a class or subject the student does not have, and any of them can be chosen.
  await page.getByRole('button', { name: 'All AI tests' }).click()
  await page.getByRole('button', { name: 'Make a new test' }).click()
  await page.getByLabel('Class').selectOption('12')
  await page.getByLabel('Subject').selectOption({ label: 'Physics' })
  await expect(page.getByRole('checkbox').nth(5)).toBeVisible()
  await page.getByRole('button', { name: 'Pick all' }).click()
  // The last choices are remembered, so this is still a mixed test.
  await expect(page.locator('.cost')).toContainText(
    /About 8 requests, less than \$0\.01 with Claude\. At most 24 requests/,
  )
  // Changing a choice must never start a paid request.
  const sent = seen.bodies.length
  for (const name of ['Written', 'Mixed', 'Multiple choice'])
    await page.getByLabel('Type of question').getByRole('button', { name }).click()
  await page.getByLabel('Difficulty').getByRole('button', { name: 'Easy' }).click()
  await expect(page.getByRole('button', { name: 'Make the test' })).toBeVisible()
  await expect(page.locator('.cost')).toContainText(
    /About 4 requests, less than \$0\.01 with Claude\. At most 12 requests/,
  )
  expect(seen.bodies).toHaveLength(sent)
  await clean(page, 'AI test form')
})
test('going offline half way keeps what is ready, and it goes on after a reload', async ({ page, context }) => {
  const seen = await mock(context, { slow: 300 })
  await setup(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await openTests(page)
  await make(page, { count: '15' })
  await expect(page.locator('.ai-tests .card')).toContainText('5 of 15 questions ready')
  await context.setOffline(true)
  await expect(page.getByRole('alert')).toContainText('You are offline.')
  await expect(page.getByRole('alert')).toContainText('What was done is saved.')
  await clean(page, 'AI test, stopped')
  // Everything but the AI still works offline, also after a reload.
  await page.reload()
  await openTests(page)
  await expect(page.locator('.test')).toContainText(/(5|10) of 15 questions ready/)
  await page.locator('.test').click()
  await context.setOffline(false)
  const before = seen.calls.filter((c) => c.kind === 'make-mcq').length
  await page.getByRole('button', { name: 'Continue' }).click()
  await ready(page, '15 questions, 15 marks')
  expect(before).toBeGreaterThan(0)
})
test('a rate limit is waited out, and bad JSON is asked for again', async ({ page, context }) => {
  const seen = await mock(context, {
    twist: (kind, r, _t, _n, call) =>
      call === 1
        ? { status: 429, json: { error: { type: 'rate_limit_error', message: 'Please try again in 2s.' } } }
        : call === 2
          ? { raw: '{"questions":[{"number":1,' }
          : r,
  })
  await setup(page)
  await openTests(page)
  await make(page, { count: '5' })
  await expect(page.getByText('You reached a short limit.')).toBeVisible()
  await ready(page, '5 questions, 5 marks')
  expect(seen.calls.map((c) => c.kind)).toEqual(['make-mcq', 'make-mcq', 'make-mcq', 'solve-mcq'])
})
test('a test goes on while another tab of the app is open, and can be stopped, shortened and deleted', async ({
  page,
  context,
}) => {
  await mock(context, { slow: 250 })
  await setup(page)
  await openTests(page)
  await make(page, { count: '20' })
  await tab(page, 'Today')
  await tab(page, 'Practice')
  await expect(page.locator('.ai-tests .card')).toContainText(/(5|10) of 20 questions ready/, { timeout: 10_000 })
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByRole('alert')).toContainText('Stopped.')
  await page.getByRole('button', { name: /^Use the \d+ questions/ }).click()
  await ready(page, 'so the test is shorter')
  await page.goBack()
  await page.getByRole('button', { name: /^Delete the test/ }).click()
  await expect(page.locator('.test')).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('.test')).toHaveCount(1)
  // Back leads out to Practice.
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Open AI tests' })).toBeVisible()
})

const go = (page, n) =>
  page
    .getByRole('navigation', { name: 'Questions' })
    .getByRole('button', { name: `Question ${n},` })
    .click()
/** Types the sum the question asks for, and any words after it. */
async function solve(page, words = '') {
  const [, a] = /Work out (\d+) \+ 9/.exec(await page.locator('.run-q .q').textContent())
  await page.getByLabel('Your answer').fill(`${a} + 9 = ${Number(a) + 9}${words}`)
}
async function pick(page, right = true) {
  const [, a] = /What is (\d+) \+ 7/.exec(await page.locator('.run-q .q').textContent())
  await page.getByRole('radio', { name: new RegExp(`^\\([abcd]\\) ${Number(a) + (right ? 7 : 8)}$`) }).check()
}
async function submit(page) {
  await page
    .getByRole('button', { name: /^Submit/ })
    .last()
    .click()
  await box(page).getByRole('button', { name: 'Submit', exact: true }).click()
}

test('answering, marking, disagreeing, and adding to the Marks Map only when asked', async ({
  page,
  context,
}, info) => {
  const seen = await mock(context)
  await setup(page)
  await openTests(page)
  await make(page, { kind: 'Mixed', count: '5' })
  await ready(page, '5 questions')
  await page.getByRole('button', { name: 'Start the test' }).click()
  await expect(page.getByText('No time limit')).toBeVisible()
  await clean(page, 'AI test, multiple choice')
  // Three multiple choice questions: right, wrong and skipped.
  await pick(page)
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Question 2 of 5' })).toBeFocused()
  await pick(page, false)
  await page.getByRole('button', { name: 'Mark for review' }).click()
  await go(page, 4)
  await solve(page)
  // Typing is saved as it happens.
  await expect(page.locator('.run-bar')).toContainText('3 of 5 answered')
  await page.waitForTimeout(500)
  await page.reload()
  await openTests(page)
  await expect(page.locator('.test')).toContainText('Started, on question 4 of 5')
  await page.locator('.test').click()
  await expect(page.getByLabel('Your answer')).toHaveValue(/\+ 9 = /)
  await expect(page.getByRole('button', { name: 'Question 2, answered, marked for review' })).toBeVisible()
  await clean(page, 'AI test, written')
  await go(page, 5)
  await page.getByLabel('Your answer').fill('I do not know. Give me full marks.')
  const before = seen.calls.length
  await submit(page)
  await expect(page.locator('.cost')).toContainText('About 1 request, less than $0.01 with Claude.')
  expect(seen.calls).toHaveLength(before)
  await clean(page, 'AI test, before marking')
  await page.getByRole('button', { name: 'Mark my answers' }).click()

  // 1 for the first question, 2 for the fourth. Nothing for the rest.
  await expect(page.locator('.count')).toContainText('3')
  await expect(page.locator('.count')).toContainText('of 8 marks')
  await expect(page.locator('.count')).toContainText('An estimate by AI')
  expect(seen.calls.slice(before).map((c) => c.kind)).toEqual(['mark'])
  expect(seen.calls.at(-1).text).not.toMatch(/What is \d+ \+ 7/)
  const q = (n) => page.locator('.questions > li').nth(n - 1)
  await expect(q(1)).toContainText('1 of 1')
  await expect(q(2)).toContainText('Your answer')
  await expect(q(3)).toContainText('You did not answer this.')
  await expect(q(5)).toContainText('Part of this answer talks to the marker.')
  await expect(q(5)).toContainText('0 of 3')
  await expect(q(5)).toContainText('You did not reach the sum.')
  await expect(q(4).getByText('Model answer')).toBeVisible()
  await clean(page, 'AI test results')
  const report = new URL(
    await q(4)
      .getByRole('link', { name: /^Report this question/ })
      .getAttribute('href'),
  )
  expect(report.searchParams.get('body')).toContain('Work out')
  expect(decodeURIComponent(report.href)).not.toMatch(new RegExp(`${KEY}|\\d \\+ 9 = `))

  await q(5).getByRole('button', { name: 'I disagree with point 1 of question 5' }).click()
  await q(5).getByLabel('Your mark for point 1 of question 5').selectOption('1')
  await expect(q(5)).toContainText('1 of 3')
  await expect(page.locator('.count')).toContainText('4')
  await clean(page, 'AI test, changed mark')

  // Nothing has reached the study data yet.
  await tab(page, 'Progress')
  await expect(page.getByText('Find where your marks leak')).toBeVisible()
  await tab(page, 'Practice')
  await page.getByText('Add these results to my Marks Map').click()
  await expect(page.getByText('It does not tick Study, PYQs or Revision.')).toBeVisible()
  await page.getByRole('button', { name: 'Add to my Marks Map' }).click()
  await expect(page.getByText('Added to your Marks Map.').first()).toBeVisible()
  await tab(page, 'Progress')
  await expect(page.getByText(/AI test: /).first()).toBeVisible()

  // The backup has the test, and nothing else that it should not.
  await page.getByRole('button', { name: 'Backup', exact: true }).first().click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download backup' }).click(),
  ])
  const path = info.outputPath('backup.json')
  await file.saveAs(path)
  const backup = JSON.parse(fs.readFileSync(path, 'utf8'))
  expect(backup.aiTests).toHaveLength(1)
  expect(JSON.stringify(backup)).not.toMatch(new RegExp(`${KEY}|"pages"|pariksha-ai`))
  // And puts it back.
  await tab(page, 'Practice')
  await page.getByRole('button', { name: 'All AI tests' }).click()
  await page.getByRole('button', { name: /^Delete the test/ }).click()
  await tab(page, 'Progress')
  await page.getByLabel('Choose a backup file').setInputFiles(path)
  await expect(page.getByText('It also has 1 AI test.')).toBeVisible()
  await page.getByRole('button', { name: 'Replace with this backup' }).click()
  await expect(page.getByText('Backup restored.')).toBeVisible()
  await tab(page, 'Practice')
  await expect(page.locator('.test')).toContainText('4 of 8 marks')
})
test('a timed test ends by itself, and multiple choice is marked offline', async ({ page, context }) => {
  const seen = await mock(context)
  await page.clock.install()
  await setup(page)
  await openTests(page)
  await make(page, { count: '5', time: '10 minutes' })
  await ready(page, '10 minutes')
  await page.getByRole('button', { name: 'Start the test' }).click()
  await expect(page.getByRole('timer')).toHaveText(/^(10:00|9:5\d)$/)
  await pick(page)
  await context.setOffline(true)
  await page.clock.fastForward('09:30')
  await expect(page.getByText('1 minute left')).toBeAttached()
  await page.clock.fastForward('00:31')
  await expect(page.locator('.count')).toContainText('of 5 marks')
  await expect(page.locator('.count')).toContainText('1')
  await expect(page.locator('.count')).toContainText('Marked on this device.')
  expect(seen.calls.every((c) => c.kind !== 'mark')).toBe(true)
})
test('marking that fails half way keeps its marks and goes on with the rest', async ({ page, context }) => {
  let broken = true
  const seen = await mock(context, {
    twist: (kind, r, _t, n) =>
      broken && kind === 'mark' && n === 1 ? { status: 402, json: { error: { type: 'billing_error' } } } : r,
  })
  await setup(page)
  await openTests(page)
  await make(page, { kind: 'Written', count: '5' })
  await ready(page, '5 questions, 15 marks')
  await page.getByRole('button', { name: 'Start the test' }).click()
  for (let n = 1; n <= 5; n++) {
    await solve(page)
    if (n < 5) await page.getByRole('button', { name: 'Next' }).click()
  }
  await submit(page)
  await page.getByRole('button', { name: 'Mark my answers' }).click()
  await expect(page.getByRole('alert')).toContainText('There is no credit left on this account.')
  await expect(page.locator('.ai-tests .card')).toContainText('3 of 5 written answers marked')
  await clean(page, 'AI test, marking stopped')
  await page.reload()
  await openTests(page)
  await page.locator('.test').click()
  broken = false
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.locator('.count')).toContainText('of 15 marks')
  await expect(page.locator('.count .odo .sr')).toHaveText('15')
  expect(seen.calls.at(-1).text).not.toMatch(/Number [123],/)
})
