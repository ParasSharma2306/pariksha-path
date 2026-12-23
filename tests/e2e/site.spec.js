import fs from 'node:fs'
import { test, expect, setup, tab, view, saved, clean } from './helpers.js'

const study = (page, chapter) =>
  page.getByRole('group', { name: `Progress in ${chapter}` }).getByRole('button', { name: 'Study' })

test('setup, official countdown and three suggestions with reasons', async ({ page }) => {
  await setup(page)
  await expect(page.locator('.ideas li')).toHaveCount(3)
  await expect(page.locator('.ideas li p').first()).toContainText(/marks|mark group/)
  await expect(page.getByText('Unofficial. Not affiliated with CBSE or NCERT.')).toBeVisible()
  await view(page, 'Exams')
  await expect(
    page
      .locator('li', { hasText: 'Mathematics' })
      .or(page.locator('li', { hasText: '(041)' }))
      .first(),
  ).toContainText('2027')
})
test('skipping setup works', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip setup' }).click()
  await expect(page.getByText('Your next marks')).toBeVisible()
})
test('a tick survives an offline reload', async ({ page, context }) => {
  await setup(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await tab(page, 'Syllabus')
  await view(page, 'Chapters')
  await study(page, 'Real Numbers').click()
  await saved(page)
  await context.setOffline(true)
  await page.reload()
  await view(page, 'Chapters')
  await expect(study(page, 'Real Numbers')).toHaveAttribute('aria-pressed', 'true')
  for (const t of ['Practice', 'Progress', 'Today']) {
    await tab(page, t)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
})
test('backup export, wipe, then import restores progress', async ({ page, browser, baseURL }, info) => {
  await setup(page)
  await tab(page, 'Syllabus')
  await view(page, 'Chapters')
  await study(page, 'Polynomials').click()
  await tab(page, 'Progress')
  await view(page, 'Backup')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download backup' }).click(),
  ])
  const path = info.outputPath('backup.json')
  await file.saveAs(path)
  expect(JSON.parse(fs.readFileSync(path, 'utf8')).version).toBe(1)

  const other = await browser.newContext({ baseURL, viewport: { width: 360, height: 740 } })
  const p = await other.newPage()
  await p.route('https://umami.parassharma.in/**', (r) => r.abort())
  await p.goto('/')
  await p.getByText('I have a backup file').click()
  await p
    .getByLabel('Choose a backup file')
    .setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"x":1}') })
  await expect(p.getByText('This is not a Pariksha Path file.')).toBeVisible()
  await p.getByLabel('Choose a backup file').setInputFiles(path)
  await p.getByRole('button', { name: 'Replace with this backup' }).click()
  await expect(p.getByText('Your next marks')).toBeVisible()
  expect(await p.evaluate(() => scrollY), 'opens at the top').toBe(0)
  await tab(p, 'Syllabus')
  await view(p, 'Chapters')
  await expect(study(p, 'Polynomials')).toHaveAttribute('aria-pressed', 'true')
  await other.close()
})
test('two tabs editing at once keep both changes', async ({ page, context }) => {
  await setup(page)
  await saved(page)
  const two = await context.newPage()
  await two.goto('/syllabus')
  await tab(page, 'Syllabus')
  for (const p of [page, two]) await view(p, 'Chapters')
  await Promise.all([study(page, 'Real Numbers').click(), study(two, 'Polynomials').click()])
  await Promise.all([saved(page), saved(two)])
  await page.waitForTimeout(400)
  await page.reload()
  await view(page, 'Chapters')
  for (const c of ['Real Numbers', 'Polynomials']) await expect(study(page, c)).toHaveAttribute('aria-pressed', 'true')
})
test('a save cut off half way falls back to the previous one', async ({ page }) => {
  await setup(page)
  await tab(page, 'Syllabus')
  await view(page, 'Chapters')
  await study(page, 'Real Numbers').click()
  await saved(page)
  await study(page, 'Polynomials').click()
  await saved(page)
  await page.waitForTimeout(400)
  // Cut the newest slot in half, as a crash would.
  await page.evaluate(async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('pariksha')
    let best = null
    for (const n of ['state.0', 'state.1']) {
      const h = await dir.getFileHandle(n),
        f = await h.getFile()
      if (!best || f.lastModified >= best.f.lastModified) best = { h, f }
    }
    const w = await best.h.createWritable()
    await w.write(await best.f.slice(0, best.f.size / 2).arrayBuffer())
    await w.close()
  })
  await page.reload()
  await expect(page.getByText('The last save was cut off')).toBeVisible()
  await view(page, 'Chapters')
  await expect(study(page, 'Real Numbers')).toHaveAttribute('aria-pressed', 'true')
})
test('says so plainly when storage is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const W = window.Worker
    window.Worker = class {
      constructor() {
        setTimeout(() => this.onerror?.(new Event('error')))
      }
      postMessage() {}
    }
    window.__W = W
  })
  await setup(page)
  await expect(page.getByRole('alert')).toContainText('not being saved')
  await expect(page.locator('.save')).toHaveText('Not saving')
})
test('planner: generate, move without dragging, tick, carry over', async ({ page }) => {
  await setup(page)
  await view(page, 'Week')
  await page.getByRole('button', { name: 'Next week' }).click()
  await page.getByRole('button', { name: 'Plan this week for me' }).click()
  const days = page.locator('.week section')
  await expect(days.nth(1).locator('.task').first()).toBeVisible()
  const name = await days.nth(0).locator('.task b').first().textContent()
  const move = days.nth(0).locator('.move').first()
  await move.selectOption({ index: 6 })
  await expect(days.nth(6).getByText(name)).toBeVisible()
  await days.nth(6).getByLabel(`Done: ${name}`).click()
  await expect(page.locator('.stats div', { hasText: 'Completed' })).toContainText('1')
})
test('timer: space starts and pauses, and a finished session is logged once', async ({ page }) => {
  await page.clock.install()
  await setup(page)
  await page.locator('#focus select').first().selectOption({ index: 1 })
  await page.locator('#main').focus()
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
  await page.keyboard.press('Space')
  await page.clock.runFor(25 * 60_000 + 2000)
  await expect(page.getByRole('heading', { name: 'Break' })).toBeVisible()
  await expect(page.locator('#focus')).toContainText('25 min done today')
})
test('own subject with a pasted syllabus', async ({ page }) => {
  await setup(page)
  await tab(page, 'Syllabus')
  await page.getByRole('button', { name: 'Subjects' }).click()
  await page.getByLabel('Another subject or language').fill('Tamil')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await view(page, 'Chapters')
  await page.getByRole('button', { name: 'Paste syllabus' }).click()
  await page.getByLabel('One chapter on each line').fill('Prose:\n1. First\n2. Second\nPoetry:\n- Third')
  await page.getByRole('button', { name: 'Add 3 chapters' }).click()
  await expect(page.locator('.unit')).toHaveCount(2)
  await expect(page.locator('.chapter')).toHaveCount(3)
})
test('mistakes, mocks and calculator', async ({ page }) => {
  await setup(page)
  await tab(page, 'Progress')
  await view(page, 'Mistakes')
  await expect(page.getByRole('heading', { name: 'Find where your marks leak' })).toBeVisible()
  await page.getByRole('button', { name: 'Log a mistake' }).click()
  await page.getByLabel('Which question?').fill('Q5')
  await page.getByRole('button', { name: 'Log mistake' }).click()
  await expect(page.getByText('Most marks lost to')).toContainText('silly mistake')
  await view(page, 'Mocks')
  const row = page.locator('.score-row').first()
  await row.locator('input').first().fill('60')
  await page.getByRole('button', { name: 'Save marks' }).click()
  await expect(page.getByRole('heading', { name: 'Mock tests' })).toBeVisible()
  await view(page, 'Marks')
  await expect(page.getByText('CBSE does not award an overall percentage')).toBeVisible()
})
test('the public site shows no unreviewed questions', async ({ page }) => {
  await setup(page)
  await tab(page, 'Practice')
  await expect(page.getByText('Not available yet').first()).toBeVisible()
  await expect(page.getByRole('link', { name: /Sample paper/ }).first()).toHaveAttribute(
    'href',
    /cbseacademic\.nic\.in/,
  )
})
test('subjects CBSE does not allow together replace each other, and say so', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Class 12', exact: true }).click()
  await page.getByRole('button', { name: 'Choose subjects' }).click()
  const pick = (name) => page.getByRole('checkbox', { name })
  await pick('Computer Science').check()
  await pick('Informatics Practices').check()
  await expect(pick('Computer Science')).not.toBeChecked()
  await expect(page.getByText('Computer Science was removed.')).toBeVisible()
  await pick('Information Technology').check()
  await expect(pick('Informatics Practices')).not.toBeChecked()
  await pick('Artificial Intelligence').check()
  await expect(pick('Information Technology')).toBeChecked()
  await clean(page, 'subject picker')
})
test('command palette by keyboard', async ({ page }) => {
  await setup(page)
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('combobox', { name: /^Search pages/ })).toBeFocused()
  await page.keyboard.type('marks calc')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Marks calculator' })).toBeVisible()
})
test('addresses and titles never carry study data', async ({ page }) => {
  await setup(page)
  for (const t of ['Syllabus', 'Practice', 'Progress', 'Today']) {
    await tab(page, t)
    expect(new URL(page.url()).pathname + new URL(page.url()).search + new URL(page.url()).hash).toBe(
      `/${t.toLowerCase()}`,
    )
    expect(await page.title()).toBe('Pariksha Path')
  }
  await page.goto('/practice#c=1~16~hcf-lcm.1.e')
  await expect.poll(() => page.url()).not.toContain('#')
})
for (const theme of ['Trail', 'Night walk', 'Dusk', 'Monsoon', 'Marigold', 'High contrast'])
  test(`accessible in ${theme}, with no sideways scroll at 360 px`, async ({ page }) => {
    await setup(page, 'Class 10')
    await page.getByRole('button', { name: 'Theme and settings' }).click()
    await page.getByRole('button', { name: theme, exact: true }).click()
    await clean(page, 'settings')
    await page.getByRole('button', { name: 'Close' }).click()
    const views = {
      Today: ['Today', 'Week', 'Exams'],
      Syllabus: ['Marks Map', 'Chapters', 'Cards', 'Projects'],
      Practice: [],
      Progress: ['Overview', 'Mistakes', 'Mocks', 'Marks', '2nd exam', 'Backup'],
    }
    for (const [t, list] of Object.entries(views)) {
      await tab(page, t)
      if (!list.length) await clean(page, t)
      for (const v of list) {
        await page.locator('.seg').first().getByRole('button', { name: v, exact: true }).click()
        if (v === 'Chapters') {
          await page
            .getByRole('button', { name: /^All done:/ })
            .first()
            .click()
        }
        await clean(page, `${t}/${v}`)
      }
    }
  })

test('PC layout: sidebar, docked Marks Map panel, no sideways scroll', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  await context.route('https://umami.parassharma.in/**', (r) => r.abort())
  const page = await context.newPage()
  await setup(page)
  await clean(page, 'PC today')
  await page
    .getByRole('navigation', { name: 'Subjects' })
    .getByRole('button', { name: /Science/ })
    .first()
    .click()
  await expect(page.getByRole('complementary', { name: /Next steps in/ })).toBeVisible()
  const main = await page.locator('main').boundingBox()
  expect(main.width, 'the page uses the whole screen beside the sidebar').toBeGreaterThan(1100)
  for (const v of ['Marks Map', 'Chapters']) {
    await view(page, v)
    await clean(page, `PC ${v}`)
  }
  await tab(page, 'Today')
  await view(page, 'Week')
  await page.getByRole('button', { name: 'Plan this week for me' }).click()
  await clean(page, 'PC week')
  await context.close()
})

for (const cls of ['Class 9', 'Class 10', 'Class 11', 'Class 12'])
  test(`${cls}: all three next marks fit on a 360x740 phone`, async ({ page }) => {
    await setup(page, cls)
    await expect(page.locator('.ideas li')).toHaveCount(3)
    const last = await page.locator('.ideas li').last().boundingBox(),
      tabs = await page.getByRole('navigation', { name: 'Main' }).boundingBox()
    expect(last.y + last.height).toBeLessThanOrEqual(tabs.y)
  })
test('no map tile hides its name', async ({ page }) => {
  await setup(page)
  await tab(page, 'Syllabus')
  await expect(page.locator('.tile').first()).toBeVisible()
  const cut = await page
    .locator('.tile')
    .evaluateAll(
      (all) =>
        all.filter(
          (t) =>
            t.querySelector('em').getBoundingClientRect().bottom > t.getBoundingClientRect().bottom - 3 ||
            t.querySelector('em').scrollWidth > t.clientWidth,
        ).length,
    )
  expect(cut).toBe(0)
})
test('the first screen has a Marks Map to try', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^Algebra: 20 marks/ }).click()
  await expect(page.getByText('20 of 80 marks covered')).toBeVisible()
  await clean(page, 'first run')
})
test('Back closes a sheet first, and steps back inside setup', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose subjects' }).click()
  await expect(page.getByRole('heading', { name: 'Your subjects' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Choose subjects' })).toBeVisible()
  await page.getByRole('button', { name: 'Skip setup' }).click()
  await tab(page, 'Syllabus')
  await page.locator('.tile').first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Syllabus', level: 1 })).toBeVisible()
})
test('25 min focus opens the full-screen drive, and leaving it keeps the timer going', async ({ page }) => {
  await setup(page)
  await page.getByRole('button', { name: '25 min focus' }).click()
  const drive = page.locator('dialog.drive')
  await expect(drive.getByRole('button', { name: 'Pause' })).toBeVisible()
  await clean(page, 'drive')
  await page.goBack()
  await expect(drive).toHaveCount(0)
  await tab(page, 'Syllabus')
  await page.locator('.mini').click()
  await expect(drive.getByRole('button', { name: 'Pause' })).toBeVisible()
})
test('a mistake is confirmed when logged, and can be brought back after deleting', async ({ page }) => {
  await setup(page)
  await tab(page, 'Progress')
  await view(page, 'Mistakes')
  await page.getByRole('button', { name: 'Log a mistake' }).click()
  await expect(page.getByRole('combobox', { name: 'Subject' })).toBeFocused()
  await page.getByLabel('Which question?').fill('Paper 1, Q7')
  await page.getByRole('button', { name: 'Log mistake' }).click()
  await expect(page.locator('.toast')).toContainText('logged')
  await expect(page.getByText('Paper 1, Q7')).toBeVisible()
  await page.getByRole('button', { name: 'Delete this mistake' }).click()
  await expect(page.getByText('Paper 1, Q7')).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Paper 1, Q7')).toBeVisible()
})
test.describe('with movement allowed', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })
  test('the tab bar stays still while a page slides in', async ({ page }) => {
    await setup(page)
    const spots = await page.evaluate(async () => {
      const bar = document.querySelector('.tabs'),
        seen = new Set()
      for (const name of ['Syllabus', 'Progress', 'Today']) {
        ;[...bar.querySelectorAll('button')].find((b) => b.textContent === name).click()
        const end = performance.now() + 450
        while (performance.now() < end) {
          await new Promise(requestAnimationFrame)
          seen.add(`${Math.round(bar.getBoundingClientRect().bottom)} of ${Math.round(visualViewport.height)}`)
        }
      }
      return [...seen]
    })
    expect(spots).toEqual(['740 of 740'])
  })
  test('the 3D road takes over, can be stopped, and is never fetched in low-power mode', async ({ page }) => {
    const fetched = []
    page.on('request', (r) => r.url().includes('road3d') && fetched.push(r.url()))
    await setup(page)
    await expect(page.locator('.solid canvas')).toBeAttached({ timeout: 15_000 })
    await page.getByRole('button', { name: 'Stop the moving road' }).click()
    await expect(page.getByRole('button', { name: 'Start the moving road' })).toBeVisible()
    await page.getByRole('button', { name: 'Theme and settings' }).click()
    await page.getByLabel(/Low-power mode/).check()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page.locator('.solid')).toHaveCount(0)
    await saved(page)
    await page.waitForTimeout(400)
    fetched.length = 0
    await page.reload()
    await expect(page.getByText('Your next marks')).toBeVisible()
    await page.waitForTimeout(1000)
    expect(fetched).toEqual([])
  })
})
