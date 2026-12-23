import { test, expect, setup, tab, view, clean, saved } from './helpers.js'

test.use({ actionTimeout: 6000 })
const button = (page, name) => page.getByRole('button', { name, exact: true })
const ago = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const id = (name) => `12-041.${name}`
/** Opens the app with saved data, the way a student would: by restoring a backup. */
async function open(page, more = {}) {
  const state = {
    version: 1,
    profile: { ready: true, class: 12, stream: '', subjects: ['12-041', '12-042'], dailyMinutes: 120 },
    ...more,
  }
  await page.goto('/')
  await page.getByText('I have a backup file').click()
  await page
    .getByLabel('Choose a backup file')
    .setInputFiles({ name: 'b.txt', mimeType: 'text/plain', buffer: Buffer.from(JSON.stringify(state)) })
  await button(page, 'Replace with this backup').click()
  await expect(page.getByText('Your next marks')).toBeVisible()
}
const done = (n) => ({ study: ago(n), pyq: ago(n), rev: ago(n) })

test('a finished chapter can be revised again without losing its tick', async ({ page }) => {
  await open(page, { chapters: { [id('integrals')]: done(40) } })
  const section = page.getByRole('region', { name: 'Time to revise' })
  await expect(section).toContainText('Integrals')
  await tab(page, 'Syllabus')
  await page.getByRole('button', { name: /^Calculus: / }).click()
  const row = page
    .getByRole('dialog')
    .locator('li.next')
    .filter({ hasText: /^Integrals/ })
  await expect(row).toContainText('100% done')
  await row.getByRole('button', { name: 'Revised' }).click()
  await expect(row).toContainText('100% done')
  await expect(row).toContainText('last done today')
  await expect(row.getByRole('button', { name: 'Revised' })).toBeDisabled()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await tab(page, 'Today')
  await expect(section).toHaveCount(0)
})
test('a finished task ticks its chapter, and taking it back takes the tick back', async ({ page }) => {
  await setup(page, 'Class 12')
  await page.locator('.ideas .line').first().click()
  const name = (await page.locator('.ideas .idea').first().textContent()).replace(/^Study /, '')
  const box = page.getByRole('checkbox', { name: `Done: Study ${name}` })
  await box.check()
  await expect(page.locator('.toast')).toContainText(`Study is ticked for ${name} too.`)
  // The next step takes its place, so the same thing is not asked for again.
  await expect(page.locator('.idea').filter({ hasText: `Study ${name}` })).toHaveCount(0)
  await box.uncheck()
  await expect(page.locator('.idea').filter({ hasText: `Study ${name}` })).toHaveCount(1)
})
test('one chapter in one place: note, steps, plan, and search finds the note', async ({ page }) => {
  await open(page, {
    chapters: { [id('integrals')]: done(3) },
    mistakes: [
      {
        id: 'm',
        subjectId: '12-041',
        chapterId: id('integrals'),
        reason: 'silly',
        marks: 2,
        note: 'Lost the +C',
        date: ago(2),
      },
    ],
  })
  const find = async (words) => {
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('combobox', { name: /^Search pages/ })).toBeFocused()
    await page.keyboard.type(words)
  }
  await find('integrals')
  await page.keyboard.press('Enter')
  const sheet = page.getByRole('dialog', { name: 'Integrals' })
  await expect(sheet).toContainText('Revise again in')
  await expect(sheet).toContainText('Lost the +C')
  await sheet.getByLabel('My notes on Integrals').fill('By parts: page 325\nhttps://example.org/by-parts.')
  await expect(sheet.getByRole('link', { name: 'example.org/by-parts' })).toHaveAttribute(
    'href',
    'https://example.org/by-parts',
  )
  await clean(page, 'chapter')
  await sheet.getByRole('button', { name: 'Add to today' }).click()
  await expect(sheet.getByRole('button', { name: 'In today’s plan' })).toBeDisabled()
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('checkbox', { name: 'Done: Revise Integrals' })).toBeVisible()
  await saved(page)
  await page.reload()
  await expect(page.getByText('Your next marks')).toBeVisible()
  await find('page 325')
  await expect(page.getByRole('dialog').getByRole('option')).toHaveCount(1)
  await expect(page.getByRole('dialog').getByRole('option')).toContainText('in your note')
  await page.keyboard.press('Enter')
  await expect(sheet.getByLabel('My notes on Integrals')).toHaveValue(/page 325/)
  await sheet.getByRole('button', { name: 'Log a mistake' }).click()
  await expect(page.getByRole('combobox', { name: 'Chapter' })).toHaveValue(id('integrals'))
})
test('cards: paste many, go through them, and a missed one returns first', async ({ page }) => {
  await setup(page, 'Class 12')
  await tab(page, 'Syllabus')
  await view(page, 'Cards')
  await button(page, 'Paste many').click()
  await page.getByLabel('One card on each line').fill('Unit of force :: newton\nUnit of charge :: coulomb\noops')
  await expect(page.getByText('1 line has no :: yet.')).toBeVisible()
  await clean(page, 'paste cards')
  await button(page, 'Add 2 cards').click()
  await expect(page.getByLabel('One card on each line')).toHaveValue('oops')
  await tab(page, 'Today')
  await expect(page.getByRole('heading', { name: '2 cards due' })).toBeVisible()
  await button(page, 'Study cards').click()
  const cards = page.getByRole('dialog', { name: 'Study cards' })
  await expect(cards).toContainText('Unit of force')
  await expect(cards).not.toContainText('newton')
  // The keyboard alone is enough.
  await page.keyboard.press('Enter')
  await expect(cards).toContainText('newton')
  await clean(page, 'card')
  await page.keyboard.press('1')
  await expect(cards).toContainText('Unit of charge')
  await button(page, 'Show the answer').click()
  await cards.getByRole('button', { name: /^I knew it/ }).click()
  await expect(cards).toContainText('Unit of force')
  await button(page, 'Show the answer').click()
  await page.keyboard.press('2')
  await expect(cards).toContainText('2 cards. 1 took more than one try and returns tomorrow.')
  await expect(cards).toContainText('The next card returns tomorrow.')
  await clean(page, 'cards done')
  await cards.locator('.study-end').getByRole('button', { name: 'Close' }).click()
  await expect(page.getByText(/cards? due/)).toHaveCount(0)
})
test('an official paper: against the clock, marks saved, and used in the calculator', async ({ page }) => {
  await setup(page, 'Class 12')
  await tab(page, 'Practice')
  await button(page, 'Sit a paper').click()
  const sheet = page.getByRole('dialog', { name: 'Sit an official paper' })
  await sheet.getByRole('combobox', { name: 'Subject' }).selectOption({ label: 'Maths' })
  await expect(sheet.getByRole('combobox', { name: 'Paper' })).toHaveValue('sample-2026-27')
  await expect(sheet.getByRole('link', { name: 'official marking scheme' })).toHaveAttribute(
    'href',
    /^https:\/\/cbseacademic\.nic\.in\//,
  )
  await clean(page, 'sit')
  await sheet.getByRole('button', { name: 'Start 3 h' }).click()
  const road = page.getByRole('dialog', { name: 'Focus drive' })
  await expect(road).toContainText('Maths paper')
  await road.getByRole('button', { name: 'End session' }).click()
  await road.getByRole('button', { name: 'Mark it and save my marks' }).click()
  await expect(sheet.getByRole('combobox', { name: 'Paper' })).toHaveValue('sample-2026-27')
  await sheet.getByRole('spinbutton', { name: 'Marks' }).fill('90')
  await expect(sheet.getByRole('button', { name: 'Save marks' })).toBeDisabled()
  await sheet.getByRole('spinbutton', { name: 'Marks' }).fill('61')
  await sheet.getByRole('button', { name: 'Save marks' }).click()
  await expect(sheet).toContainText('61 of 80 saved.')
  await expect(sheet).toContainText('Maths papers done 1 of 4')
  await sheet.getByRole('button', { name: 'Log my mistakes' }).click()
  await expect(page.getByRole('combobox', { name: 'Subject' })).toHaveValue('12-041')
  await tab(page, 'Practice')
  await expect(page.getByText('1 done, best 76%')).toBeVisible()
  await tab(page, 'Progress')
  await view(page, 'Mocks')
  await expect(page.getByRole('heading', { name: 'Sample paper 2026-27' })).toBeVisible()
  await view(page, 'Marks')
  await button(page, 'Fill theory marks from my mock average').click()
  await expect(page.getByRole('spinbutton', { name: 'Maths theory marks' })).toHaveValue('61')
  await button(page, 'Undo').click()
  await expect(page.getByRole('spinbutton', { name: 'Maths theory marks' })).toHaveValue('')
})
test('Progress opens on the pace of each subject, and time can be added by hand', async ({ page }) => {
  await open(page, {
    chapters: { [id('integrals')]: { study: ago(3) } },
    activity: { [ago(30)]: 1, [ago(3)]: 1 },
  })
  await tab(page, 'Progress')
  const pace = page.getByRole('region', { name: 'Your pace' })
  await expect(pace.getByRole('listitem').filter({ hasText: 'Maths' })).toContainText('Behind')
  await expect(pace.getByRole('listitem').filter({ hasText: 'Physics' })).toContainText('None done in two weeks.')
  await clean(page, 'overview')
  const days = page.getByRole('group', { name: /^Study days, 2 of 31/ })
  await days.focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp')
  await expect(page.locator('.days-foot')).toContainText('1 thing done')
  await button(page, 'Add time').click()
  const sheet = page.getByRole('dialog', { name: 'Study time' })
  await sheet.getByRole('spinbutton', { name: 'Minutes' }).fill('75')
  await sheet.getByRole('button', { name: 'Add time' }).click()
  await clean(page, 'time')
  await expect(sheet.getByRole('listitem')).toContainText('1 h 15 min, added by hand')
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('.overview-stats')).toContainText('1 h 15 min')
  await expect(page.getByRole('group', { name: /^Study days, 3 of 31/ })).toBeVisible()
})
test('a backup can be sent with the share sheet of the phone, and it opens again', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = ({ files }) => files.every((f) => f.type === 'text/plain')
    navigator.share = async ({ files }) => {
      window.sent = { name: files[0].name, text: await files[0].text() }
    }
  })
  await open(page, { notes: { [id('integrals')]: 'By parts' } })
  await tab(page, 'Progress')
  await view(page, 'Backup')
  await button(page, 'Send it to myself').click()
  await expect.poll(() => page.evaluate(() => window.sent?.name)).toMatch(/^pariksha-path-.*\.txt$/)
  expect(JSON.parse(await page.evaluate(() => window.sent.text)).notes).toEqual({ [id('integrals')]: 'By parts' })
  await expect(page.getByText(/^Everything you add/)).toContainText('Last backup:')
  await clean(page, 'backup')
})
test('the timetable and the week print without the app around them', async ({ page }) => {
  await setup(page, 'Class 12')
  await view(page, 'Exams')
  await expect(page.getByText(/free days? after Physics/)).toBeVisible()
  await expect(button(page, 'Print my timetable')).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('heading', { name: /^Physics/ })).toBeVisible()
  for (const x of ['.tabs', '.top', '.views', '.exams details', '.cal'])
    await expect(page.locator(x).first(), x).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await view(page, 'Week')
  await button(page, 'Plan this week for me').click()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.week .task b').first()).toBeVisible()
  for (const x of ['.targets', '.week .icon', '.week .tick', '.stats'])
    await expect(page.locator(x).first(), x).toBeHidden()
})

test('on a small phone Backup is in view for every class, and a cut-off tab scrolls into view', async ({ page }) => {
  await setup(page)
  await tab(page, 'Progress')
  const right = async (name) => {
    const b = await button(page, name).first().boundingBox()
    return b.x + b.width
  }
  expect(await right('Backup')).toBeLessThanOrEqual(360)
  await view(page, '2nd exam')
  await expect.poll(() => right('2nd exam')).toBeLessThanOrEqual(360)
})

test('on a slow connection a new student never sees a half-loaded page or a wrong warning', async ({ page }) => {
  // Everything but Maths, which the first screen already uses, arrives late.
  await page.route(/12-0(42|43)[^/]*\.json/, async (r) => {
    await new Promise((ok) => setTimeout(ok, 1500))
    await r.continue()
  })
  await page.addInitScript(() => {
    window.seen = new Set()
    const look = () => {
      const ideas = document.querySelectorAll('.ideas li').length
      if (ideas)
        window.seen.add([...document.querySelectorAll('.ideas p')].map((p) => p.textContent.split('.')[0]).join())
      if (/have not loaded yet/.test(document.body?.textContent)) window.seen.add('warning')
    }
    new MutationObserver(look).observe(document, { childList: true, subtree: true })
  })
  await setup(page, 'Class 12')
  await expect(page.locator('.ideas li')).toHaveCount(3)
  await saved(page)
  const seen = await page.evaluate(() => [...window.seen])
  expect(seen).toHaveLength(1)
  expect(new Set(seen[0].split(',')).size, 'three different subjects').toBe(3)
})
test('if a chapter list cannot load, the page says so and shows the others', async ({ page }) => {
  await page.route(/12-042[^/]*\.json/, (r) => r.abort())
  await setup(page, 'Class 12')
  await expect(page.getByText(/^Some chapter lists have not loaded yet/)).toBeVisible()
  await expect(page.locator('.ideas li')).toHaveCount(3)
  await expect(page.locator('.ideas')).not.toContainText('Physics')
})

test('the date sheet keeps each date and length on one line on a phone', async ({ page }) => {
  await page.goto('/cbse/class-10/date-sheet-2027/')
  const cells = page.locator(".dates [scope='rowgroup'], .dates td:last-child")
  expect(await cells.evaluateAll((l) => l.filter((e) => getComputedStyle(e).whiteSpace !== 'nowrap').length)).toBe(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})
