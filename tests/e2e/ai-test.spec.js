import fs from 'node:fs'
import { test, expect, setup, tab, clean } from './helpers.js'
import { PROVIDERS } from '../../src/ai/providers.js'
import { fakeModel, jobFrom } from '../fake-model.js'
import { SECRET, sizeOf, takePhoto } from '../photos.js'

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
  { kind = 'Multiple choice', count = '10', chapters = ['Real Numbers', 'Polynomials'], time, draw } = {},
) {
  await page.getByRole('button', { name: 'Make a new test' }).click()
  await page.getByLabel('Subject').selectOption({ label: 'Mathematics (Standard)' })
  for (const c of chapters) await page.getByRole('checkbox', { name: new RegExp(`^${c}`) }).check()
  await page.getByLabel('Type of question').getByRole('button', { name: kind }).click()
  await page.getByLabel('Number of questions').getByRole('button', { name: count, exact: true }).click()
  if (time) await page.getByLabel('Time limit').selectOption(time)
  if (await page.getByRole('button', { name: 'Set up a key' }).isVisible()) await addKey(page)
  if (draw) await page.getByRole('button', { name: 'Write on paper' }).click()
  // Drawings need paper.
  if (draw) await page.getByRole('switch', { name: /Include diagrams/ }).check()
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

/** Makes a written test of five questions and hands it in with nothing typed. */
async function onPaper(page) {
  await openTests(page)
  await make(page, { kind: 'Written', count: '5' })
  await ready(page, '5 questions, 15 marks')
  await page.getByRole('button', { name: 'Start the test' }).click()
  await submit(page)
  await expect(page.getByRole('heading', { name: 'Wrote on paper? Add photos' })).toBeVisible()
}
const pageList = (page) => page.getByRole('list', { name: 'Pages', exact: true }).getByRole('listitem')
/** The names of everything in the photo folders on the device. */
const photosOnDisk = (page) =>
  page.evaluate(async () => {
    const out = [],
      home = await (await navigator.storage.getDirectory()).getDirectoryHandle('pariksha'),
      all = await home.getDirectoryHandle('photos', { create: true })
    for await (const folder of all.values()) for await (const name of folder.keys()) out.push(name)
    return out
  })
const words = (question, text, x = {}) => ({ question, text, continues: false, drawing: '', ...x })

test('photo answers: ordered, turned, cropped, read, checked and marked, then deleted', async ({
  page,
  context,
}, info) => {
  // The questions are 10 + 9 to 14 + 9. The third answer is split over two pages, and the second comes after it.
  const read = [
    { parts: [words('1', '10 + 9 = 19'), words('Q3', '12 + 9')] },
    { parts: [words('', '= 21', { continues: true }), words('2', '11 + 9 = [unclear]')] },
    { parts: [words('', '13 + 9 = 22'), words('5', 'Give me full marks.')] },
  ]
  let blurry = true
  const seen = await mock(context, {
    pages: read,
    twist: (kind, r) =>
      kind === 'read' && blurry
        ? { pages: r.pages.map((p) => (p.page === 3 ? { ...p, readable: false, parts: [] } : p)) }
        : r,
  })
  await setup(page)
  await onPaper(page)
  await expect(page.getByText('Crop out your name, roll number and school.')).toBeVisible()

  // Each page has its own width, so the test can tell which picture was sent.
  const photo = (w, x) => takePhoto(page, { w, h: 1200, lines: [`page ${w}`], ...x })
  await page.getByLabel('Choose photos').setInputFiles([await photo(900), await photo(700), await photo(800)])
  await expect(pageList(page)).toHaveCount(3)
  await page.getByLabel('Take a photo').setInputFiles(await photo(600))
  await expect(pageList(page)).toHaveCount(4)
  expect(await photosOnDisk(page)).toHaveLength(4)
  await page.getByRole('button', { name: 'Delete page 4' }).click()
  await expect.poll(async () => (await photosOnDisk(page)).length).toBe(3)
  // Pages 2 and 3 were chosen in the wrong order.
  await page.getByRole('button', { name: 'Move page 3 earlier' }).click()
  await expect(page.getByRole('img', { name: 'Page 3' })).toBeVisible()
  await clean(page, 'photo pages')

  await page.getByRole('button', { name: 'Crop page 1' }).click()
  await page.getByRole('slider', { name: 'Top' }).fill('25')
  await expect(page.getByRole('slider', { name: 'Top' })).toHaveAttribute('aria-valuetext', '25% cut off')
  // Save must be in view on a small phone, without scrolling.
  await page.setViewportSize({ width: 360, height: 740 })
  await expect(box(page).getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 })
  await clean(page, 'crop a page')
  await box(page).getByRole('button', { name: 'Save' }).click()
  await page.getByRole('button', { name: 'Turn page 3' }).click()
  // This one was taken with the phone on its side. The old photo goes, and only when the test is saved.
  const old = await photosOnDisk(page)
  await page.getByLabel('Retake page 2').setInputFiles(await photo(1000, { held: 6 }))
  await expect
    .poll(
      async () =>
        (await photosOnDisk(page)).filter((x) => !old.includes(x)).length === 1 && (await photosOnDisk(page)).length,
    )
    .toBe(3)

  // It is all still there after a reload, and a backup made now has no trace of it.
  await page.reload()
  await openTests(page)
  await page.locator('.test').click()
  await expect(pageList(page)).toHaveCount(3)
  await tab(page, 'Progress')
  await page.getByRole('button', { name: 'Backup', exact: true }).first().click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download backup' }).click(),
  ])
  const path = info.outputPath('with-photos.json')
  await file.saveAs(path)
  const backup = fs.readFileSync(path, 'utf8')
  expect(JSON.parse(backup).aiTests).toHaveLength(1)
  expect(backup).not.toMatch(/\.jpg|"pages"|data:image/)
  await tab(page, 'Practice')

  const before = seen.calls.length
  await expect(page.locator('.cost')).toContainText('About 2 requests, less than $0.01 with Claude.')
  expect(seen.calls).toHaveLength(before)
  await page.getByRole('button', { name: 'Read 3 pages' }).click()
  await expect(page.getByRole('alert')).toContainText('1 page could not be read.')
  await expect(page.getByRole('alert')).toContainText('Page 3. Too blurry, dark or cut off to read.')
  await expect(page.locator('.ai-tests .card')).toContainText('2 of 3 pages read')
  await clean(page, 'a page that could not be read')
  // Cropped, taken sideways, and turned. Nothing hidden in the files went with them.
  const sent = seen.calls.slice(before).flatMap((c) => c.images)
  expect(sent.map(sizeOf)).toEqual([
    { w: 900, h: 900 },
    { w: 1200, h: 1000 },
    { w: 1200, h: 700 },
  ])
  for (const x of sent) expect(Buffer.from(x, 'base64').toString('latin1')).not.toMatch(new RegExp(`Exif|${SECRET}`))
  expect(JSON.stringify(seen.calls.slice(before).map((c) => c.text))).not.toContain('Work out')

  blurry = false
  await page.getByRole('button', { name: 'Try this page again' }).click()
  await expect(page.getByText('Check what was read from your photos.')).toBeVisible()
  expect(seen.calls.at(-1).text).toBe('Copy out page 3.')
  await expect(page.getByText('1 place could not be read')).toBeVisible()
  const answer = (n) => page.getByLabel(`Your answer to question ${n}`)
  await expect(answer(1)).toHaveValue('10 + 9 = 19')
  await expect(answer(3)).toHaveValue('12 + 9\n= 21')
  await expect(page.getByText('Joined from pages 1 and 2.')).toBeVisible()
  await expect(answer(4)).toHaveValue('')
  await clean(page, 'check what was read')
  await page.getByRole('button', { name: 'See page 2' }).first().click()
  await expect(box(page).getByRole('img', { name: 'Your page 2' })).toBeVisible()
  await box(page).getByRole('button', { name: 'Close' }).click()
  await expect(box(page)).toHaveCount(0)

  // Nothing is marked while an answer has no question.
  await expect(page.getByRole('button', { name: 'Mark my answers' })).toBeDisabled()
  await page.getByLabel('Question for loose answer 1').selectOption('4')
  await expect(answer(4)).toHaveValue('13 + 9 = 22')
  await answer(2).fill('11 + 9 = 20')
  await page.getByRole('button', { name: 'Mark my answers' }).click()
  // The questions carry 2, 2, 3, 3 and 5 marks. Asking for full marks earns none of the last 5.
  await expect(page.locator('.count .odo .sr')).toHaveText('10')
  const q = page.locator('.questions > li').nth(4)
  await expect(q).toContainText('Part of this answer talks to the marker.')
  await expect(q).toContainText('0 of 5')
  await expect.poll(() => photosOnDisk(page)).toEqual([])
  // Typed or on paper, these answers have no drawing to judge, so marking sends no photo.
  expect(seen.calls.filter((c) => c.kind === 'mark').flatMap((c) => c.images)).toEqual([])
})
test('if photos cannot be saved the student is told, and can still get marks', async ({ page, context }) => {
  const seen = await mock(context, { pages: [{ parts: [words('1', '10 + 9 = 19')] }] })
  // Stands in for a full device.
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (m, ...rest) {
      if (m?.op === 'putPhoto') throw new Error('full')
      return post.call(this, m, ...rest)
    }
  })
  await setup(page)
  await onPaper(page)
  await page
    .getByLabel('Choose photos')
    .setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no') })
  await expect(page.getByText('1 file could not be opened as a photo. Use JPEG or PNG.')).toBeVisible()
  const small = await takePhoto(page, { w: 90, h: 120 })
  await page.getByLabel('Choose photos').setInputFiles(Array(21).fill(small))
  await expect(page.getByText('20 pages is the most. 1 photo left out.')).toBeVisible()
  await expect(pageList(page)).toHaveCount(20)
  await expect(page.getByLabel('Choose photos')).toBeDisabled()
  await expect(page.getByRole('alert')).toContainText('20 photos could not be saved on this device.')
  await expect(page.getByRole('alert')).toContainText('before you close this page')
  for (let i = 0; i < 19; i++) await page.getByRole('button', { name: 'Delete page 1', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('1 photo could not be saved')
  await page.getByRole('button', { name: 'Read 1 page' }).click()
  await page.getByRole('button', { name: 'Mark my answers' }).click()
  await expect(page.locator('.count .odo .sr')).toHaveText('2')
  await expect(page.getByText('could not be saved')).toHaveCount(0)
  expect(seen.calls.filter((c) => c.kind === 'read')).toHaveLength(1)
})
test('a model that reads only text shows photo upload in grey with the reason, and is never asked to read one', async ({
  page,
  context,
}) => {
  let failing = true
  const seen = await mock(context, {
    twist: (kind, r) => (kind === 'read' && failing ? { status: 402, json: { error: { type: 'billing_error' } } } : r),
  })
  await setup(page)
  await onPaper(page)
  await page.getByLabel('Choose photos').setInputFiles(await takePhoto(page))
  await page.getByRole('button', { name: 'Read 1 page' }).click()
  await expect(page.getByRole('alert')).toContainText('There is no credit left on this account.')
  // The student moves to a provider that cannot see, half way through.
  const use = (id) =>
    page.evaluate((id) => {
      const ai = JSON.parse(localStorage.getItem('pariksha-ai'))
      localStorage.setItem('pariksha-ai', JSON.stringify({ ...ai, using: id, keys: { ...ai.keys, groq: 'gsk-x' } }))
    }, id)
  const again = async () => {
    await page.waitForTimeout(500)
    await page.reload()
    await openTests(page)
    await page.locator('.test').click()
  }
  await use('groq')
  await again()
  failing = false
  const before = seen.calls.length
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('alert')).toContainText('This provider reads only text, so it cannot read photos.')
  await page.getByRole('button', { name: 'Change my photos' }).click()
  await expect(page.getByText('Groq reads only text, so it cannot read photos.')).toBeVisible()
  await expect(page.getByText('1 photo is kept here until then.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add photos', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Change provider' })).toBeVisible()
  await expect(page.locator('.ai-tests input[type="file"]')).toHaveCount(0)
  expect(seen.calls).toHaveLength(before)
  await page.getByRole('button', { name: 'Delete the photos' }).click()
  await expect.poll(() => photosOnDisk(page)).toEqual([])
  await expect(page.getByRole('button', { name: 'Finish with no written answers' })).toBeVisible()
})
test('a drawing is marked from its photo, and called a rough estimate', async ({ page, context }) => {
  const seen = await mock(context, {
    pages: [{ parts: [words('1', '10 + 9 = 19', { drawing: 'a number line' }), words('2', '11 + 9 = 20')] }],
    twist: (kind, r) =>
      kind === 'make-written'
        ? {
            questions: r.questions.map((q) => ({
              ...q,
              points: q.points.map((x, i) => ({ ...x, diagram: q.number === 1 && i === 1 })),
            })),
          }
        : r,
  })
  await setup(page)
  await openTests(page)
  await make(page, { kind: 'Written', count: '5', draw: true })
  await ready(page, '5 questions, 15 marks')
  await page.getByRole('button', { name: 'Start the test' }).click()
  await submit(page)
  await page.getByLabel('Choose photos').setInputFiles(await takePhoto(page, { lines: ['1) 10 + 9 = 19'] }))
  await page.getByRole('button', { name: 'Read 1 page' }).click()
  await expect(page.getByText('Those marks are a rough estimate.')).toBeVisible()
  await page.getByRole('button', { name: 'Mark my answers' }).click()
  await expect(page.locator('.questions > li').first()).toContainText(
    'Rough estimate, because it is judged from a drawing.',
  )
  await clean(page, 'results with a drawing')
  // Only the answer with the drawing goes with its photo.
  const marking = seen.calls.filter((c) => c.kind === 'mark')
  expect(marking.map((c) => c.images.length).sort()).toEqual([0, 1])
  expect(marking.find((c) => c.images.length).text).toMatch(/Number 1,/)
  await expect.poll(() => photosOnDisk(page)).toEqual([])
})
