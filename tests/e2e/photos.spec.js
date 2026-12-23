import { test, expect, setup, tab, clean } from './helpers.js'
import { PROVIDERS } from '../../src/ai/providers.js'
import { fakeModel, jobFrom } from '../fake-model.js'
import { makePDF, takePhoto } from '../photos.js'

test.use({ actionTimeout: 6000 })
const usage = { input_tokens: 900, output_tokens: 700 }
/** Claude only, with a model that does the sums. Text replies come from `says`. */
async function mock(context, options = {}) {
  const model = fakeModel(options),
    bodies = []
  for (const p of PROVIDERS)
    await context.route(`${p.host}/**`, async (r) => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers })
      const body = r.request().postData(),
        job = jobFrom(p.id, body)
      bodies.push({ id: p.id, body, job })
      const text = job.schema ? JSON.stringify(model.answer(job)) : options.says
      return r.fulfill({ json: { content: [{ type: 'text', text }], stop_reason: 'end_turn', usage }, headers })
    })
  return { calls: model.calls, bodies }
}
/** Saves a key the way the app does, without going through the screens each time. */
async function use(page, id) {
  // The first save has to be on the device before the page is opened again.
  await page.waitForTimeout(600)
  await page.addInitScript((id) => {
    localStorage.setItem(
      'pariksha-ai',
      JSON.stringify({ adult: true, using: id, keys: { [id]: 'test-key' }, seen: {}, used: { day: '', n: 0 } }),
    )
  }, id)
}
const box = (page) => page.getByRole('dialog')
const words = (question, text, x = {}) => ({ question, text, continues: false, drawing: '', ...x })
const ask = (number, text, marks, x = {}) => ({ number, text, marks, continues: false, chapter: '', ...x })

test('the card on Practice explains what is missing, and never just hides photos', async ({ page, context }) => {
  const seen = await mock(context)
  await setup(page)
  await tab(page, 'Practice')
  const card = page.locator('.sheet-card')
  await expect(card.getByRole('button', { name: 'Add photos' })).toBeInViewport({ ratio: 1 })
  await card.getByRole('button', { name: 'Add photos' }).click()
  await expect(page.getByRole('heading', { name: 'Check my answer sheet' })).toBeVisible()
  await expect(page.getByText('You have not set one up yet.')).toBeVisible()
  for (const name of ['Add photos or a PDF', 'Photo of the questions', 'Photo of my answers', 'Photo of the scheme'])
    await expect(page.getByRole('button', { name })).toBeDisabled()
  await clean(page, 'answer sheet without a key')
  await page.getByRole('button', { name: 'Set up a key' }).click()
  await expect(box(page).getByText('How old are you?')).toBeVisible()
  await box(page).getByRole('button', { name: 'Close' }).click()
  // Back leads out to Practice, because the student came straight here.
  await page.goBack()
  await expect(card).toBeVisible()

  await use(page, 'groq')
  await page.reload()
  await card.getByRole('button', { name: 'Add photos' }).click()
  await expect(page.getByText('Groq reads only text, so it cannot read photos.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Photo of my answers' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Change provider' })).toBeVisible()
  await page.locator('.ai-tests').getByRole('button', { name: 'Practice' }).click()
  // The choice when making a test is grey too, with the reason.
  await page.getByRole('button', { name: 'Open AI tests' }).click()
  await page.getByRole('button', { name: 'Make a new test' }).click()
  await page.getByLabel('Type of question').getByRole('button', { name: 'Written' }).click()
  await expect(page.getByRole('button', { name: 'Write on paper' })).toBeDisabled()
  await expect(page.getByText('To write on paper: Groq reads only text')).toBeVisible()
  await clean(page, 'make a test with Groq')
  expect(seen.bodies).toEqual([])
})

test('any paper: a PDF of questions, photos of answers and a scheme, confirmed before marking', async ({
  page,
  context,
}) => {
  const seen = await mock(context, {
    paper: [
      { parts: [ask('1', 'Work out 10 + 9.', 2, { chapter: 'c1' }), ask('2', 'Work out 11 + 9.', 0)] },
      { parts: [ask('3', 'Work out 12 + 9.', 3)] },
    ],
    pages: [{}, { parts: [words('1', '10 + 9 = 19'), words('2', '11 + 9 = 20'), words('3', 'I think 5')] }],
    scheme: [
      {},
      {},
      { parts: [{ number: '1', continues: false, points: [{ text: 'Sum 19', marks: 2, diagram: false }] }] },
    ],
  })
  await setup(page)
  await use(page, 'anthropic')
  await page.reload()
  await tab(page, 'Practice')
  await page.locator('.sheet-card').getByRole('button').click()
  await expect(page.getByLabel('Subject')).toBeVisible()
  await page.getByLabel('Subject').selectOption({ label: 'Mathematics (Standard)' })
  await clean(page, 'answer sheet, empty')
  await page.getByLabel('Choose files of the questions').setInputFiles(makePDF(1, { locked: true }))
  await expect(page.getByText('This PDF is locked, so it cannot be read.')).toBeVisible()
  await page.getByLabel('Choose files of the questions').setInputFiles(makePDF(2, { name: 'Unit test 2.pdf' }))
  await expect(page.getByRole('list', { name: 'Pages: The question paper' }).getByRole('listitem')).toContainText(
    '2 pages',
  )
  await expect(page.getByText('A PDF is sent as it is and cannot be cropped here.')).toBeVisible()
  await expect(page.getByText('Add your answers first.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Read 2 pages' })).toBeDisabled()
  await page.getByLabel('Choose files of my answers').setInputFiles(await takePhoto(page, { lines: ['1) 19'] }))
  await expect(page.getByText('so the result is a rougher estimate')).toBeVisible()
  await page.getByLabel('Choose files of the scheme').setInputFiles(await takePhoto(page, { lines: ['scheme'] }))
  await expect(page.getByText('so the result is a rougher estimate')).toHaveCount(0)
  await expect(page.locator('.cost')).toContainText('About 3 requests')
  expect(seen.bodies).toHaveLength(0)
  await clean(page, 'answer sheet with pages')

  await page.getByRole('button', { name: 'Read 4 pages' }).click()
  await expect(page.getByText('Are these the questions, and are the maximum marks right?')).toBeVisible()
  expect(seen.calls.map((c) => c.kind)).toEqual(['paper', 'read', 'scheme'])
  expect(seen.bodies[0].body).toContain('application/pdf')
  // The paper gave no marks for question 2, so the student has to.
  await expect(page.getByRole('alert')).toContainText('Add the maximum marks for question 2.')
  const yes = page.getByRole('button', { name: 'Yes, these are right' })
  await expect(yes).toBeDisabled()
  await clean(page, 'confirm the questions')
  await page.getByRole('spinbutton', { name: 'Maximum marks for question 2' }).fill('2')
  await expect(page.getByText('3 questions, 7 marks')).toBeVisible()
  await expect(page.getByText('2 questions were not found in the marking scheme.')).toBeVisible()
  await page.getByRole('button', { name: /^3\. Work out/ }).click()
  await page.getByRole('textbox', { name: 'Question 3' }).fill('Work out 13 + 9.')
  await clean(page, 'change a question')

  // Still there after a reload.
  await page.waitForTimeout(500)
  await page.reload()
  await page.getByRole('button', { name: 'Open AI tests' }).click()
  await page.locator('.test').click()
  await expect(page.getByText('3 questions, 7 marks')).toBeVisible()
  await yes.click()
  await expect(page.getByText('Check what was read from your photos.')).toBeVisible()
  await expect(page.getByLabel('Your answer to question 2')).toHaveValue('11 + 9 = 20')
  // One request writes points for the two questions without them, and one marks all three.
  await expect(page.locator('.cost')).toContainText('About 2 requests')
  await page.getByRole('button', { name: 'Mark my answers' }).click()
  await expect(page.locator('.count .odo .sr')).toHaveText('4')
  await expect(page.locator('.count')).toContainText('of 7 marks')
  expect(seen.calls.slice(3).map((c) => c.kind)).toEqual(['plan', 'mark'])
  // The points are written from the corrected question, and without the answers.
  expect(seen.calls[3].text).toContain('Work out 13 + 9.')
  expect(seen.calls[3].text).not.toContain('I think 5')
  await expect(page.getByText('Marked by AI, not by a teacher.')).toBeVisible()
  const report = await page
    .getByRole('link', { name: /^Report bad marking/ })
    .first()
    .getAttribute('href')
  expect(decodeURIComponent(report)).not.toMatch(/Work.out|19/)
  await clean(page, 'results of a paper')
})

test('photos for single questions during a test, and typing instead', async ({ page, context }) => {
  const seen = await mock(context, {
    pages: [{ parts: [words('', '10 + 9 = 19')] }, { parts: [words('', '12 + 9 = 21')] }],
  })
  await setup(page)
  await use(page, 'anthropic')
  await page.reload()
  await tab(page, 'Practice')
  await page.getByRole('button', { name: 'Open AI tests' }).click()
  await page.getByRole('button', { name: 'Make a new test' }).click()
  await page.getByLabel('Subject').selectOption({ label: 'Mathematics (Standard)' })
  await page.getByRole('checkbox', { name: /^Real Numbers/ }).check()
  await page.getByLabel('Type of question').getByRole('button', { name: 'Written' }).click()
  await page.getByLabel('Number of questions').getByRole('button', { name: '5', exact: true }).click()
  await page.getByRole('button', { name: 'Write on paper' }).click()
  await clean(page, 'make a test on paper')
  await page.getByRole('button', { name: 'Make the test' }).click()
  await page.getByRole('button', { name: 'Start the test' }).click()
  await expect(page.getByText('Answer on paper.')).toBeVisible()
  await expect(page.getByLabel('Your answer')).toHaveCount(0)
  await page.getByLabel('Add photo of question 1').setInputFiles(await takePhoto(page))
  await expect(page.getByRole('list', { name: 'Photos for question 1' }).getByRole('listitem')).toHaveCount(1)
  await expect(page.locator('.run-bar')).toContainText('1 of 5 answered')
  await clean(page, 'a question with its photo')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('checkbox', { name: 'I wrote this on paper' }).check()
  await expect(page.locator('.run-bar')).toContainText('2 of 5 answered')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Type it instead' }).click()
  await page.getByLabel('Your answer').fill('typed')
  await page
    .getByRole('button', { name: /^Submit/ })
    .last()
    .click()
  await box(page).getByRole('button', { name: 'Submit', exact: true }).click()
  const row = (n) => page.locator('.each li').filter({ hasText: `Question ${n}` })
  await expect(row(1)).toContainText('1 photo')
  await expect(row(2)).toContainText('On paper, no photo yet')
  await expect(row(3)).toContainText('typed')
  await page.getByLabel('Add photo of question 3').setInputFiles(await takePhoto(page))
  await expect(row(3)).toContainText('typed, 1 photo')
  await clean(page, 'hand in with photos')
  await page.getByRole('button', { name: 'Read 2 pages' }).click()
  // Nobody wrote a number, and still each photo went to its question.
  await expect(page.getByLabel('Your answer to question 1')).toHaveValue('10 + 9 = 19')
  await expect(page.getByLabel('Your answer to question 3')).toHaveValue('typed\n12 + 9 = 21')
  await expect(page.getByText('Which question is this?')).toHaveCount(0)
  expect(seen.calls.filter((c) => c.kind === 'read')).toHaveLength(1)
})

test('AI help marks one answer from a photo', async ({ page, context }) => {
  const seen = await mock(context, {
    pages: [{ parts: [words('', 'x = 4', { drawing: 'a graph' })] }],
    says: 'Marks: 2 out of 3',
  })
  await setup(page)
  await tab(page, 'Practice')
  await page.getByRole('button', { name: 'Get AI help' }).click()
  await box(page)
    .getByRole('radio', { name: /^Mark from a photo/ })
    .check()
  await expect(box(page).getByRole('button', { name: 'Take a photo' })).toBeDisabled()
  await expect(box(page).getByText('You have not set one up yet.')).toBeVisible()
  await clean(page, 'mark from a photo, no key')
  await use(page, 'anthropic')
  await page.reload()
  await page.getByRole('button', { name: 'Get AI help' }).click()
  await box(page).getByLabel('Question', { exact: true }).fill('Draw y = x and find x.')
  await box(page)
    .getByRole('radio', { name: /^Mark from a photo/ })
    .check()
  await box(page).getByRole('button', { name: 'Ask Claude' }).click()
  await expect(box(page).getByRole('alert')).toContainText('Read your photo first.')
  await box(page)
    .getByLabel('Choose photos')
    .setInputFiles(await takePhoto(page))
  await expect(box(page).getByRole('img', { name: 'Photo 1 of your answer' })).toBeVisible()
  await clean(page, 'mark from a photo')
  await box(page).getByRole('button', { name: 'Read my photo' }).click()
  await expect(box(page).getByRole('textbox', { name: 'Your answer' })).toHaveValue('x = 4')
  expect(seen.bodies[0].job.text).toBe('Copy out page 1.')
  await box(page).getByRole('textbox', { name: 'Your answer' }).fill('x = 4, checked')
  await box(page).getByRole('spinbutton', { name: 'Marks for this question' }).fill('3')
  await box(page).getByRole('button', { name: 'Ask Claude' }).click()
  await expect(box(page).getByText('Marks: 2 out of 3', { exact: true })).toBeVisible()
  // The drawing goes along, because words cannot hold it.
  expect(seen.bodies[1].job.images).toHaveLength(1)
  expect(seen.bodies[1].job.text).toContain('x = 4, checked')
})
