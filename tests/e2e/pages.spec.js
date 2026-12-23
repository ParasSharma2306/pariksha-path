import { test, expect, clean } from './helpers.js'

const PAGE = '/cbse/class-12/physics/'
test('a subject page stands alone: readable without code, and it does not load the app', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false }),
    page = await context.newPage(),
    asked = []
  page.on('request', (r) => asked.push(new URL(r.url()).pathname))
  await page.goto(PAGE)
  await expect(page).toHaveTitle('Class 12 Physics syllabus 2026-27: chapters and marks | Pariksha Path')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('CBSE Class 12 Physics syllabus 2026-27')
  await expect(page.getByText('Theory: 70 marks, 3 hours')).toBeVisible()
  await expect(page.getByRole('row', { name: /Electric Charges and Fields/ })).toBeVisible()
  expect(asked.filter((p) => p.endsWith('.js'))).toEqual([])
  await context.close()
})
for (const colorScheme of ['light', 'dark'])
  test(`the pages are clear on a phone and lead to each other, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/cbse/')
    await clean(page, 'all classes')
    await page.getByRole('link', { name: 'Class 10', exact: true }).click()
    await clean(page, 'class')
    await page.getByRole('link', { name: 'Class 10 date sheet 2027' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('CBSE Class 10 date sheet 2027')
    await expect(page.getByRole('row', { name: /^Mathematics Standard \(041\)/ })).toContainText('3 hours')
    await clean(page, 'date sheet')
    await page.goBack()
    await page.getByRole('link', { name: 'Class 10 previous year papers' }).click()
    await expect(page.getByRole('link', { name: '2026 marking schemes' }).first()).toBeVisible()
    await clean(page, 'past papers')
    await page.goBack()
    await page.getByRole('link', { name: 'Science', exact: true }).click()
    await expect(page.getByRole('link', { name: '2026 board marking schemes' })).toBeVisible()
    await clean(page, 'subject')
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Class 10' }).click()
    await expect(page).toHaveURL(/\/cbse\/class-10\/$/)
  })
test('it opens the app on the same class, and the app does not swallow the pages later', async ({ page }) => {
  await page.goto(PAGE)
  await page.getByRole('link', { name: 'Track this syllabus' }).click()
  await expect(page.getByRole('button', { name: 'Class 12', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/\/$/)
  // With the app kept for offline use, the pages are still themselves.
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await page.goto(PAGE)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('CBSE Class 12 Physics syllabus 2026-27')
  expect((await page.request.get('/sitemap.xml')).status()).toBe(200)
})
