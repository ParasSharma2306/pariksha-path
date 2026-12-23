import fs from 'node:fs'
import { test, expect, setup, tab, view, clean } from './helpers.js'
import { HOSTS, PROVIDERS } from '../../src/ai/providers.js'

test.use({ actionTimeout: 6000 })
const KEY = 'practice-key-SECRET-9876'
const REPLY = {
  anthropic: (text) => ({ content: [{ type: 'text', text }], stop_reason: 'end_turn' }),
  openai: (text) => ({ output: [{ type: 'message', content: [{ type: 'output_text', text }] }] }),
  google: (text) => ({ candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }] }),
}
/** Stands in for all three companies. Nothing in these tests reaches the internet. */
async function mock(context, reply = (id) => ({ json: REPLY[id]('Marks: 1 out of 2\n<b>Step 1</b> is right.') })) {
  const seen = []
  for (const p of PROVIDERS)
    await context.route(`${p.host}/**`, (r) => {
      const q = r.request()
      if (q.method() === 'OPTIONS')
        return r.fulfill({
          status: 204,
          headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
        })
      seen.push({ id: p.id, url: q.url(), headers: q.headers(), body: q.postData() })
      const x = reply(p.id)
      return r.fulfill({ status: 200, ...x, headers: { 'access-control-allow-origin': '*' } })
    })
  return seen
}
const box = (page) => page.getByRole('dialog')
const open = async (page) => {
  await tab(page, 'Practice')
  await page.getByRole('button', { name: 'Get AI help' }).click()
}
async function addKey(page, name = 'Claude', age = 'I am 18 or older') {
  const d = box(page)
  await d.getByRole('button', { name: /Set up a key|Key and provider/ }).click()
  await d.getByRole('radio', { name: age }).check()
  await d.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await d.getByRole('checkbox').check()
  await d.getByRole('textbox', { name: /^\w+ API key/ }).fill(KEY)
  await d.getByRole('button', { name: 'Save key' }).click()
}
const fill = async (page) => {
  await box(page).getByPlaceholder('Type or paste one question').fill('Find the HCF of 12 and 18.')
}

test('Copy for AI works without a key and sends nothing', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const seen = await mock(context)
  await setup(page)
  await open(page)
  await box(page).getByRole('button', { name: 'Copy for AI' }).click()
  await expect(box(page).getByRole('alert')).toHaveText('Add the question first.')
  await fill(page)
  await box(page).getByRole('button', { name: 'Copy for AI' }).click()
  await expect(box(page).getByText('Copied. Paste it into any AI app.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Find the HCF of 12 and 18.')
  await clean(page, 'AI help')
  // Closed and opened again from the mistake log, for a mistake without its question.
  await page.keyboard.press('Escape')
  await tab(page, 'Progress')
  await view(page, 'Mistakes')
  await page.getByRole('button', { name: 'Log a mistake' }).click()
  await page.getByRole('combobox', { name: 'Chapter' }).selectOption({ label: 'Real Numbers' })
  await page.getByLabel('Which question?').fill('Sample paper, Q23')
  await page.getByRole('button', { name: 'Log mistake' }).click()
  await page.getByRole('button', { name: /^Copy for AI: Real Numbers/ }).click()
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('Real Numbers: Sample paper, Q23')
  await page.getByRole('button', { name: /^AI help: Real Numbers/ }).click()
  await expect(box(page).getByPlaceholder('Type or paste one question')).toHaveValue('Real Numbers: Sample paper, Q23')
  await clean(page, 'AI help from a mistake')
  expect(seen).toEqual([])
})
test('nothing is chosen for you, and under 18 only allowed providers are shown', async ({ page }) => {
  await setup(page)
  await open(page)
  await box(page).getByRole('button', { name: 'Set up a key' }).click()
  for (const r of await box(page).getByRole('radio').all()) await expect(r).not.toBeChecked()
  await expect(box(page).locator('.providers')).toHaveCount(0)
  await box(page).getByRole('radio', { name: 'I’m under 18' }).check()
  await expect(box(page).locator('.providers button b')).toHaveText(['ChatGPT'])
  await expect(box(page)).not.toContainText(/Claude|Gemini|Google|Anthropic|Recommended/)
  await clean(page, 'AI setup, under 18')
  await box(page).getByRole('radio', { name: 'I am 18 or older' }).check()
  await expect(box(page).locator('.providers button b')).toHaveText(['Gemini', 'Claude', 'ChatGPT'])
  await expect(box(page).locator('.providers [aria-pressed="true"]')).toHaveCount(0)
  await expect(
    box(page).locator('.providers button', { hasText: 'Recommended: free, within a daily limit' }),
  ).toHaveText([/^Gemini/])
  await expect(box(page)).toContainText('Claude Pro and ChatGPT Plus do not include API use.')
  const [a, b] = await box(page)
    .getByRole('group', { name: 'Paid' })
    .getByRole('button')
    .evaluateAll((l) => l.map((x) => x.getBoundingClientRect()).map((r) => [r.top, r.width, r.height]))
  expect(a).toEqual(b)
  await box(page)
    .getByRole('button', { name: /^Gemini/ })
    .click()
  await expect(box(page)).toContainText('Google may use what you send to improve its products')
  // Axe skips what is scrolled out of view, so look at the chosen company while it is on the screen.
  await box(page).locator('.providers [aria-pressed="true"]').scrollIntoViewIfNeeded()
  await clean(page, 'AI setup, company chosen')
  // A key cannot be saved before the box is ticked.
  await box(page)
    .getByLabel(/^Google API key/)
    .fill(KEY)
  await expect(box(page).getByRole('button', { name: 'Save key' })).toBeDisabled()
  await clean(page, 'AI setup, adult')
})
test('each provider answers, as plain text, and gets only the question and answer', async ({ page, context }) => {
  const seen = await mock(context)
  await setup(page)
  await open(page)
  for (const p of PROVIDERS) {
    await addKey(page, p.name)
    await fill(page)
    await box(page)
      .getByRole('radio', { name: /^Mark my answer/ })
      .check()
    await box(page).getByRole('textbox', { name: 'Your answer' }).fill('It is 3.')
    await box(page).getByLabel('Marks for this question').fill('2')
    await box(page)
      .getByRole('button', { name: `Ask ${p.name}` })
      .click()
    await expect(box(page).locator('.said')).toHaveText('Marks: 1 out of 2\n<b>Step 1</b> is right.')
    await expect(box(page).locator('.reply')).toContainText(`${p.company}, ${p.model}`)
    await expect(box(page).getByText('AI can be wrong.')).toBeVisible()
  }
  await expect(box(page).getByText('ChatGPT: 3 requests today from this device')).toBeVisible()
  await clean(page, 'AI answer')
  expect(seen.map((x) => x.id)).toEqual(PROVIDERS.map((p) => p.id))
  for (const x of seen) {
    expect(x.url + x.body).not.toContain(KEY)
    expect(JSON.stringify(x.headers)).toContain(KEY)
    expect(x.headers.referer).toBeUndefined()
    expect(x.body).toContain('Find the HCF of 12 and 18.')
    expect(x.body).not.toMatch(/Class 10|Mathematics|progress/)
  }
  const report = await box(page).getByRole('link', { name: 'Report a bad answer' }).getAttribute('href')
  expect(report).not.toMatch(new RegExp(`${KEY}|HCF`))
})
test('a key never leaves its own place, and one tap deletes it', async ({ page, context }, info) => {
  await mock(context)
  const told = [],
    asked = []
  page.on('console', (m) => told.push(m.text()))
  page.on('request', (r) => asked.push(`${r.url()} ${r.postData() ?? ''}`))
  await setup(page)
  await open(page)
  await addKey(page)
  await fill(page)
  await box(page).getByRole('button', { name: 'Ask Claude' }).click()
  await expect(box(page).locator('.said')).toBeVisible()
  await page.keyboard.press('Escape')
  await tab(page, 'Progress')
  await view(page, 'Backup')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download backup' }).click(),
  ])
  const path = info.outputPath('backup.json')
  await file.saveAs(path)
  expect(fs.readFileSync(path, 'utf8')).not.toMatch(new RegExp(`${KEY}|pariksha-ai|anthropic`))
  expect(told.join() + asked.join() + page.url() + (await page.title())).not.toContain(KEY)
  // The study data on disk does not have it either.
  const disk = await page.evaluate(async () => {
    const all = []
    const walk = async (d) => {
      for await (const f of d.values()) {
        if (f.kind === 'directory') await walk(f)
        else all.push(await (await f.getFile()).text())
      }
    }
    await walk(await navigator.storage.getDirectory())
    return all.join()
  })
  expect(disk.length).toBeGreaterThan(100)
  expect(disk).not.toContain(KEY)

  await page.reload()
  await page.getByRole('button', { name: 'Theme and settings' }).click()
  await page.getByRole('button', { name: 'AI help: on, with Claude' }).click()
  await box(page).getByRole('button', { name: 'Delete this key' }).click()
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(KEY)
  await expect(box(page).getByLabel(/^Anthropic API key/)).toBeVisible()
  await box(page).getByRole('button', { name: 'Delete all AI settings and keys' }).click()
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
})
test('saying you are under 18 deletes keys that need an adult', async ({ page, context }) => {
  await mock(context)
  await setup(page)
  await open(page)
  await addKey(page, 'Gemini')
  await box(page).getByRole('button', { name: 'Key and provider' }).click()
  await box(page).getByRole('radio', { name: 'I’m under 18' }).check()
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(KEY)
  await box(page).getByRole('button', { name: 'Back to the question' }).click()
  await expect(box(page).getByRole('button', { name: /^Ask / })).toHaveCount(0)
})
test('a saved key for a company the app no longer offers is deleted', async ({ page }) => {
  await setup(page)
  // The first save has to be on the device before the page is opened again.
  await page.waitForTimeout(600)
  await page.evaluate((key) => {
    const ai = {
      adult: true,
      using: 'gone',
      keys: { gone: key, google: 'kept-key' },
      seen: {},
      used: { day: '', n: 0 },
    }
    localStorage.setItem('pariksha-ai', JSON.stringify(ai))
  }, KEY)
  await page.reload()
  await open(page)
  await expect(box(page).getByRole('button', { name: 'Ask Gemini' })).toBeVisible()
  const kept = await page.evaluate(() => localStorage.getItem('pariksha-ai'))
  expect(kept).not.toContain(KEY)
  expect(kept).toContain('kept-key')
})
test('failures are explained, and a limit offers another way', async ({ page, context }) => {
  let now = { status: 401, json: { error: { type: 'authentication_error' } } }
  await mock(context, () => now)
  await setup(page)
  await open(page)
  await addKey(page)
  await fill(page)
  const ask = async (words) => {
    await box(page).getByRole('button', { name: 'Ask Claude' }).click()
    await expect(box(page).locator('.notice.bad')).toContainText(words)
  }
  await ask('This key was not accepted.')
  await expect(box(page).getByRole('button', { name: 'Change the key' })).toBeVisible()
  now = { status: 402, json: { error: { type: 'billing_error' } } }
  await ask('no credit left')
  now = { status: 429, json: { error: { type: 'rate_limit_error' } } }
  await ask('You reached a limit')
  await expect(box(page).locator('.notice.bad').getByRole('button', { name: 'Copy for AI' })).toBeVisible()
  await clean(page, 'AI limit')
  await context.setOffline(true)
  await ask('You are offline.')
  await context.setOffline(false)
  await box(page).getByRole('button', { name: 'Ask Claude' }).click()
  await expect(box(page).locator('.notice.bad')).toContainText('You reached a limit')
  await box(page).getByRole('button', { name: 'Use another provider' }).click()
  // Back returns to the question, with nothing lost.
  await page.goBack()
  await expect(box(page).getByPlaceholder('Type or paste one question')).toHaveValue('Find the HCF of 12 and 18.')
})
test('the page can only contact this site, the statistics and the three providers', async ({ page }) => {
  await page.goto('/')
  const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  for (const h of HOSTS) expect(policy).toContain(h)
  const blocked = await page.evaluate(async () => {
    const seen = []
    addEventListener('securitypolicyviolation', (e) => seen.push(e.violatedDirective))
    await fetch('https://example.com/').catch(() => {})
    const s = document.createElement('script')
    s.textContent = 'window.__bad = 1'
    document.head.append(s)
    await new Promise((r) => setTimeout(r, 100))
    return { seen, ran: !!window.__bad }
  })
  expect(blocked).toEqual({ seen: ['connect-src', 'script-src-elem'], ran: false })
})
const learn = async (page, name, title, age = 'I am 18 or older') => {
  await setup(page)
  await open(page)
  await box(page).getByRole('button', { name: 'Set up a key' }).click()
  await box(page).getByRole('radio', { name: age }).check()
  await box(page)
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .click()
  await box(page).getByRole('button', { name: title }).click()
}
const sim = (page) => page.getByRole('group', { name: 'Practice screen, not the real site' })

test('a tutorial: hints, keyboard, saved progress, and Back', async ({ page }) => {
  await learn(page, 'Claude', /^Create a key/)
  await expect(sim(page)).toContainText('Practice screen, not the real site')
  await expect(sim(page).locator('input, textarea, select')).toHaveCount(0)
  await clean(page, 'tutorial screen')
  await sim(page).getByText('API keys', { exact: true }).click()
  await expect(sim(page)).toContainText('Not that one. Tap “Create key”.')
  // The step is read out, then two presses of Tab at most reach its control.
  const step = box(page).getByRole('heading', { level: 3 })
  await sim(page).getByRole('button', { name: 'Create key' }).click()
  await expect(step).toHaveText(/step 2 of 9.*Somewhere else/)
  await expect(step).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(sim(page).getByRole('button', { name: 'Somewhere else' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(step).toHaveText(/step 3 of 9/)
  await clean(page, 'tutorial dialog')
  await sim(page).getByRole('button', { name: '7 days' }).click()
  await expect(sim(page)).toContainText('Not that one. Tap “30 days”.')
  // Leaving with Back keeps the place, also after a reload.
  await page.goBack()
  await expect(box(page).getByRole('button', { name: /^Create a key/ })).toContainText('Step 3 of 9')
  await page.reload()
  await page.getByRole('button', { name: 'Get AI help' }).click()
  await box(page).getByRole('button', { name: 'Set up a key' }).click()
  await box(page)
    .getByRole('button', { name: /^Claude/ })
    .click()
  await box(page)
    .getByRole('button', { name: /^Create a key/ })
    .click()
  await expect(step).toHaveText(/step 3 of 9/)
  await box(page).getByRole('button', { name: 'Back', exact: true }).click()
  await expect(step).toHaveText(/step 2 of 9/)
  await box(page).getByRole('button', { name: 'Start again' }).click()
  await expect(step).toHaveText(/step 1 of 9/)
  for (let i = 0; i < 8; i++)
    await box(page)
      .getByRole('button', { name: /^(Skip this step|Next)$/ })
      .click()
  await clean(page, 'last step')
  await box(page).getByRole('button', { name: 'Finish' }).click()
  await expect(box(page).getByRole('button', { name: /^Create a key/ })).toContainText('Done')
})
test('tutorials work offline, and under 18 only for the provider that is allowed', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await learn(page, 'ChatGPT', /^Add money/, 'I’m under 18')
  await expect(box(page)).toContainText('If you are under 18, stop here and ask your parent or guardian.')
  await box(page).getByRole('button', { name: 'Next' }).click()
  await sim(page).getByRole('button', { name: 'Add payment details' }).click()
  await expect(box(page)).toContainText('We could not see this page ourselves')
  await clean(page, 'tutorial text')
  await expect(box(page)).not.toContainText(/Claude|Gemini|Google/)
})
test('the arrow appears after a pause, and at once when nothing may move', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await learn(page, 'Gemini', /^Create a free key/)
  await expect(sim(page)).toBeVisible()
  expect(await sim(page).getAttribute('data-waiting')).toBe(null)
  await expect(sim(page)).toHaveAttribute('data-waiting', 'true', { timeout: 6000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await sim(page).getByRole('button', { name: 'Create API key' }).click()
  await box(page).getByRole('button', { name: 'Next', exact: true }).click()
  await expect(sim(page)).toHaveAttribute('data-waiting', 'true', { timeout: 1000 })
})
