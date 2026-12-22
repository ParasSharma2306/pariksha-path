import fs from 'node:fs'
import { expect, test } from 'vitest'
import { PROVIDERS } from '../../src/ai/providers'
import { CONSENT } from '../../src/ai/keys'
import shared from '../../src/ai/tutorials/shared'
import { targetOf } from '../../src/ai/target'

const HOME = {
  anthropic: /^(platform|support)\.claude\.com$/,
  openai: /^(platform|help)\.openai\.com$/,
  google: /^(aistudio|accounts)\.google\.com$/,
  groq: /^console\.groq\.com$/,
}
const all = await Promise.all(
  PROVIDERS.map(async (p) => [p, (await import(`../../src/ai/tutorials/${p.id}.js`)).default]),
)
const steps = (x) => ['account', 'key', 'money'].flatMap((id) => x[id].steps.map((s, i) => [`${id} ${i + 1}`, s]))

test('each provider has three tutorials, and a free key comes before any payment', () => {
  for (const [p, x] of all) {
    expect(Object.keys(x)).toEqual(['checked', 'account', 'key', 'money'])
    expect(x.checked).toBe(p.checked)
    expect(!!x.money.optional).toBe(!!p.free)
  }
  expect(all.find(([p]) => p.id === 'groq')[1].money.title).toBe('Upgrade to paid')
})
test('every step is either a practice screen with one thing to do, or text, and links only to its own company', () => {
  for (const [p, x] of all)
    for (const [at, s] of steps(x)) {
      const where = `${p.id} ${at}`
      expect(s.say, where).toBeTruthy()
      expect(!!s.blocks, where).toBe(!!s.url)
      if (s.blocks) {
        expect(!!targetOf(s) || s.blocks.some((b) => b.from), `${where} has something to tap or watch`).toBe(true)
        // If we could not see a page, we must not draw it.
        expect(s.check, where).toBeUndefined()
        expect(s.url.split('/')[0], where).toMatch(HOME[p.id])
        // We have not seen the titles of their windows, so none is drawn.
        if (s.dialog) expect([!!s.dialog.about, s.dialog.title], where).toEqual([true, undefined])
      } else expect(s.text ?? s.list, where).toBeTruthy()
      for (const url of [s.source, s.open].filter(Boolean)) expect(new URL(url).host, where).toMatch(HOME[p.id])
      expect(s.source, where).toBeTruthy()
    }
})
test('before paying, each tutorial says who can pay, how much, tax, when credit ends, and refunds', () => {
  for (const [p, x] of all) {
    const text = x.money.steps[0].list.join(' ')
    for (const word of [/adult.*own card/i, /\$|smallest amount/i, /tax/i, /bank/i, /ends|can end/i, /refund/i])
      expect(text, p.id).toMatch(word)
    expect(JSON.stringify(x.money), p.id).toMatch(/limit|cap/i)
  }
  const says = (id) => all.find(([p]) => p.id === id)[1].money.steps.map((s) => s.say)
  expect(says('openai')).toContain('Turn off “Use auto-reload”.')
  expect(says('anthropic')).toContain('Tap “Turn off”.')
})
test('everything we could not see is on the list for the owner to check', () => {
  const todo = fs.readFileSync('TODO.md', 'utf8')
  for (const [, x] of all) for (const [, s] of steps(x)) if (s.check) expect(todo).toContain(s.check)
})
test('nothing in a practice screen can be typed in or looks like a real key', () => {
  const data = JSON.stringify([...all.map(([, x]) => x), shared])
  expect(data).not.toMatch(/sk-|gsk_|AIza|\d{4} \d{4}|CVV|UPI/)
  const code = fs.readFileSync('src/features/tutorial.jsx', 'utf8')
  expect(code).not.toMatch(/<input|<textarea|<select|contentEditable/i)
  expect(code).toContain('Practice screen, not the real site')
})
test('the tutorial about this app uses the words the app uses', () => {
  const app =
    ['ai', 'practice', 'ai-buttons'].map((f) => fs.readFileSync(`src/features/${f}.jsx`, 'utf8')).join() + CONSENT
  for (const s of shared.add.steps)
    for (const b of [...(s.dialog?.blocks ?? []), ...s.blocks]) {
      for (const label of [
        s.dialog?.title,
        b.h === 'Practice' ? null : b.h,
        b.btn,
        b.pick,
        b.switch,
        ...(b.from ?? []),
      ].filter(Boolean)) {
        const words = label.replace(/\{name\}/, '{p.name}')
        if (words !== '{p.name}') expect(app, label).toContain(words)
      }
    }
})
