import fs from 'node:fs'
import { test, expect, setup, tab, view, clean, saved } from './helpers.js'

test.use({ actionTimeout: 6000 })
const button = (page, name) => page.getByRole('button', { name, exact: true })
const got = async (page, name) => {
  const [d] = await Promise.all([page.waitForEvent('download'), button(page, name).click()])
  return { name: d.suggestedFilename(), file: fs.readFileSync(await d.path()) }
}
const soon = (n) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const setExam = async (page, name, date) => {
  const row = page.locator('.exams > li').filter({ has: page.getByRole('heading', { name }) })
  await row.getByText('Change date').click()
  await row.getByLabel('Date').fill(date)
}

test('exam dates and the week plan can be put in a calendar', async ({ page }) => {
  await setup(page, 'Class 12')
  await view(page, 'Exams')
  const exams = await got(page, 'Add my exams to a calendar')
  expect(exams.name).toBe('exam-dates.ics')
  expect(String(exams.file)).toMatch(/SUMMARY:Physics exam/)
  await clean(page, 'exams')
  await view(page, 'Week')
  await expect(button(page, 'Add this week to a calendar')).toHaveCount(0)
  await button(page, 'Plan this week for me').click()
  const week = await got(page, 'Add this week to a calendar')
  expect(week.name).toBe('week-plan.ics')
  expect(String(week.file).match(/BEGIN:VEVENT/g).length).toBeGreaterThan(0)
  await clean(page, 'week')
})
test('Class 9 has no dates until the student adds them', async ({ page }) => {
  await setup(page, 'Class 9')
  await view(page, 'Exams')
  await expect(button(page, 'Add my exams to a calendar')).toHaveCount(0)
  await setExam(page, /^Maths/, soon(20))
  expect(String((await got(page, 'Add my exams to a calendar')).file)).toContain('SUMMARY:Maths')
})
test('the night before an exam, weak chapters, mistakes and due questions are in one list', async ({ page }) => {
  await setup(page, 'Class 12')
  await expect(button(page, 'Open the list')).toHaveCount(0)
  await tab(page, 'Progress')
  await view(page, 'Mistakes')
  await button(page, 'Log a mistake').click()
  const form = page.locator('form.panel')
  await form.getByRole('combobox', { name: /^Chapter/ }).selectOption({ index: 1 })
  await form.getByLabel('Which question?').fill('Forgot the minus sign')
  await form.getByRole('button', { name: /^(Log|Add|Save)/ }).click()
  await tab(page, 'Today')
  await view(page, 'Exams')
  await setExam(page, /^Physics/, soon(1))
  await view(page, 'Today')
  await expect(page.getByText('Physics is tomorrow.')).toBeVisible()
  await button(page, 'Open the list').click()
  const list = page.getByRole('dialog', { name: 'Before Physics' })
  await expect(list.getByText('The exam is tomorrow.')).toBeVisible()
  await expect(list.getByRole('region', { name: 'Your mistakes' })).toContainText('Forgot the minus sign')
  await clean(page, 'night before')
  await list.getByRole('button', { name: 'Got it right' }).click()
  await expect(list.getByText('Nothing is due before the exam.')).toBeVisible()
  await list.getByRole('button', { name: 'Close' }).click()

  // A subject with ticks: marking a chapter revised keeps it in view.
  await tab(page, 'Syllabus')
  await view(page, 'Chapters')
  await page
    .getByRole('button', { name: /^Study/ })
    .first()
    .click()
  await tab(page, 'Today')
  await button(page, 'Open the list').click()
  await list
    .getByRole('button', { name: /^Mark revised/ })
    .first()
    .click()
  await expect(list.getByRole('button', { name: /^Revised today/ })).toBeDisabled()
  await saved(page)
})
test('the progress picture is made on the device and says what is in it', async ({ page }) => {
  const asked = []
  await setup(page, 'Class 12')
  page.on('request', (r) => /^https?:/.test(r.url()) && !r.url().startsWith('http://localhost') && asked.push(r.url()))
  await button(page, 'Share my progress').click()
  const pic = page.getByRole('dialog').getByRole('img')
  await expect(pic).toHaveAttribute('alt', /^0% of the syllabus covered.*Physics 0%/)
  expect(await pic.evaluate((i) => i.decode().then(() => [i.naturalWidth, i.naturalHeight]))).toEqual([1080, 1350])
  await clean(page, 'share')
  await page.getByRole('switch', { name: 'Show each subject' }).uncheck()
  await expect(pic).toHaveAttribute('alt', /focus\.$/)
  const { name, file } = await got(page, 'Save picture')
  expect(name).toBe('my-syllabus.png')
  expect(file.subarray(1, 4).toString()).toBe('PNG')
  expect(asked).toEqual([])
})
test('one very long word in a name never pushes anything off the screen', async ({ page }) => {
  const long = 'Pneumonoultramicroscopicsilicovolcanoconiosis_and_electromagnetic_induction',
    ids = { subjectId: 'mine', chapterId: 'c' },
    day = soon(0)
  const state = {
    version: 1,
    profile: { ready: true, class: 10, stream: '', subjects: ['10-041', 'mine'], dailyMinutes: 120 },
    custom: [{ id: 'mine', name: long, class: 10 }],
    edits: {
      mine: {
        names: {},
        removed: [],
        units: [{ id: 'u', name: long }],
        chapters: [{ id: 'c', unitId: 'u', name: long }],
      },
    },
    exams: { mine: { date: soon(1), start: '10:30', minutes: 180 } },
    tasks: [{ id: 't', date: day, title: long, minutes: 30, done: false, ...ids }],
    mistakes: [{ id: 'm', reason: 'silly', marks: 1, note: long, date: day, ...ids }],
    reviews: [{ id: 'r', due: day, missedOn: day, stage: 0, label: long, ...ids }],
    mocks: [{ id: 'k', group: long, subjectId: 'mine', got: 41.5, max: 80, date: day }],
  }
  await page.goto('/')
  await page.getByText('I have a backup file').click()
  await page
    .getByLabel('Choose a backup file')
    .setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(state)) })
  await button(page, 'Replace with this backup').click()
  const fits = async (where) => {
    const out = await page.evaluate(() =>
      [...document.querySelectorAll('.shell *')]
        .filter(
          (e) =>
            !e.children.length &&
            // A page's own tabs may scroll sideways in their row.
            !e.closest('svg, .skip, .sr, .views, [aria-hidden=true]') &&
            getComputedStyle(e).visibility !== 'hidden',
        )
        .filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && e.getBoundingClientRect().width)
        .map((e) => `${e.tagName} ${e.className} ${e.textContent.slice(0, 30)}`),
    )
    expect(out, where).toEqual([])
  }
  for (const width of [360, 1366]) {
    await page.setViewportSize({ width, height: 740 })
    for (const [t, views] of [
      ['Today', ['Today', 'Week', 'Exams']],
      ['Syllabus', ['Marks Map', 'Chapters', 'Cards']],
      ['Practice', []],
      ['Progress', ['Overview', 'Mistakes', 'Mocks', 'Marks', '2nd exam']],
    ]) {
      await tab(page, t)
      if (t === 'Syllabus') {
        await page.keyboard.press('Control+k')
        await page.getByRole('dialog').locator('input').fill(long)
        await page.keyboard.press('Enter')
      }
      for (const v of views) {
        await page.locator('.seg.views').getByRole('button', { name: v, exact: true }).click()
        await fits(`${width} ${t} ${v}`)
      }
      await fits(`${width} ${t}`)
    }
  }
})
