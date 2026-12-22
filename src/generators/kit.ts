import type { Difficulty, Step } from '../engine/types'
import { rng, type Rng } from '../engine/rng'

export type Generated = { question: string; answer: string; steps: Step[]; marks: number; distractors?: string[] }
export type Generator = {
  id: string
  version: number
  title: string
  /** Pack chapter ids this belongs to. */
  chapters: string[]
  levels: Difficulty[]
  /** Reddit or GitHub names. Hidden from the public site until someone has checked it. */
  reviewers: string[]
  make(seed: number, difficulty: Difficulty): Generated
}
export const MARKS: Record<Difficulty, number> = { easy: 1, moderate: 2, difficult: 3, boss: 5 }

type Body = { q: string; a: string; steps: [string, number][]; wrong?: string[] }
type Levels = Partial<Record<Difficulty, (r: Rng) => Body>>

export function define(meta: { id: string; version: number; title: string; chapters: string[]; reviewers?: string[] }, levels: Levels): Generator {
  return {
    reviewers: [], ...meta,
    levels: Object.keys(levels) as Difficulty[],
    make(seed, d) {
      const fn = levels[d]
      if (!fn) throw new Error(`${meta.id} has no ${d} level`)
      const b = fn(rng(seed))
      return {
        question: b.q, answer: b.a, marks: MARKS[d], steps: b.steps.map(([text, marks]) => ({ text, marks })),
        ...(b.wrong ? { distractors: [...new Set(b.wrong)].filter((w) => w !== b.a).slice(0, 3) } : {}),
      }
    },
  }
}

export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a))
export const lcm = (a: number, b: number) => (a / gcd(a, b)) * b
/** Plain number, at most 4 decimals, with a real minus sign. */
export const n = (x: number) => String(+x.toFixed(4) || 0).replace('-', '−')
export const frac = (a: number, b: number) => {
  const s = b < 0 ? -1 : 1, g = gcd(a, b) || 1
  return b / g === s ? n((s * a) / g) : `${n((s * a) / g)}/${n((s * b) / g)}`
}
/** " + 3" or " − 3" */
export const signed = (x: number) => (x < 0 ? ` − ${n(-x)}` : ` + ${n(x)}`)
const coef = (k: number, v: string) => (k === 1 ? v : k === -1 ? `−${v}` : `${n(k)}${v}`)
const term = (k: number, v: string) => (k === 0 ? '' : k < 0 ? ` − ${coef(-k, v)}` : ` + ${coef(k, v)}`)
export const linear = (a: number, b: number, x = 'x', y = 'y') => `${coef(a, x)}${term(b, y)}`
export const quadratic = (a: number, b: number, c: number) => `${coef(a, 'x²')}${term(b, 'x')}${c === 0 ? '' : signed(c)}`
export const vec = (v: number[]) => {
  const s = v.map((k, i) => term(k, 'îĵk̂'.match(/[iîjĵk]̂?/gu)![i]!)).join('')
  return s.startsWith(' + ') ? s.slice(3) : s.replace(/^ − /, '−')
}
export const matrix = (rows: number[][]) => rows.map((r) => `[ ${r.map(n).join('  ')} ]`).join(' ')
/** √72 gives "6√2" */
export const root = (x: number) => {
  let out = 1, rest = x
  for (let k = 2; k * k <= rest; k++) while (rest % (k * k) === 0) { rest /= k * k; out *= k }
  return rest === 1 ? n(out) : `${out === 1 ? '' : n(out)}√${rest}`
}
const SUP: Record<string, string> = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
export const power10 = (e: number) => `10${[...String(e)].map((c) => SUP[c]).join('')}`
export const sci = (x: number) => { const e = Math.floor(Math.log10(Math.abs(x)) + 1e-9); return `${n(+(x / 10 ** e).toPrecision(6))} × ${power10(e)}` }
/** Three wrong numbers: likely slips first, then near misses. */
export const near = (ans: number, slips: number[], show: (x: number) => string = n) => {
  const right = show(ans), out: string[] = []
  const step = Math.max(1, Math.round(Math.abs(ans) / 10))
  for (const x of [...slips, ans + step, ans - step, ans + 2 * step, ans + 3 * step, ans + 4 * step]) {
    if (!Number.isFinite(x) || (ans > 0 && x <= 0)) continue
    const t = show(x)
    if (t !== right && !out.includes(t)) out.push(t)
  }
  return out.slice(0, 3)
}
