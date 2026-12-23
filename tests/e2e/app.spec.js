import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { test, expect, setup, tab, saved, clean, view } from './helpers.js'

test.use({ actionTimeout: 6000 })

/** The built site on its own address, so that a new release can appear while it is open. */
async function site() {
  const kind = {
    html: 'text/html',
    js: 'text/javascript',
    css: 'text/css',
    json: 'application/json',
    svg: 'image/svg+xml',
  }
  let release = 1
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, 'http://x').pathname.slice(1),
      real = name && fs.existsSync(path.join('dist', name)) ? name : 'index.html',
      type = kind[real.split('.').at(-1)] ?? 'application/octet-stream'
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' })
    const body = fs.readFileSync(path.join('dist', real))
    res.end(real === 'sw.js' ? `${body}\n// release ${release}` : body)
  })
  await new Promise((ok) => server.listen(0, ok))
  return { url: `http://localhost:${server.address().port}`, deploy: () => release++, close: () => server.close() }
}
const lookForUpdate = (page) => page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()))
/** Survives until the page is loaded again. */
const mark = (page) => page.evaluate(() => void (window.sameLoad = true))
const same = (page) => page.evaluate(() => !!window.sameLoad)

test('a new release waits for the student, and never interrupts a timer in any tab', async ({ context, page }) => {
  const s = await site()
  try {
    await page.goto(s.url)
    await page.getByRole('button', { name: 'Class 10', exact: true }).click()
    await page.getByRole('button', { name: 'Choose subjects' }).click()
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await saved(page)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    // The first visit is not an update.
    await expect(page.getByText('Update ready.')).toHaveCount(0)
    await page.getByRole('button', { name: '25 min focus' }).click()
    await expect(page.locator('dialog.drive')).toBeVisible()
    await mark(page)
    s.deploy()
    await lookForUpdate(page)
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting)
    await page.waitForTimeout(500)
    expect(await same(page)).toBe(true)

    // The timer runs in every tab, so none of them offers it yet.
    const other = await context.newPage()
    await other.goto(s.url)
    await expect(other.getByText('Your next marks')).toBeVisible()
    await expect(other.locator('.toast')).toContainText('Update ready. It waits until you finish.')
    await expect(other.locator('.update')).toHaveCount(0)
    await page.goBack()
    await page
      .getByRole('button', { name: /^Pause/ })
      .first()
      .click()
    await expect(page.locator('.update')).toContainText('Update ready.')
    await expect(other.locator('.update')).toContainText('Update ready.')
    await clean(page, 'update ready')
    // One tab may not start it while another is in the middle of something.
    await mark(other)
    await tab(page, 'Practice')
    await page.getByRole('button', { name: 'Get AI help' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await other.getByRole('button', { name: 'Update now' }).click()
    await expect(other.locator('.update')).toContainText('A test or timer is open in another tab.')
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
    await expect(page.locator('.update')).toBeVisible()
    await other.getByRole('button', { name: 'Update now' }).click()
    await other.waitForFunction(() => !window.sameLoad)
    await expect(other.locator('.update')).toHaveCount(0)
    // The first tab was not reloaded. It still offers the new version.
    expect(await same(page)).toBe(true)
    await page.getByRole('button', { name: 'Update now' }).click()
    await page.waitForFunction(() => !window.sameLoad)
    await expect(page.getByRole('heading', { name: 'Practice', level: 1 })).toBeVisible()
    await expect(page.locator('.update')).toHaveCount(0)
  } finally {
    s.close()
  }
})

test('a screen that breaks can be reloaded, and the backup still works', async ({ page }) => {
  await setup(page)
  await saved(page)
  await tab(page, 'Progress')
  await view(page, 'Mistakes')
  // A damaged entry that only one screen trips over.
  await page.getByRole('button', { name: 'Backup', exact: true }).first().click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download backup' }).click(),
  ])
  const broken = {
    ...JSON.parse(fs.readFileSync(await file.path(), 'utf8')),
    mistakes: [{ id: 'x', date: '2026-12-01', note: {} }],
  }
  await page.getByLabel('Choose a backup file').setInputFiles({
    name: 'x.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(broken)),
  })
  await page.getByRole('button', { name: 'Replace with this backup' }).click()
  await page.getByRole('button', { name: 'Mistakes', exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible()
  await clean(page, 'a screen that broke')
  const [copy] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download my backup' }).click(),
  ])
  expect(JSON.parse(fs.readFileSync(await copy.path(), 'utf8')).profile.subjects.length).toBeGreaterThan(0)
  // The rest of the app is still there.
  await tab(page, 'Syllabus')
  await expect(page.getByRole('heading', { name: 'Syllabus', level: 1 })).toBeVisible()
})
test('a part that cannot be loaded offline says so', async ({ page, context }) => {
  await context.route('**/assets/about-*.js', (r) => r.abort())
  await setup(page)
  await page.getByRole('button', { name: 'About and privacy' }).click()
  await expect(page.getByRole('heading', { name: 'This part could not be loaded' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible()
})

test('at 360 px the tab bar and its auto never cover the page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await setup(page)
  for (const name of ['Today', 'Syllabus', 'Practice', 'Progress']) {
    await tab(page, name)
    await page.waitForTimeout(150)
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    const r = await page.evaluate(() => {
      const box = (q) => document.querySelector(q).getBoundingClientRect()
      return { bar: box('.tabs').top, auto: box('.tabs .side-auto').top, end: box('footer').bottom }
    })
    expect(r.auto, `${name}: the auto stays inside the bar`).toBeGreaterThanOrEqual(r.bar)
    expect(r.end, `${name}: the last line is above the bar`).toBeLessThanOrEqual(r.bar)
  }
})
test('Practice shows what can be done now without scrolling', async ({ page }) => {
  await setup(page)
  await tab(page, 'Practice')
  const free = await page.evaluate(() => document.querySelector('.tabs').getBoundingClientRect().top)
  const parts = [
    ...['Add photos', 'Open AI tests', 'Get AI help'].map((name) => page.getByRole('button', { name })),
    page.getByRole('link', { name: /^Sample paper 2026-27/ }).first(),
    page.getByRole('link', { name: /^Marking scheme 2026-27/ }).nth(2),
  ]
  for (const x of parts) {
    const b = await x.boundingBox()
    expect(b.y + b.height).toBeLessThanOrEqual(free)
  }
})

test('a full phone: the student is told and can take a backup', async ({ page }) => {
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (m, ...rest) {
      if (m?.op !== 'save' || !window.full) return post.call(this, m, ...rest)
      setTimeout(() => this.onmessage({ data: { id: m.id, error: 'QuotaExceededError' } }))
    }
  })
  await setup(page)
  await saved(page)
  await page.evaluate(() => void (window.full = true))
  await page.getByRole('button', { name: 'Plan my day' }).click()
  await expect(page.locator('.save')).toHaveText('Save failed')
  await expect(page.getByRole('alert')).toContainText('The last change could not be saved.')
  await clean(page, 'a full phone')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download my backup' }).click(),
  ])
  expect(JSON.parse(fs.readFileSync(await file.path(), 'utf8')).tasks.length).toBeGreaterThan(0)
  // It saves by itself once there is room.
  await page.evaluate(() => void (window.full = false))
  await expect(page.locator('.save')).toHaveText('Saved', { timeout: 8000 })
  await expect(page.getByRole('alert')).toHaveCount(0)
})
test('after real progress the student is reminded to back up, and "Not now" lasts', async ({ page }) => {
  await setup(page)
  const card = page.getByText('Keep a copy of your progress.')
  await expect(card).toHaveCount(0)
  await tab(page, 'Syllabus')
  await page.getByRole('button', { name: 'Chapters', exact: true }).first().click()
  const boxes = page.getByRole('button', { name: /^Study/ })
  await expect(boxes.first()).toBeVisible()
  for (let i = 0; i < 15; i++) await boxes.nth(i % (await boxes.count())).click()
  await tab(page, 'Today')
  await expect(card).toBeVisible()
  await clean(page, 'backup reminder')
  await page.getByRole('button', { name: 'Not now' }).click()
  await saved(page)
  await page.reload()
  await expect(page.getByText('Your next marks')).toBeVisible()
  await expect(card).toHaveCount(0)
})

test.describe('with movement allowed', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })
  test('a phone that cannot keep up goes back to the drawn road, and remembers', async ({ page }) => {
    const fetched = []
    page.on('request', (r) => r.url().includes('road3d') && fetched.push(r.url()))
    // Every frame takes 90 ms, like a very slow phone.
    await page.addInitScript(() => {
      window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 90)
      window.cancelAnimationFrame = (id) => clearTimeout(id)
    })
    await setup(page)
    await expect(page.locator('.solid canvas')).toBeAttached({ timeout: 15_000 })
    await expect(page.locator('.solid canvas')).toHaveCount(0, { timeout: 15_000 })
    await expect(page.locator('.road > svg')).toBeVisible()
    await saved(page)
    fetched.length = 0
    await page.reload()
    await expect(page.getByText('Your next marks')).toBeVisible()
    await page.waitForTimeout(1000)
    expect(fetched).toEqual([])
    await page.getByRole('button', { name: 'Theme and settings' }).click()
    await page.getByRole('button', { name: 'Try 3D again' }).click()
    await expect(page.getByText('The 3D road is off')).toHaveCount(0)
  })
})

test('past board papers are listed by year, with their size, on official links only', async ({ page }) => {
  await setup(page)
  await tab(page, 'Practice')
  const link = page.getByRole('link', { name: /^Marking schemes for Science 2026/ })
  await expect(link).toBeHidden()
  await page.getByText(/^Board exam papers, 2024 to 2026$/).click()
  await expect(link).toBeVisible()
  await expect(link).toContainText(/ZIP, \d+ MB/)
  for (const a of await page.locator('.past a').all())
    expect(await a.getAttribute('href')).toMatch(
      /^https:\/\/www\.cbse\.gov\.in\/cbsenew\/(question-paper|marking-scheme)\//i,
    )
  await clean(page, 'past papers')
})
test('the public build has no review page', async ({ page }) => {
  await page.goto('/review')
  await expect(page.getByRole('button', { name: 'Choose subjects' })).toBeVisible()
  await expect(page.getByText('Check questions for students')).toHaveCount(0)
})
