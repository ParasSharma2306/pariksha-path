import { describe, expect, test } from 'vitest'
import fs from 'node:fs'
import { ALL, findGenerator, make } from '../../src/generators'
import { MARKS } from '../../src/generators/kit'
import type { Difficulty } from '../../src/engine/types'

const SEEDS = 5000
const nums = (s: string) => (s.replace(/−/g, '-').replace(/–/g, ' to ').replace(/(\d|\)|x|y|k|n) - (\d)/g, '$1 minus $2').match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
/** Values of a, b/c and so on, in order. */
const vals = (s: string) => (s.replace(/−/g, '-').match(/-?\d+(\.\d+)?(\/\d+)?/g) ?? []).map((x) => { const [a, b] = x.split('/').map(Number); return b ? a! / b : a! })
const close = (a: number, b: number, tol = 1e-3) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))
const g = (a: number, b: number): number => (b ? g(b, a % b) : Math.abs(a))
/** Reads coefficients such as −x² + 3x − 4 for the given unknowns, then the constant. */
const coefs = (s: string, vars: string[]) => {
  const t = s.replace(/−/g, '-').replace(/\s/g, '').replace(/k̂/g, 'k').replace(/î/g, 'i').replace(/ĵ/g, 'j')
  const out = vars.map((v) => { const m = new RegExp(`([+-]?)(\\d*)${v}(?!²)`).exec(t); return m ? Number(`${m[1]}${m[2] || 1}`) : 0 })
  let rest = t; for (const v of vars) rest = rest.replace(new RegExp(`[+-]?\\d*${v}(?!²)`), '')
  return [...out, Number(rest || 0)]
}
const vecs = (s: string) => [...s.matchAll(/[ab] = ([−îĵk̂\d +]+)/gu)].map((m) => coefs(m[1]!, ['i', 'j', 'k']).slice(0, 3))
const rootOf = (s: string) => { const m = /(\d*)√(\d+)/.exec(s); return m ? Number(m[1] || 1) * Math.sqrt(Number(m[2])) : vals(s)[0]! }
const surd = (s: string, scale: number) => { const m = /(\d+)(√3)?/.exec(s)!; return Number(m[1]) * (m[2] ? Math.sqrt(3) : 1) * scale }
const X = 'x²'

/** Each check works the answer out again from the question text alone. */
const check: Record<string, Partial<Record<Difficulty, (q: string, a: string) => boolean>>> = {
  'hcf-lcm': {
    easy: (q, a) => { const [x, y] = nums(q) as [number, number]; return g(x, y) === nums(a)[0] },
    moderate: (q, a) => { const [x, y, h] = nums(q) as [number, number, number], l = nums(a)[0]!; return g(x, y) === h && l % x === 0 && l % y === 0 && l === (x * y) / h },
    difficult: (q, a) => { const v = nums(q).slice(0, 3), l = nums(a)[0]!; for (let t = 1; t < l; t++) if (v.every((x) => t % x === 0)) return false; return v.every((x) => l % x === 0) },
    boss: (q, a) => { const [x, y, p, r] = nums(q) as [number, number, number, number], d = nums(a)[0]!; return g(x - p, y - r) === d && x % d === p && y % d === r },
  },
  'quadratic-equations': {
    easy: (q, a) => { const [A, b, c] = coefs(/of (.*) = 0/.exec(q)![1]!, [X, 'x']) as [number, number, number]; return b * b - 4 * A * c === nums(a)[0] },
    moderate: (q, a) => { const [A, b, c] = coefs(/: (.*) = 0/.exec(q)![1]!, [X, 'x']) as [number, number, number], r = nums(a); return r.length === 2 && r[0] !== r[1] && r.every((x) => A * x * x + b * x + c === 0) },
    difficult: (q, a) => { const [A, b, c] = coefs(/of (.*) = 0/.exec(q)![1]!, [X, 'x']) as [number, number, number], r = vals(a); return r.length === 2 && r[0] !== r[1] && r.every((x) => close(A * x * x + b * x + c, 0)) },
    boss: (q, a) => { const [d, k] = nums(q) as [number, number], s = nums(a)[0]!; return close(d / s - d / (s + k), 1) },
  },
  'arithmetic-progressions': {
    easy: (q, a) => { const [k, x, y] = nums(q) as [number, number, number]; return x + (k - 1) * (y - x) === nums(a)[0] },
    moderate: (q, a) => { const [x, y, , t] = nums(q) as [number, number, number, number]; return x + (nums(a)[0]! - 1) * (y - x) === t },
    difficult: (q, a) => { const [k, x, y] = nums(q) as [number, number, number]; let s = 0; for (let i = 0; i < k; i++) s += x + i * (y - x); return s === nums(a)[0] },
    boss: (q, a) => { const [p, P, r, R, k] = nums(q) as [number, number, number, number, number], [f, d, s] = nums(a) as [number, number, number]; let t = 0; for (let i = 0; i < k; i++) t += f + i * d; return f + (p - 1) * d === P && f + (r - 1) * d === R && s === t },
  },
  'linear-pair': {
    easy: (q, a) => { const m = /equations (.*) = (\d+) and kx \+ (\d+)y = (\d+)/.exec(q)!, [A, B] = coefs(m[1]!, ['x', 'y']) as [number, number], k = nums(a)[0]!; return A * Number(m[3]) === k * B && Number(m[4]) * B !== Number(m[2]) * Number(m[3]) },
    moderate: (q, a) => { const [x, y] = nums(a) as [number, number]; const e = q.replace('Solve: ', '').replace(/\.$/, '').split(' and ').map((s) => { const [l, r] = s.split(' = '); return [...coefs(l!, ['x', 'y']).slice(0, 2), nums(r!)[0]!] as [number, number, number] }); return e.every(([A, B, C]) => A * x + B * y === C) && e[0]![0] * e[1]![1] !== e[0]![1] * e[1]![0] },
    difficult: (q, a) => { const [A, B, C, D, E, F] = nums(q) as [number, number, number, number, number, number], [x, y] = nums(a) as [number, number]; return A * x + B * y === C && D * x + E * y === F && A * E !== B * D },
    boss: (q, a) => { const [A, B, C, D, E, F] = nums(q) as [number, number, number, number, number, number], [b, s] = nums(a) as [number, number]; return s > 0 && b > s && close(A / (b - s) + B / (b + s), C) && close(D / (b - s) + E / (b + s), F) },
  },
  'coordinate-geometry': {
    easy: (q, a) => { const [x, y, u, v] = nums(q) as [number, number, number, number]; return close(Math.hypot(x - u, y - v), nums(a)[0]!) },
    moderate: (q, a) => { const [x, y, u, v, m, n] = nums(q) as [number, number, number, number, number, number], [p, r] = nums(a) as [number, number]; return close((m * u + n * x) / (m + n), p) && close((m * v + n * y) / (m + n), r) },
    difficult: (q, a) => { const [x, y, u, v] = nums(q) as [number, number, number, number], [m, n, zero, r] = vals(a) as [number, number, number, number]; return g(m, n) === 1 && close(m * u + n * x, 0) && zero === 0 && close((m * v + n * y) / (m + n), r) },
    boss: (q, a) => { const [x, y, u, v] = nums(q) as [number, number, number, number], [p, r, s, t, d] = nums(a) as [number, number, number, number, number]; return close(p, x + (u - x) / 3) && close(r, y + (v - y) / 3) && close(s, x + (2 * (u - x)) / 3) && close(t, y + (2 * (v - y)) / 3) && close(d, Math.hypot(u - x, v - y) / 3) },
  },
  'surface-volume': {
    easy: (q, a) => { const [r, h] = nums(q) as [number, number]; return close((22 / 7) * r * r * h, nums(a)[0]!) },
    moderate: (q, a) => { const [r, h] = nums(q) as [number, number]; return close((22 / 7) * r * Math.hypot(r, h), nums(a)[0]!) },
    difficult: (q, a) => { const [r, h] = nums(q) as [number, number]; return close((22 / 7) * r * r * (h / 3) + (2 / 3) * (22 / 7) * r ** 3, nums(a)[0]!) },
    boss: (q, a) => { const [R, r, h] = nums(q) as [number, number, number], c = nums(a)[0]!; return Number.isInteger(c) && c > 0 && close((4 / 3) * R ** 3, (c * r * r * h) / 3) },
  },
  'grouped-statistics': {
    easy: (q, a) => { const [m, d] = nums(q) as [number, number]; return 3 * d - 2 * m === nums(a)[0] },
    moderate: (q, a) => { const v = nums(q); let f = 0, s = 0; for (let i = 0; i < v.length; i += 3) { f += v[i + 2]!; s += (v[i + 2]! * (v[i]! + v[i + 1]!)) / 2 } return close(s / f, nums(a)[0]!) },
    difficult: (q, a) => { const v = nums(q), rows: number[][] = []; for (let i = 0; i < v.length; i += 3) rows.push(v.slice(i, i + 3)); const N = rows.reduce((s, r) => s + r[2]!, 0); let cf = 0; for (const [lo, hi, f] of rows as [number, number, number][]) { if (cf + f >= N / 2) return close(lo + ((N / 2 - cf) / f) * (hi - lo), nums(a)[0]!); cf += f } return false },
    boss: (q, a) => { const p = nums(a)[0]!, v = nums(q.replace(': p', `: ${p}`)), M = v[0]!; let f = 0, s = 0; for (let i = 1; i < v.length; i += 3) { f += v[i + 2]!; s += (v[i + 2]! * (v[i]! + v[i + 1]!)) / 2 } const lo = nums(/(\d+–\d+): p/.exec(q)![1]!); return p > 0 && close(s / f, M) && !close((lo[0]! + lo[1]!) / 2, M) },
  },
  'probability-basics': {
    easy: (q, a) => { const [r, b] = nums(q) as [number, number]; return close(r / (r + b), vals(a)[0]!) },
    moderate: (q, a) => { const s = nums(q)[0]!; let c = 0; for (let i = 1; i < 7; i++) for (let j = 1; j < 7; j++) if (i + j === s) c++; return close(c / 36, vals(a)[0]!) },
    difficult: (q, a) => { const [, N, k] = nums(q) as [number, number, number], v = vals(a); let s = 0, m = 0, t = 0; for (let i = 1; i <= N; i++) { if (Number.isInteger(Math.sqrt(i))) s++; if (i % k === 0) m++; if (i >= 10 && i < 100) t++ } return close(s / N, v[0]!) && close(m / N, v[1]!) && close(t / N, v[2]!) },
    boss: (q, a) => { const [T, m] = nums(q) as [number, number], x = nums(a)[0]!; return Number.isInteger(x) && x > 0 && x < T && close((x + m) / (T + m), (2 * x) / T) },
  },
  'heights-distances': {
    easy: (q, a) => { const [h, s] = [...q.matchAll(/(\d+(?:√3)?) m/g)].map((m) => surd(m[1]!, 1)) as [number, number]; return close(Math.tan((nums(a)[0]! * Math.PI) / 180), h / s) },
    moderate: (q, a) => { const [l, t] = nums(q) as [number, number]; return close(l * Math.sin((t * Math.PI) / 180), surd(a, 1)) },
    difficult: (q, a) => close(nums(q)[0]! * (Math.tan(Math.PI / 3) - 1), nums(a)[0]! * (Math.sqrt(3) - 1)),
    boss: (q, a) => { const w = nums(q)[1]!, [h, d] = a.split(', distance ') as [string, string], H = surd(h, 1), D = nums(d)[0]!; return close(H / D, Math.tan(Math.PI / 3)) && close(H / (D + w), Math.tan(Math.PI / 6)) },
  },
  determinants: {
    easy: (q, a) => { const [A, B, C, D] = nums(q) as [number, number, number, number]; return A * D - B * C === nums(a)[0] },
    moderate: (q, a) => { const [B, C, D] = nums(q) as [number, number, number]; return nums(a)[0]! * D === B * C },
    difficult: (q, a) => { const [A, B, C, D] = nums(q) as [number, number, number, number], v = nums(a.replace('A⁻¹ = (1/', '')), k = 1 / v[0]!, [e, f, h, i] = v.slice(1).map((x) => x * k) as [number, number, number, number]; return close(A * e + B * h, 1) && close(A * f + B * i, 0) && close(C * e + D * h, 0) && close(C * f + D * i, 1) },
    boss: (q, a) => { const [x, y, z] = nums(a) as [number, number, number]; const e = q.replace('Solve using matrices: ', '').replace(/\.$/, '').split('; ').map((s) => { const [l, r] = s.split(' = '); return [...coefs(l!, ['x', 'y', 'z']).slice(0, 3), nums(r!)[0]!] }); return e.length === 3 && e.every((v) => v[0]! * x + v[1]! * y + v[2]! * z === v[3]) },
  },
  'definite-integrals': {
    easy: (q, a) => { const m = /of (\d+)x([²³]?) dx from 0 to (\d+)/.exec(q)!, p = m[2] === '²' ? 2 : m[2] === '³' ? 3 : 1; return close((Number(m[1]) * Number(m[3]) ** (p + 1)) / (p + 1), nums(a)[0]!) },
    moderate: (q, a) => { const m = /\((.*)\) dx from (−?\d+) to (\d+)/.exec(q)!, [A, B, C] = coefs(m[1]!, [X, 'x']) as [number, number, number], lo = nums(m[2]!)[0]!, hi = Number(m[3]), f = (x: number) => A * x * x + B * x + C; return close(((hi - lo) / 6) * (f(lo) + 4 * f((lo + hi) / 2) + f(hi)), nums(a)[0]!) },
  },
  'area-under-curves': {
    easy: (q, a) => { const [m, x] = nums(q) as [number, number]; return close((m * x * x) / 2, nums(a)[0]!) },
    moderate: (q, a) => { const [k, l, h] = nums(q) as [number, number, number]; return close(((h - l) / 6) * k * (l * l + (l + h) ** 2 + h * h), nums(a)[0]!) },
    difficult: (q, a) => { const k = Number(/y = (\d*)x\./.exec(q)![1] || 1); return close(k ** 3 / 6, vals(a)[0]!) },
    boss: (q, a) => { const [s, c] = coefs(/line y = (.*)\.$/.exec(q)![1]!, ['x']) as [number, number], d = Math.sqrt(s * s + 4 * c); return close(d ** 3 / 6, vals(a)[0]!) },
  },
  vectors: {
    easy: (q, a) => close(Math.hypot(...coefs(/vector (.*)\.$/.exec(q)![1]!, ['i', 'j', 'k']).slice(0, 3)), nums(a)[0]!),
    moderate: (q, a) => { const [u, v] = vecs(q) as [number[], number[]]; return close(u.reduce((s, x, i) => s + x * v[i]!, 0) / Math.hypot(...v), vals(a)[0]!) },
    difficult: (q, a) => { const [u, v] = vecs(q) as [number[], number[]], d = u.reduce((s, x, i) => s + x * v[i]!, 0); return close(Math.sqrt(Math.hypot(...u) ** 2 * Math.hypot(...v) ** 2 - d * d), rootOf(a)) },
    boss: (q, a) => { const [u, v] = vecs(q) as [number[], number[]], m = /±\(1\/(.*?)\)\((.*)\)/.exec(a)!, w = coefs(m[2]!, ['i', 'j', 'k']).slice(0, 3), dot = (p: number[]) => p.reduce((s, x, i) => s + x * w[i]!, 0); return dot(u) === 0 && dot(v) === 0 && close(Math.hypot(...w), rootOf(m[1]!)) },
  },
  'conditional-probability': {
    easy: (q, a) => { const [b, x] = vals(q) as [number, number]; const p = vals(a)[0]!; return p > 0 && p < 1 && close(x / b, p) },
    moderate: (q, a) => { const [x, y] = nums(q) as [number, number]; return close(1 - (1 - x) * (1 - y), nums(a)[0]!) },
    difficult: (q, a) => { const [r, b, s, c] = nums(q) as [number, number, number, number], x = r / (r + b), y = s / (s + c); return close(x / (x + y), vals(a)[0]!) },
    boss: (q, a) => { const v = nums(q), i = 'ABC'.indexOf(/machine ([ABC]) made/.exec(q)![1]!), w = [0, 1, 2].map((k) => v[k]! * v[k + 3]!); return v[0]! + v[1]! + v[2]! === 100 && close(w[i]! / (w[0]! + w[1]! + w[2]!), vals(a)[0]!) },
  },
  'electricity-basics': {
    easy: (q, a) => { const [i, v] = nums(q) as [number, number]; return close(v / i, nums(a)[0]!) },
    moderate: (q, a) => { const [x, y, s] = nums(q) as [number, number, number]; return close(1 / (1 / x + 1 / y) + s, nums(a)[0]!) },
    difficult: (q, a) => { const [s, x, y, V] = nums(q) as [number, number, number, number], p = 1 / (1 / x + 1 / y), [i, v] = nums(a) as [number, number]; return close(V / (s + p), i) && close(i * p, v) },
    boss: (q, a) => { const [P, h, k, p, t, d, c] = nums(q) as [number, number, number, number, number, number, number], [e, r] = nums(a) as [number, number]; return close((P * h + k * p * t) * d / 1000, e) && close(e * c, r) },
  },
  'mirrors-lenses': {
    easy: (q, a) => close(100 / nums(q)[0]!, nums(a)[0]!),
    moderate: (q, a) => { const [h, u, v] = nums(q) as [number, number, number]; return close((h * v) / u, nums(a)[0]!) && a.includes('inverted') },
    difficult: (q, a) => { const [u, f] = nums(q) as [number, number], v = nums(a)[0]!; return close(1 / v + 1 / u, 1 / f, 1e-6) && u > f && a.includes(v > u ? 'enlarged' : 'diminished') },
    boss: (q, a) => { const [h, u, f] = nums(q) as [number, number, number], [v, H] = vals(a) as [number, number]; return close(1 / v + 1 / u, 1 / f, 1e-6) && u > f && close(H, (h * v) / u) && a.includes(v > u ? 'enlarged' : 'diminished') },
  },
  'straight-line-motion': {
    easy: (q, a) => { const [u, c, t] = nums(q) as [number, number, number]; return u + c * t === nums(a)[0] },
    moderate: (q, a) => { const [u, c, t] = nums(q) as [number, number, number]; return close(((u + u + c * t) / 2) * t, nums(a)[0]!) },
    difficult: (q, a) => { const u = nums(q)[0]!, [h, t] = nums(a) as [number, number]; return close((u * u) / 20, h) && close((2 * u) / 10, t) },
    boss: (q, a) => { const [c, x, y, z] = nums(q) as [number, number, number, number], [s, v] = nums(a) as [number, number], top = c * x, d = (top * (x + z)) / 2 + top * y; return close(d, s) && Math.abs(d / (x + y + z) - v) <= 0.00501 },
  },
  'laws-of-motion': {
    easy: (q, a) => { const [F, m] = nums(q) as [number, number]; return close(F / m, nums(a)[0]!) },
    moderate: (q, a) => { const [m, F, k] = nums(q) as [number, number, number]; return close(F / m - k * 10, nums(a)[0]!) && F > k * m * 10 },
    difficult: (q, a) => { const [m, M] = nums(q) as [number, number], [c, T] = nums(a) as [number, number]; return close(M * 10 - T, M * c) && close(T - m * 10, m * c) },
    boss: (q, a) => { const [M, m, k] = nums(q) as [number, number, number], [c, T] = nums(a) as [number, number]; return c > 0 && close(m * 10 - T, m * c) && close(T - k * M * 10, M * c) },
  },
  'electric-charges': {
    easy: (q, a) => { const [F, k] = nums(q) as [number, number]; return close(F / k ** 2, nums(a)[0]!) },
    moderate: (q, a) => { const [x, y, d] = nums(q) as [number, number, number]; return close((9e9 * x * 1e-6 * y * 1e-6) / (d / 100) ** 2, nums(a)[0]!, 1e-6) },
    difficult: (q, a) => { const [p, r, d] = nums(q) as [number, number, number], x = nums(a)[0]!; return x > 0 && x < d && close(p / x ** 2, r / (d - x) ** 2, 1e-9) },
    boss: (q, a) => { const [c, , d, , t] = [nums(q)[0]!, 0, nums(q)[2]!, 0, Number(/\+(\d+) nC/.exec(q)![1])] as const, sci = [...a.matchAll(/([\d.]+) × 10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g)].map((m) => Number(m[1]) * 10 ** Number([...m[2]!].map((k) => (k === '⁻' ? '-' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(k))).join(''))), E = (2 * 9e9 * c * 1e-6) / (d / 200) ** 2; return Math.abs(sci[0]! / E - 1) < 1e-6 && Math.abs(sci[1]! / (E * t * 1e-9) - 1) < 1e-6 },
  },
  'current-electricity': {
    easy: (q, a) => { const [E, r, i] = nums(q) as [number, number, number], v = nums(a)[0]!; return v > 0 && close(E - i * r, v) },
    moderate: (q, a) => { const [E, r, R] = nums(q) as [number, number, number], [i, P] = nums(a) as [number, number]; return close(E / (R + r), i) && close(i * i * R, P) },
    difficult: (q, a) => { const [i, R, j, S] = nums(q) as [number, number, number, number], [E, r] = nums(a) as [number, number]; return i !== j && close(i * (R + r), E) && close(j * (S + r), E) },
    boss: (q, a) => { const [P, Q, R, V] = nums(q) as [number, number, number, number], [S, i] = nums(a) as [number, number]; return close(P / Q, R / S) && close(V * (1 / (P + Q) + 1 / (R + S)), i) },
  },
  'photoelectric-effect': {
    easy: (q, a) => { const [e, w] = nums(q) as [number, number], k = nums(a)[0]!; return k > 0 && close(e - w, k) },
    moderate: (q, a) => { const [l, w] = nums(q) as [number, number], k = nums(a)[0]!; return k > 0 && close(1240 / l - w, k) },
    difficult: (q, a) => { const [w, l] = nums(q) as [number, number], [t, k] = nums(a) as [number, number]; return k > 0 && close(1240 / w, t) && close(1240 / l - w, k) },
    boss: (q, a) => { const [l, v, m, u] = nums(q) as [number, number, number, number], [hc, w, t] = nums(a) as [number, number, number]; return l !== m && u > 0 && v > 0 && close(hc / l - w, v) && close(hc / m - w, u) && close(hc / w, t) },
  },
  'alternating-current': {
    easy: (q, a) => { const [L, w] = nums(q) as [number, number]; return close((w * L) / 1000, nums(a)[0]!) },
    moderate: (q, a) => { const [R, x, y] = nums(q) as [number, number, number]; return close(Math.hypot(R, x - y), nums(a)[0]!) },
    difficult: (q, a) => { const [L, C, R] = nums(q) as [number, number, number], [w, Q] = nums(a) as [number, number]; return close(1 / Math.sqrt(L * C * 1e-6), w) && close((w * L) / R, Q) },
    boss: (q, a) => { const [R, L, C, V, w] = nums(q) as [number, number, number, number, number], [Z, i, f, P] = nums(a) as [number, number, number, number], z = Math.hypot(R, w * L - 1 / (w * C * 1e-6)); return close(z, Z) && close(V / z, i) && close(R / z, f) && close((V / z) ** 2 * R, P) },
  },
}

describe.each(ALL.map((x) => [`${x.id}@${x.version}`, x] as const))('%s', (_, gen) => {
  test.each(gen.levels)(`%s: ${SEEDS} seeds`, (d) => {
    const verify = check[gen.id]?.[d]
    expect(verify, 'every level needs an independent check').toBeTypeOf('function')
    for (let seed = 0; seed < SEEDS; seed++) {
      const q = gen.make(seed, d), all = JSON.stringify(q)
      if (/NaN|undefined|Infinity|null/.test(all)) throw new Error(`seed ${seed}: impossible value ${all}`)
      if (q.marks !== MARKS[d] || q.steps.reduce((a, s) => a + s.marks, 0) !== q.marks) throw new Error(`seed ${seed}: step marks do not add up`)
      if (d === 'easy' || q.distractors) {
        const o = q.distractors ?? []
        if (o.length !== 3 || new Set([q.answer, ...o]).size !== 4) throw new Error(`seed ${seed}: bad options ${[q.answer, ...o]}`)
      }
      if (!verify!(q.question, q.answer)) throw new Error(`seed ${seed}: wrong answer. ${q.question} => ${q.answer}`)
    }
  })
})

test('ids are unique and safe in a link', () => {
  expect(new Set(ALL.map((x) => `${x.id}@${x.version}`)).size).toBe(ALL.length)
  for (const x of ALL) expect(x.id).toMatch(/^[a-z0-9-]+$/)
})

test('released questions never change, so old challenge links keep working', () => {
  const file = 'tests/unit/golden.json'
  const now = Object.fromEntries(ALL.flatMap((x) => x.levels.flatMap((d) => [1, 42, 123456789, 4294967295].map((s) => [`${x.id}@${x.version}/${d}/${s}`, x.make(s, d)]))))
  if (!fs.existsSync(file) || process.env.UPDATE_GOLDEN) {
    const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
    fs.writeFileSync(file, JSON.stringify({ ...old, ...now }, null, 0).replace(/\},"/g, '},\n"') + '\n')
  }
  const saved = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>
  for (const [k, v] of Object.entries(saved)) expect(now[k], k).toEqual(v)
})

test('generators without a reviewer stay hidden', () => {
  const hidden = ALL.find((x) => !x.reviewers.length)
  if (hidden) { expect(findGenerator(hidden.id, hidden.version)).toBeDefined(); expect(make(hidden.id, hidden.version, 1, 'easy')).toBeNull() }
})
