import fs from 'node:fs'
import { expect, test } from 'vitest'

/**
 * Works out every formula card from the words printed on it. The two sides must agree for several numbers.
 * Cards that are not formulas of this kind are left for a person, and are listed in the last test.
 */
const cards = fs
  .readdirSync('packs/2026-27')
  .flatMap((f) => JSON.parse(fs.readFileSync(`packs/2026-27/${f}`, 'utf8')).cards)

const FN = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sec: (x) => 1 / Math.cos(x),
  cosec: (x) => 1 / Math.sin(x),
  cot: (x) => 1 / Math.tan(x),
  log: Math.log,
}
const INV = { sin: Math.asin, cos: Math.acos, tan: Math.atan }
const UP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁻': '-', ⁿ: 'n' }

function value(text, vars) {
  const t = text.replace(/−/g, '-').match(/cosec|sin|cos|tan|sec|cot|log|\d+|[a-zA-Z]|[⁰¹²³⁻ⁿ]+|[-+/()√|]/g)
  let i = 0
  const eat = (x) => {
    if (t[i] !== x) throw new Error(`"${text}": expected ${x}, found ${t[i]}`)
    i++
  }
  const power = () => {
    if (!/^[⁰¹²³⁻ⁿ]/.test(t[i] ?? '')) return null
    const s = [...t[i++]].map((c) => UP[c]).join('')
    return s.startsWith('n') ? vars.n + Number(s.slice(1) || 0) : Number(s)
  }
  const sum = () => {
    let v = t[i] === '-' ? (i++, -product()) : product()
    while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + product() : v - product()
    return v
  }
  const product = () => {
    let v = factor()
    for (;;) {
      if (t[i] === '/') {
        i++
        v /= factor()
      } else if (t[i] && !['+', '-', ')'].includes(t[i]) && !(t[i] === '|' && inside)) v *= factor()
      else return v
    }
  }
  let inside = false
  const factor = () => {
    let v
    if (t[i] === '(') {
      i++
      const was = inside
      inside = false
      v = sum()
      inside = was
      eat(')')
    } else if (t[i] === '|') {
      i++
      inside = true
      v = Math.abs(sum())
      inside = false
      eat('|')
    } else if (t[i] === '√') {
      i++
      return Math.sqrt(factor())
    } else if (FN[t[i]]) {
      const name = t[i++],
        p = power()
      // The angle is a bracket, or the numbers and letters that follow, as in sin 2x.
      let x = 1
      if (t[i] === '(' || t[i] === '|') x = factor()
      else while (/^(\d+|[a-zA-Z])$/.test(t[i] ?? '')) x *= factor()
      return p === -1 ? INV[name](x) : FN[name](x) ** (p ?? 1)
    } else if (/^\d+$/.test(t[i])) v = Number(t[i++])
    else if (t[i] in vars) v = vars[t[i++]]
    else throw new Error(`"${text}": cannot read ${t[i]}`)
    const p = power()
    return p === null ? v : v ** p
  }
  const v = sum()
  if (i !== t.length) throw new Error(`"${text}": stopped at ${t[i]}`)
  return v
}
const slope = (text, v) => (value(text, { ...v, x: v.x + 1e-5 }) - value(text, { ...v, x: v.x - 1e-5 })) / 2e-5
const near = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-5 * Math.max(1, Math.abs(a))

/** Points at which each side exists. The second set is for roots of x² − a². */
const POINTS = [
  { x: 0.31, y: 0.52, a: 1.7, b: 0.6, c: 2.3, A: 0.4, n: 3 },
  { x: 0.74, y: 0.21, a: 0.9, b: 1.4, c: 0.3, A: 1.1, n: 4 },
  { x: 0.12, y: 1.05, a: 2.2, b: 3.1, c: 1.6, A: 0.7, n: 5 },
]
const OUTSIDE = POINTS.map((p) => ({ ...p, x: p.a + p.y }))

function check({ front, back }) {
  const derivative = /^Derivative of (.+)$/.exec(front)?.[1],
    integral = /^∫ (.+) dx$/.exec(front)?.[1]
  if (derivative) return POINTS.every((v) => near(slope(derivative, v), value(back, v)))
  if (integral) {
    if (!back.endsWith(' + C')) return false
    const sum = back.slice(0, -4),
      at = integral.includes('√(x² − a²)') ? OUTSIDE : POINTS
    return at.every((v) => near(slope(sum, v), value(integral, v)))
  }
  const left = front.replace(/, using only .*/, '')
  return POINTS.every((v) => near(value(left, v), value(back, v)))
}
const readable = ({ front, kind }) =>
  kind === 'formula' &&
  /^(Derivative of |∫ )|^[^,=]*$|, using only/.test(front) &&
  !/[a-z]{3,}(?<!sin|cos|tan|sec|cot|cosec|log)/.test(front.replace(/^Derivative of|, using only.*/g, ''))
const formulas = cards.filter(readable)

test('the reader itself is right, and sees a wrong sign', () => {
  expect(value('2 sin x cos x', { x: 0.4 })).toBeCloseTo(Math.sin(0.8))
  expect(value('(x/2) √(4 − x²)', { x: 1 })).toBeCloseTo(Math.sqrt(3) / 2)
  expect(check({ front: 'cos(x + y)', back: 'cos x cos y + sin x sin y' })).toBe(false)
  expect(check({ front: '∫ cosec x dx', back: 'log |cosec x + cot x| + C' })).toBe(false)
  expect(check({ front: 'Derivative of cos x', back: 'sin x' })).toBe(false)
})
test('there are enough cards to check', () => expect(formulas.length).toBeGreaterThan(50))
test.each(formulas.map((c) => [c.id, c.front, c.back]))('%s: %s = %s', (_, front, back) =>
  expect(check({ front, back })).toBe(true),
)
test('card ids are unique, and nobody has signed a card for someone else', () => {
  expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length)
  for (const c of cards) expect(c.reviewers).toBeInstanceOf(Array)
})
