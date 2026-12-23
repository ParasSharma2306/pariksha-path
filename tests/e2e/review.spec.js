import fs from 'node:fs'
import { faults } from '../../scripts/reviews.js'
import { test, expect, setup, tab, clean } from './helpers.js'

const work = (page, name) => page.getByRole('button', { name, exact: true })
test('a teacher checks a set and some cards, and downloads a file the build accepts', async ({ page }) => {
  await page.goto('/review')
  await expect(page.getByRole('heading', { name: 'Check questions for students' })).toBeVisible()
  const down = work(page, 'Download my review file')
  await expect(down).toBeDisabled()
  await page.getByLabel('Your public username').fill('asha rao')
  await expect(page.getByText('Use only letters')).toBeVisible()
  await page.getByLabel('Your public username').fill('asha_rao')
  await expect(page.getByText('Loading the cards')).toHaveCount(0)
  await clean(page, 'review list')

  await work(page, 'Check HCF and LCM').click()
  await expect(page.getByText('Sample 1 of 12')).toBeVisible()
  for (let i = 1; i <= 12; i++) {
    await expect(page.getByText(`Sample ${i} of 12`)).toBeVisible()
    // The answer is hidden first, so that people work it out.
    await expect(work(page, 'It is right')).toHaveCount(0)
    await work(page, 'Show the answer').click()
    if (i === 1) await clean(page, 'review sample')
    await work(page, 'It is right').click()
    // Half way, the page is closed and opened again.
    if (i === 6) {
      await page.reload()
      await expect(page.getByText('6 of 12 checked')).toBeVisible()
      await work(page, 'Check HCF and LCM').click()
    }
  }
  await expect(work(page, 'Approve this set')).toBeDisabled()
  await page.getByLabel('I worked these out myself').check()
  await work(page, 'Approve this set').click()
  await expect(page.getByText('Approved.')).toBeVisible()
  await work(page, 'Back to the list').click()

  await work(page, 'Check Quadratic equations').click()
  await work(page, 'Show the answer').click()
  await work(page, 'Something is wrong').click()
  await page.getByLabel('What is wrong?').fill('The sign of c is wrong')
  await clean(page, 'review report')
  await work(page, 'Report and go on').click()
  await expect(page.getByText('Sample 2 of 12')).toBeVisible()
  await work(page, 'Back to the list').click()

  await work(page, 'Check Mathematics (Standard) cards').click()
  await clean(page, 'review card')
  await work(page, 'It is right').click()
  await expect(page.getByText('Card 2 of 13')).toBeVisible()
  await work(page, 'Something is wrong').click()
  await page.getByLabel('What is wrong?').fill('Not in the syllabus')
  await work(page, 'Report and go on').click()
  await work(page, 'Back to the list').click()
  await expect(page.getByText('2 approved, 2 reported')).toBeVisible()

  const [d] = await Promise.all([page.waitForEvent('download'), down.click()])
  expect(d.suggestedFilename()).toMatch(/^asha_rao-\d{4}-\d\d-\d\d\.json$/)
  const r = JSON.parse(fs.readFileSync(await d.path(), 'utf8'))
  expect(faults(r)).toEqual([])
  expect(r.approved[0]).toEqual({ id: 'hcf-lcm', version: 1 })
  expect(r.approved[1]).toMatchObject({ id: '10-041.card-1' })
  expect(r.reports[0]).toMatchObject({
    id: 'quadratic-equations',
    version: 1,
    level: 'easy',
    note: 'The sign of c is wrong',
  })
  expect(r.reports[0].question).toContain('discriminant')
  // Reviewing is not studying: nothing was added to the student's data.
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Choose subjects' })).toBeVisible()
})
test('the preview tells search engines to stay away, and links to the review page', async ({ page }) => {
  await setup(page, 'Class 12')
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex')
  await tab(page, 'Practice')
  await work(page, 'Check questions').click()
  await work(page, 'Class 12').click()
  await expect(work(page, 'Check Chemical kinetics')).toBeVisible()
  await work(page, 'Go to the app').click()
  await expect(page.getByRole('button', { name: 'Check questions' })).toBeVisible()
})
