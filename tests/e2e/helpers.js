import { test as base, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

/** Analytics is always blocked here, so every test also proves the app works without it. */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route('https://umami.parassharma.in/**', (r) => r.abort())
    await use(context)
  },
  page: async ({ page }, use) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await use(page)
    expect(errors, 'no uncaught errors').toEqual([])
  },
})
export { expect }

export async function setup(page, cls = 'Class 10') {
  await page.goto('/')
  await page.getByRole('button', { name: cls, exact: true }).click()
  await page.getByRole('button', { name: 'Choose subjects' }).click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByText(/^Good (morning|afternoon|evening)$/)).toBeVisible()
  await expect(page.getByText('Your next marks')).toBeVisible()
}
export const tab = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click()
export const view = (page, name) => page.getByRole('button', { name, exact: true }).first().click()
export const saved = (page) => expect(page.locator('.save')).toHaveText('Saved')

export async function clean(page, where) {
  // Colours are only meaningful once fades have finished.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(violations.map((v) => `${where}: ${v.id} ${v.nodes[0].target} ${v.nodes[0].failureSummary}`)).toEqual([])
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(wide, `${where} must not scroll sideways`).toBe(0)
}
