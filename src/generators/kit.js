import { rng } from '../engine/rng'

export const MARKS = { easy: 1, moderate: 2, difficult: 3, boss: 5 }

export function define(meta, levels) {
  return {
    reviewers: [],
    ...meta,
    levels: Object.keys(levels),
    make(seed, d) {
      const fn = levels[d]
      if (!fn) throw new Error(`${meta.id} has no ${d} level`)
      const b = fn(rng(seed))
      return {
        question: b.q,
        answer: b.a,
        marks: MARKS[d],
        steps: b.steps.map(([text, marks]) => ({ text, marks })),
        ...(b.wrong ? { distractors: [...new Set(b.wrong)].filter((w) => w !== b.a).slice(0, 3) } : {}),
      }
    },
  }
}

export const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a))
export const lcm = (a, b) => (a / gcd(a, b)) * b
/** Plain number, at most 4 decimals, with a real minus sign. */
export const n = (x) => String(+x.toFixed(4) || 0).replace('-', '−')
export const frac = (a, b) => {
  const s = b < 0 ? -1 : 1,
    g = gcd(a, b) || 1
  return b / g === s ? n((s * a) / g) : `${n((s * a) / g)}/${n((s * b) / g)}`
}
/** " + 3" or " − 3" */
export const signed = (x) => (x < 0 ? ` − ${n(-x)}` : ` + ${n(x)}`)
const coef = (k, v) => (k === 1 ? v : k === -1 ? `−${v}` : `${n(k)}${v}`)
const term = (k, v) => (k === 0 ? '' : k < 0 ? ` − ${coef(-k, v)}` : ` + ${coef(k, v)}`)
export const linear = (a, b, x = 'x', y = 'y') => `${coef(a, x)}${term(b, y)}`
export const quadratic = (a, b, c) => `${coef(a, 'x²')}${term(b, 'x')}${c === 0 ? '' : signed(c)}`
export const vec = (v) => {
  const s = v.map((k, i) => term(k, 'îĵk̂'.match(/[iîjĵk]̂?/gu)[i])).join('')
  return s.startsWith(' + ') ? s.slice(3) : s.replace(/^ − /, '−')
}
export const matrix = (rows) => rows.map((r) => `[ ${r.map(n).join('  ')} ]`).join(' ')
/** √72 gives "6√2" */
export const root = (x) => {
  let out = 1,
    rest = x
  for (let k = 2; k * k <= rest; k++)
    while (rest % (k * k) === 0) {
      rest /= k * k
      out *= k
    }
  return rest === 1 ? n(out) : `${out === 1 ? '' : n(out)}√${rest}`
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
export const power10 = (e) => `10${[...String(e)].map((c) => SUP[c]).join('')}`
export const sci = (x) => {
  const e = Math.floor(Math.log10(Math.abs(x)) + 1e-9)
  return `${n(+(x / 10 ** e).toPrecision(6))} × ${power10(e)}`
}
/** Three wrong numbers: likely slips first, then near misses. */
export const near = (ans, slips, show = n) => {
  const right = show(ans),
    out = []
  const step = Math.max(1, Math.round(Math.abs(ans) / 10))
  for (const x of [...slips, ans + step, ans - step, ans + 2 * step, ans + 3 * step, ans + 4 * step]) {
    if (!Number.isFinite(x) || (ans > 0 && x <= 0)) continue
    const t = show(x)
    if (t !== right && !out.includes(t)) out.push(t)
  }
  return out.slice(0, 3)
}
