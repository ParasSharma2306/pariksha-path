import { describe, expect, test } from 'vitest'
import fs from 'node:fs'
import { ALL, findGenerator, make } from '../../src/generators'
import { MARKS } from '../../src/generators/kit'

const SEEDS = 5000
const nums = (s) =>
  (
    s
      .replace(/−/g, '-')
      .replace(/–/g, ' to ')
      .replace(/(\d|\)|x|y|k|n) - (\d)/g, '$1 minus $2')
      .match(/-?\d+(\.\d+)?/g) ?? []
  ).map(Number)
/** Values of a, b/c and so on, in order. */
const vals = (s) =>
  (s.replace(/−/g, '-').match(/-?\d+(\.\d+)?(\/\d+)?/g) ?? []).map((x) => {
    const [a, b] = x.split('/').map(Number)
    return b ? a / b : a
  })
const close = (a, b, tol = 1e-3) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))
const g = (a, b) => (b ? g(b, a % b) : Math.abs(a))
/** Reads coefficients such as −x² + 3x − 4 for the given unknowns, then the constant. */
const coefs = (s, vars) => {
  const t = s.replace(/−/g, '-').replace(/\s/g, '').replace(/k̂/g, 'k').replace(/î/g, 'i').replace(/ĵ/g, 'j')
  const out = vars.map((v) => {
    const m = new RegExp(`([+-]?)(\\d*)${v}(?!²)`).exec(t)
    return m ? Number(`${m[1]}${m[2] || 1}`) : 0
  })
  let rest = t
  for (const v of vars) rest = rest.replace(new RegExp(`[+-]?\\d*${v}(?!²)`), '')
  return [...out, Number(rest || 0)]
}
const vecs = (s) => [...s.matchAll(/[ab] = ([−îĵk̂\d +]+)/gu)].map((m) => coefs(m[1], ['i', 'j', 'k']).slice(0, 3))
const rootOf = (s) => {
  const m = /(\d*)√(\d+)/.exec(s)
  return m ? Number(m[1] || 1) * Math.sqrt(Number(m[2])) : vals(s)[0]
}
const surd = (s, scale) => {
  const m = /(\d+)(√3)?/.exec(s)
  return Number(m[1]) * (m[2] ? Math.sqrt(3) : 1) * scale
}
const X = 'x²'

/** Each check works the answer out again from the question text alone. */
const check = {
  'hcf-lcm': {
    easy: (q, a) => {
      const [x, y] = nums(q)
      return g(x, y) === nums(a)[0]
    },
    moderate: (q, a) => {
      const [x, y, h] = nums(q),
        l = nums(a)[0]
      return g(x, y) === h && l % x === 0 && l % y === 0 && l === (x * y) / h
    },
    difficult: (q, a) => {
      const v = nums(q).slice(0, 3),
        l = nums(a)[0]
      for (let t = 1; t < l; t++) if (v.every((x) => t % x === 0)) return false
      return v.every((x) => l % x === 0)
    },
    boss: (q, a) => {
      const [x, y, p, r] = nums(q),
        d = nums(a)[0]
      return g(x - p, y - r) === d && x % d === p && y % d === r
    },
  },
  'quadratic-equations': {
    easy: (q, a) => {
      const [A, b, c] = coefs(/of (.*) = 0/.exec(q)[1], [X, 'x'])
      return b * b - 4 * A * c === nums(a)[0]
    },
    moderate: (q, a) => {
      const [A, b, c] = coefs(/: (.*) = 0/.exec(q)[1], [X, 'x']),
        r = nums(a)
      return r.length === 2 && r[0] !== r[1] && r.every((x) => A * x * x + b * x + c === 0)
    },
    difficult: (q, a) => {
      const [A, b, c] = coefs(/of (.*) = 0/.exec(q)[1], [X, 'x']),
        r = vals(a)
      return r.length === 2 && r[0] !== r[1] && r.every((x) => close(A * x * x + b * x + c, 0))
    },
    boss: (q, a) => {
      const [d, k] = nums(q),
        s = nums(a)[0]
      return close(d / s - d / (s + k), 1)
    },
  },
  'arithmetic-progressions': {
    easy: (q, a) => {
      const [k, x, y] = nums(q)
      return x + (k - 1) * (y - x) === nums(a)[0]
    },
    moderate: (q, a) => {
      const [x, y, , t] = nums(q)
      return x + (nums(a)[0] - 1) * (y - x) === t
    },
    difficult: (q, a) => {
      const [k, x, y] = nums(q)
      let s = 0
      for (let i = 0; i < k; i++) s += x + i * (y - x)
      return s === nums(a)[0]
    },
    boss: (q, a) => {
      const [p, P, r, R, k] = nums(q),
        [f, d, s] = nums(a)
      let t = 0
      for (let i = 0; i < k; i++) t += f + i * d
      return f + (p - 1) * d === P && f + (r - 1) * d === R && s === t
    },
  },
  'linear-pair': {
    easy: (q, a) => {
      const m = /equations (.*) = (\d+) and kx \+ (\d+)y = (\d+)/.exec(q),
        [A, B] = coefs(m[1], ['x', 'y']),
        k = nums(a)[0]
      return A * Number(m[3]) === k * B && Number(m[4]) * B !== Number(m[2]) * Number(m[3])
    },
    moderate: (q, a) => {
      const [x, y] = nums(a)
      const e = q
        .replace('Solve: ', '')
        .replace(/\.$/, '')
        .split(' and ')
        .map((s) => {
          const [l, r] = s.split(' = ')
          return [...coefs(l, ['x', 'y']).slice(0, 2), nums(r)[0]]
        })
      return e.every(([A, B, C]) => A * x + B * y === C) && e[0][0] * e[1][1] !== e[0][1] * e[1][0]
    },
    difficult: (q, a) => {
      const [A, B, C, D, E, F] = nums(q),
        [x, y] = nums(a)
      return A * x + B * y === C && D * x + E * y === F && A * E !== B * D
    },
    boss: (q, a) => {
      const [A, B, C, D, E, F] = nums(q),
        [b, s] = nums(a)
      return s > 0 && b > s && close(A / (b - s) + B / (b + s), C) && close(D / (b - s) + E / (b + s), F)
    },
  },
  'coordinate-geometry': {
    easy: (q, a) => {
      const [x, y, u, v] = nums(q)
      return close(Math.hypot(x - u, y - v), nums(a)[0])
    },
    moderate: (q, a) => {
      const [x, y, u, v, m, n] = nums(q),
        [p, r] = nums(a)
      return close((m * u + n * x) / (m + n), p) && close((m * v + n * y) / (m + n), r)
    },
    difficult: (q, a) => {
      const [x, y, u, v] = nums(q),
        [m, n, zero, r] = vals(a)
      return g(m, n) === 1 && close(m * u + n * x, 0) && zero === 0 && close((m * v + n * y) / (m + n), r)
    },
    boss: (q, a) => {
      const [x, y, u, v] = nums(q),
        [p, r, s, t, d] = nums(a)
      return (
        close(p, x + (u - x) / 3) &&
        close(r, y + (v - y) / 3) &&
        close(s, x + (2 * (u - x)) / 3) &&
        close(t, y + (2 * (v - y)) / 3) &&
        close(d, Math.hypot(u - x, v - y) / 3)
      )
    },
  },
  'surface-volume': {
    easy: (q, a) => {
      const [r, h] = nums(q)
      return close((22 / 7) * r * r * h, nums(a)[0])
    },
    moderate: (q, a) => {
      const [r, h] = nums(q)
      return close((22 / 7) * r * Math.hypot(r, h), nums(a)[0])
    },
    difficult: (q, a) => {
      const [r, h] = nums(q)
      return close((22 / 7) * r * r * (h / 3) + (2 / 3) * (22 / 7) * r ** 3, nums(a)[0])
    },
    boss: (q, a) => {
      const [R, r, h] = nums(q),
        c = nums(a)[0]
      return Number.isInteger(c) && c > 0 && close((4 / 3) * R ** 3, (c * r * r * h) / 3)
    },
  },
  'grouped-statistics': {
    easy: (q, a) => {
      const [m, d] = nums(q)
      return 3 * d - 2 * m === nums(a)[0]
    },
    moderate: (q, a) => {
      const v = nums(q)
      let f = 0,
        s = 0
      for (let i = 0; i < v.length; i += 3) {
        f += v[i + 2]
        s += (v[i + 2] * (v[i] + v[i + 1])) / 2
      }
      return close(s / f, nums(a)[0])
    },
    difficult: (q, a) => {
      const v = nums(q),
        rows = []
      for (let i = 0; i < v.length; i += 3) rows.push(v.slice(i, i + 3))
      const N = rows.reduce((s, r) => s + r[2], 0)
      let cf = 0
      for (const [lo, hi, f] of rows) {
        if (cf + f >= N / 2) return close(lo + ((N / 2 - cf) / f) * (hi - lo), nums(a)[0])
        cf += f
      }
      return false
    },
    boss: (q, a) => {
      const p = nums(a)[0],
        v = nums(q.replace(': p', `: ${p}`)),
        M = v[0]
      let f = 0,
        s = 0
      for (let i = 1; i < v.length; i += 3) {
        f += v[i + 2]
        s += (v[i + 2] * (v[i] + v[i + 1])) / 2
      }
      const lo = nums(/(\d+–\d+): p/.exec(q)[1])
      return p > 0 && close(s / f, M) && !close((lo[0] + lo[1]) / 2, M)
    },
  },
  'probability-basics': {
    easy: (q, a) => {
      const [r, b] = nums(q)
      return close(r / (r + b), vals(a)[0])
    },
    moderate: (q, a) => {
      const s = nums(q)[0]
      let c = 0
      for (let i = 1; i < 7; i++) for (let j = 1; j < 7; j++) if (i + j === s) c++
      return close(c / 36, vals(a)[0])
    },
    difficult: (q, a) => {
      const [, N, k] = nums(q),
        v = vals(a)
      let s = 0,
        m = 0,
        t = 0
      for (let i = 1; i <= N; i++) {
        if (Number.isInteger(Math.sqrt(i))) s++
        if (i % k === 0) m++
        if (i >= 10 && i < 100) t++
      }
      return close(s / N, v[0]) && close(m / N, v[1]) && close(t / N, v[2])
    },
    boss: (q, a) => {
      const [T, m] = nums(q),
        x = nums(a)[0]
      return Number.isInteger(x) && x > 0 && x < T && close((x + m) / (T + m), (2 * x) / T)
    },
  },
  'heights-distances': {
    easy: (q, a) => {
      const [h, s] = [...q.matchAll(/(\d+(?:√3)?) m/g)].map((m) => surd(m[1], 1))
      return close(Math.tan((nums(a)[0] * Math.PI) / 180), h / s)
    },
    moderate: (q, a) => {
      const [l, t] = nums(q)
      return close(l * Math.sin((t * Math.PI) / 180), surd(a, 1))
    },
    difficult: (q, a) => close(nums(q)[0] * (Math.tan(Math.PI / 3) - 1), nums(a)[0] * (Math.sqrt(3) - 1)),
    boss: (q, a) => {
      const w = nums(q)[1],
        [h, d] = a.split(', distance '),
        H = surd(h, 1),
        D = nums(d)[0]
      return close(H / D, Math.tan(Math.PI / 3)) && close(H / (D + w), Math.tan(Math.PI / 6))
    },
  },
  determinants: {
    easy: (q, a) => {
      const [A, B, C, D] = nums(q)
      return A * D - B * C === nums(a)[0]
    },
    moderate: (q, a) => {
      const [B, C, D] = nums(q)
      return nums(a)[0] * D === B * C
    },
    difficult: (q, a) => {
      const [A, B, C, D] = nums(q),
        v = nums(a.replace('A⁻¹ = (1/', '')),
        k = 1 / v[0],
        [e, f, h, i] = v.slice(1).map((x) => x * k)
      return close(A * e + B * h, 1) && close(A * f + B * i, 0) && close(C * e + D * h, 0) && close(C * f + D * i, 1)
    },
    boss: (q, a) => {
      const [x, y, z] = nums(a)
      const e = q
        .replace('Solve using matrices: ', '')
        .replace(/\.$/, '')
        .split('; ')
        .map((s) => {
          const [l, r] = s.split(' = ')
          return [...coefs(l, ['x', 'y', 'z']).slice(0, 3), nums(r)[0]]
        })
      return e.length === 3 && e.every((v) => v[0] * x + v[1] * y + v[2] * z === v[3])
    },
  },
  'definite-integrals': {
    easy: (q, a) => {
      const m = /of (\d+)x([²³]?) dx from 0 to (\d+)/.exec(q),
        p = m[2] === '²' ? 2 : m[2] === '³' ? 3 : 1
      return close((Number(m[1]) * Number(m[3]) ** (p + 1)) / (p + 1), nums(a)[0])
    },
    moderate: (q, a) => {
      const m = /\((.*)\) dx from (−?\d+) to (\d+)/.exec(q),
        [A, B, C] = coefs(m[1], [X, 'x']),
        lo = nums(m[2])[0],
        hi = Number(m[3]),
        f = (x) => A * x * x + B * x + C
      return close(((hi - lo) / 6) * (f(lo) + 4 * f((lo + hi) / 2) + f(hi)), nums(a)[0])
    },
  },
  'area-under-curves': {
    easy: (q, a) => {
      const [m, x] = nums(q)
      return close((m * x * x) / 2, nums(a)[0])
    },
    moderate: (q, a) => {
      const [k, l, h] = nums(q)
      return close(((h - l) / 6) * k * (l * l + (l + h) ** 2 + h * h), nums(a)[0])
    },
    difficult: (q, a) => {
      const k = Number(/y = (\d*)x\./.exec(q)[1] || 1)
      return close(k ** 3 / 6, vals(a)[0])
    },
    boss: (q, a) => {
      const [s, c] = coefs(/line y = (.*)\.$/.exec(q)[1], ['x']),
        d = Math.sqrt(s * s + 4 * c)
      return close(d ** 3 / 6, vals(a)[0])
    },
  },
  vectors: {
    easy: (q, a) => close(Math.hypot(...coefs(/vector (.*)\.$/.exec(q)[1], ['i', 'j', 'k']).slice(0, 3)), nums(a)[0]),
    moderate: (q, a) => {
      const [u, v] = vecs(q)
      return close(u.reduce((s, x, i) => s + x * v[i], 0) / Math.hypot(...v), vals(a)[0])
    },
    difficult: (q, a) => {
      const [u, v] = vecs(q),
        d = u.reduce((s, x, i) => s + x * v[i], 0)
      return close(Math.sqrt(Math.hypot(...u) ** 2 * Math.hypot(...v) ** 2 - d * d), rootOf(a))
    },
    boss: (q, a) => {
      const [u, v] = vecs(q),
        m = /±\(1\/(.*?)\)\((.*)\)/.exec(a),
        w = coefs(m[2], ['i', 'j', 'k']).slice(0, 3),
        dot = (p) => p.reduce((s, x, i) => s + x * w[i], 0)
      return dot(u) === 0 && dot(v) === 0 && close(Math.hypot(...w), rootOf(m[1]))
    },
  },
  'conditional-probability': {
    easy: (q, a) => {
      const [b, x] = vals(q)
      const p = vals(a)[0]
      return p > 0 && p < 1 && close(x / b, p)
    },
    moderate: (q, a) => {
      const [x, y] = nums(q)
      return close(1 - (1 - x) * (1 - y), nums(a)[0])
    },
    difficult: (q, a) => {
      const [r, b, s, c] = nums(q),
        x = r / (r + b),
        y = s / (s + c)
      return close(x / (x + y), vals(a)[0])
    },
    boss: (q, a) => {
      const v = nums(q),
        i = 'ABC'.indexOf(/machine ([ABC]) made/.exec(q)[1]),
        w = [0, 1, 2].map((k) => v[k] * v[k + 3])
      return v[0] + v[1] + v[2] === 100 && close(w[i] / (w[0] + w[1] + w[2]), vals(a)[0])
    },
  },
  'electricity-basics': {
    easy: (q, a) => {
      const [i, v] = nums(q)
      return close(v / i, nums(a)[0])
    },
    moderate: (q, a) => {
      const [x, y, s] = nums(q)
      return close(1 / (1 / x + 1 / y) + s, nums(a)[0])
    },
    difficult: (q, a) => {
      const [s, x, y, V] = nums(q),
        p = 1 / (1 / x + 1 / y),
        [i, v] = nums(a)
      return close(V / (s + p), i) && close(i * p, v)
    },
    boss: (q, a) => {
      const [P, h, k, p, t, d, c] = nums(q),
        [e, r] = nums(a)
      return close(((P * h + k * p * t) * d) / 1000, e) && close(e * c, r)
    },
  },
  'mirrors-lenses': {
    easy: (q, a) => close(100 / nums(q)[0], nums(a)[0]),
    moderate: (q, a) => {
      const [h, u, v] = nums(q)
      return close((h * v) / u, nums(a)[0]) && a.includes('inverted')
    },
    difficult: (q, a) => {
      const [u, f] = nums(q),
        v = nums(a)[0]
      return close(1 / v + 1 / u, 1 / f, 1e-6) && u > f && a.includes(v > u ? 'enlarged' : 'diminished')
    },
    boss: (q, a) => {
      const [h, u, f] = nums(q),
        [v, H] = vals(a)
      return (
        close(1 / v + 1 / u, 1 / f, 1e-6) &&
        u > f &&
        close(H, (h * v) / u) &&
        a.includes(v > u ? 'enlarged' : 'diminished')
      )
    },
  },
  'straight-line-motion': {
    easy: (q, a) => {
      const [u, c, t] = nums(q)
      return u + c * t === nums(a)[0]
    },
    moderate: (q, a) => {
      const [u, c, t] = nums(q)
      return close(((u + u + c * t) / 2) * t, nums(a)[0])
    },
    difficult: (q, a) => {
      const u = nums(q)[0],
        [h, t] = nums(a)
      return close((u * u) / 20, h) && close((2 * u) / 10, t)
    },
    boss: (q, a) => {
      const [c, x, y, z] = nums(q),
        [s, v] = nums(a),
        top = c * x,
        d = (top * (x + z)) / 2 + top * y
      return close(d, s) && Math.abs(d / (x + y + z) - v) <= 0.00501
    },
  },
  'laws-of-motion': {
    easy: (q, a) => {
      const [F, m] = nums(q)
      return close(F / m, nums(a)[0])
    },
    moderate: (q, a) => {
      const [m, F, k] = nums(q)
      return close(F / m - k * 10, nums(a)[0]) && F > k * m * 10
    },
    difficult: (q, a) => {
      const [m, M] = nums(q),
        [c, T] = nums(a)
      return close(M * 10 - T, M * c) && close(T - m * 10, m * c)
    },
    boss: (q, a) => {
      const [M, m, k] = nums(q),
        [c, T] = nums(a)
      return c > 0 && close(m * 10 - T, m * c) && close(T - k * M * 10, M * c)
    },
  },
  'electric-charges': {
    easy: (q, a) => {
      const [F, k] = nums(q)
      return close(F / k ** 2, nums(a)[0])
    },
    moderate: (q, a) => {
      const [x, y, d] = nums(q)
      return close((9e9 * x * 1e-6 * y * 1e-6) / (d / 100) ** 2, nums(a)[0], 1e-6)
    },
    difficult: (q, a) => {
      const [p, r, d] = nums(q),
        x = nums(a)[0]
      return x > 0 && x < d && close(p / x ** 2, r / (d - x) ** 2, 1e-9)
    },
    boss: (q, a) => {
      const [c, , d, , t] = [nums(q)[0], 0, nums(q)[2], 0, Number(/\+(\d+) nC/.exec(q)[1])],
        sci = [...a.matchAll(/([\d.]+) × 10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g)].map(
          (m) =>
            Number(m[1]) * 10 ** Number([...m[2]].map((k) => (k === '⁻' ? '-' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(k))).join('')),
        ),
        E = (2 * 9e9 * c * 1e-6) / (d / 200) ** 2
      return Math.abs(sci[0] / E - 1) < 1e-6 && Math.abs(sci[1] / (E * t * 1e-9) - 1) < 1e-6
    },
  },
  'current-electricity': {
    easy: (q, a) => {
      const [E, r, i] = nums(q),
        v = nums(a)[0]
      return v > 0 && close(E - i * r, v)
    },
    moderate: (q, a) => {
      const [E, r, R] = nums(q),
        [i, P] = nums(a)
      return close(E / (R + r), i) && close(i * i * R, P)
    },
    difficult: (q, a) => {
      const [i, R, j, S] = nums(q),
        [E, r] = nums(a)
      return i !== j && close(i * (R + r), E) && close(j * (S + r), E)
    },
    boss: (q, a) => {
      const [P, Q, R, V] = nums(q),
        [S, i] = nums(a)
      return close(P / Q, R / S) && close(V * (1 / (P + Q) + 1 / (R + S)), i)
    },
  },
  'photoelectric-effect': {
    easy: (q, a) => {
      const [e, w] = nums(q),
        k = nums(a)[0]
      return k > 0 && close(e - w, k)
    },
    moderate: (q, a) => {
      const [l, w] = nums(q),
        k = nums(a)[0]
      return k > 0 && close(1240 / l - w, k)
    },
    difficult: (q, a) => {
      const [w, l] = nums(q),
        [t, k] = nums(a)
      return k > 0 && close(1240 / w, t) && close(1240 / l - w, k)
    },
    boss: (q, a) => {
      const [l, v, m, u] = nums(q),
        [hc, w, t] = nums(a)
      return l !== m && u > 0 && v > 0 && close(hc / l - w, v) && close(hc / m - w, u) && close(hc / w, t)
    },
  },
  'alternating-current': {
    easy: (q, a) => {
      const [L, w] = nums(q)
      return close((w * L) / 1000, nums(a)[0])
    },
    moderate: (q, a) => {
      const [R, x, y] = nums(q)
      return close(Math.hypot(R, x - y), nums(a)[0])
    },
    difficult: (q, a) => {
      const [L, C, R] = nums(q),
        [w, Q] = nums(a)
      return close(1 / Math.sqrt(L * C * 1e-6), w) && close((w * L) / R, Q)
    },
    boss: (q, a) => {
      const [R, L, C, V, w] = nums(q),
        [Z, i, f, P] = nums(a),
        z = Math.hypot(R, w * L - 1 / (w * C * 1e-6))
      return close(z, Z) && close(V / z, i) && close(R / z, f) && close((V / z) ** 2 * R, P)
    },
  },
}

/* ---------- Helpers for the checks below ---------- */
const SUBS = '₀₁₂₃₄₅₆₇₈₉'
/** Reads a formula such as Na₂CO₃ into [['Na', 2], ['C', 1], ['O', 3]]. */
const atoms = (f) =>
  [...f.matchAll(/([A-Z][a-z]?)([₀-₉]*)/gu)].map((m) => [
    m[1],
    Number([...m[2]].map((c) => SUBS.indexOf(c)).join('') || 1),
  ])
/** Atomic masses exactly as the question prints them. */
const masses = (q) =>
  Object.fromEntries([...q.matchAll(/([A-Z][a-z]?) = ([\d.]+) u/g)].map((m) => [m[1], Number(m[2])]))
const molarOf = (q, f) => atoms(f).reduce((s, [e, k]) => s + masses(q)[e] * k, 0)
const formula = (q) => / g of ([A-Z][A-Za-z₀-₉]*)/u.exec(q)[1]
const sciNum = (s) => {
  const m = /([\d.]+) × 10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/.exec(s)
  return Number(m[1]) * 10 ** Number([...m[2]].map((k) => (k === '⁻' ? '-' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(k))).join(''))
}
const money = (s) => [...s.matchAll(/(−?)₹(\d+(?:\.\d+)?)/g)].map((m) => Number(m[2]) * (m[1] ? -1 : 1))
const two = (v) => [v.slice(0, 2), v.slice(2, 4)]
const cell = (A, B, i, j) => A[i][0] * B[0][j] + A[i][1] * B[1][j]
const prod = (A, B) => [cell(A, B, 0, 0), cell(A, B, 0, 1), cell(A, B, 1, 0), cell(A, B, 1, 1)]
const same = (a, b) => a.length === b.length && a.every((x, i) => close(x, b[i]))
const inner = (s) => nums(s.replace(/[A-Z]²/g, ''))
/** Every arrangement of the letters, counted by placing each letter in turn. */
const arrange = (() => {
  const seen = new Map()
  const go = (counts) => {
    const key = counts.join()
    if (!counts.some(Boolean)) return 1
    if (!seen.has(key))
      seen.set(
        key,
        counts.reduce(
          (s, k, i) =>
            k
              ? s +
                go(
                  counts
                    .with(i, k - 1)
                    .filter(Boolean)
                    .sort(),
                )
              : s,
          0,
        ),
      )
    return seen.get(key)
  }
  return (w) => go(Object.values([...w].reduce((o, c) => ({ ...o, [c]: (o[c] ?? 0) + 1 }), {})).sort())
})()
const pick = (list, k) => (k === 0 ? 1 : list < k ? 0 : pick(list - 1, k - 1) + pick(list - 1, k))
const SQ = {
  sin: { 30: 0.25, 45: 0.5, 60: 0.75 },
  cos: { 30: 0.75, 45: 0.5, 60: 0.25 },
  tan: { 30: 1 / 3, 45: 1, 60: 3 },
}

Object.assign(check, {
  'algebraic-identities': {
    easy: (q, a) => Number(/find (\d+)²/.exec(q)[1]) ** 2 === nums(a)[0],
    moderate: (q, a) => nums(q)[0] * nums(q)[1] === nums(a)[0],
    difficult: (q, a) => {
      // Looks for whole numbers that fit, then works out ab + bc + ca from them.
      const [s, t] = [Number(/c = (\d+)/.exec(q)[1]), Number(/c² = (\d+)/.exec(q)[1])]
      for (let x = 1; x < s; x++)
        for (let y = x; x + y < s; y++) {
          const z = s - x - y
          if (x * x + y * y + z * z === t) return x * y + y * z + z * x === nums(a)[0]
        }
      return false
    },
    boss: (q, a) => {
      const [per, ar] = nums(q),
        [d2, diff, l, b] = nums(a)
      return 2 * (l + b) === per && l * b === ar && l * l + b * b === d2 && l - b === diff && diff > 0
    },
  },
  'trigonometric-ratios': {
    easy: (q, a) => {
      const [ab, bc, ac] = nums(q)
      return ab ** 2 + bc ** 2 === ac ** 2 && close(vals(a)[0], bc / ac)
    },
    moderate: (q, a) => {
      const A = Math.atan(vals(q)[0]),
        [s, c] = vals(a)
      return close(s, Math.sin(A)) && close(c, Math.cos(A))
    },
    difficult: (q, a) => {
      const m = [...q.matchAll(/(\d*) ?(sin|cos|tan)² (\d+)°/g)].map((x) => Number(x[1] || 1) * SQ[x[2]][x[3]])
      return m.length === 3 && close(m[0] + m[1] - m[2], vals(a)[0])
    },
    boss: (q, a) => {
      const A = Math.atan(vals(/tan A = ([\d/]+)/.exec(q)[1])[0]),
        [m, k] = nums(/of \((.*?)\)/.exec(q)[1]),
        [s, c] = [Math.sin(A), Math.cos(A)],
        v = vals(a)
      return close(v[0], s) && close(v[1], c) && close(v[2], (m * s + k * c) / (m * s - k * c), 1e-6)
    },
  },
  'sectors-segments': {
    easy: (q, a) => {
      const [deg, R] = nums(q)
      return close((((2 * 22) / 7) * R * deg) / 360, nums(a)[0], 1e-6)
    },
    moderate: (q, a) => {
      const [R, deg] = nums(q)
      return close(((22 / 7) * R * R * deg) / 360, nums(a)[0], 1e-6)
    },
    difficult: (q, a) => {
      const [R, min] = nums(q)
      return min < 60 && close(((22 / 7) * R * R * min) / 60, nums(a)[0], 1e-6)
    },
    boss: (q, a) => {
      const [R] = nums(q),
        c = (22 / 7) * R * R,
        [s, seg, big] = nums(a.replace(/cm²/g, ''))
      return close(s, c / 4) && close(seg, c / 4 - R ** 2 / 2) && close(seg + big, c)
    },
  },
  'permutations-combinations': {
    easy: (q, a) => {
      const [b, k] = nums(q)
      return pick(k, b) === nums(a)[0]
    },
    moderate: (q, a) => {
      // Goes through the numbers one by one.
      const [k, , m] = nums(q)
      let c = 0
      const go = (used, last, left) => {
        if (!left) return void (c += last % 2 === 0)
        for (let d = 1; d <= m; d++) if (!(used & (1 << d))) go(used | (1 << d), d, left - 1)
      }
      go(0, 0, k)
      return c === nums(a)[0]
    },
    difficult: (q, a) => {
      const [t, b, w, least] = nums(q)
      // All committees, less those with too few girls.
      let c = pick(b + w, t)
      for (let i = 0; i < least; i++) c -= pick(w, i) * pick(b, t - i)
      return c === nums(a)[0]
    },
    boss: (q, a) => {
      const w = /word ([A-Z]+)/.exec(q)[1],
        v = w.replace(/[^AEIOU]/g, ''),
        [all, tog, apart] = nums(a)
      return all === arrange(w) && tog === arrange(`${w.replace(/[AEIOU]/g, '')}*`) * arrange(v) && all - tog === apart
    },
  },
  'geometric-progressions': {
    easy: (q, a) => {
      const [k, x, y] = nums(q)
      let t = x
      for (let i = 1; i < k; i++) t *= y / x
      return close(t, nums(a)[0])
    },
    moderate: (q, a) => {
      const [x, y, , t] = nums(q)
      let v = x,
        i = 1
      while (v < t) {
        v *= y / x
        i++
      }
      return close(v, t) && i === nums(a)[0]
    },
    difficult: (q, a) => {
      const [k, x, y] = nums(q)
      let s = 0,
        t = x
      for (let i = 0; i < k; i++) {
        s += t
        t *= y / x
      }
      return close(s, nums(a)[0], 1e-9)
    },
    boss: (q, a) => {
      const [i, X, j, Y, k] = nums(q),
        [f, c, s] = nums(a)
      let sum = 0
      for (let e = 0; e < k; e++) sum += f * c ** e
      return c > 0 && f * c ** (i - 1) === X && f * c ** (j - 1) === Y && sum === s
    },
  },
  'straight-lines': {
    easy: (q, a) => {
      const [x, y, u, v] = nums(q)
      return close((v - y) / (u - x), vals(a)[0])
    },
    moderate: (q, a) => {
      const [x, y, m] = nums(q),
        [l, r] = a.split(' = '),
        [A, B] = coefs(l, ['x', 'y'])
      return A * x + B * y === nums(r)[0] && close(-A / B, m)
    },
    difficult: (q, a) => {
      const [x, y] = nums(q),
        m = /line (.*) = (.*)\.$/.exec(q),
        [A, B] = coefs(m[1], ['x', 'y']),
        c = nums(m[2])[0],
        // The foot of the perpendicular, then the distance to it.
        k = (A * x + B * y - c) / (A * A + B * B)
      return vals(a)[0] > 0 && close(Math.hypot(k * A, k * B), vals(a)[0])
    },
    boss: (q, a) => {
      const [ax, ay, bx, by, cx, cy] = nums(q),
        [eq, rest] = a.split(', altitude '),
        [l, r] = eq.split(' = '),
        [A, B] = coefs(l, ['x', 'y']),
        c = nums(r)[0],
        [h, S] = nums(rest),
        area = Math.abs(ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)) / 2
      return (
        area > 0 &&
        A * bx + B * by === c &&
        A * cx + B * cy === c &&
        close(S, area) &&
        close(h, (2 * area) / Math.hypot(cx - bx, cy - by))
      )
    },
  },
  matrices: {
    easy: (q, a) => {
      const v = nums(q),
        [i, j] = v.slice(8)
      return cell(two(v), two(v.slice(4)), i - 1, j - 1) === nums(a)[0]
    },
    moderate: (q, a) => {
      const v = nums(q.split('find')[0]),
        [p, k] = nums(q.split('find')[1].replace(' − ', ' '))
      return same(
        v.slice(0, 4).map((x, i) => p * x - k * v[i + 4]),
        nums(a),
      )
    },
    difficult: (q, a) => {
      const v = nums(q),
        [A, B] = [two(v), two(v.slice(4))]
      return same([...prod(A, B), ...prod(B, A)], nums(a)) && !same(prod(A, B), prod(B, A))
    },
    boss: (q, a) => {
      const v = nums(q.split('(rows')[0]),
        A = two(v),
        w = inner(a),
        [p, k] = w.slice(4)
      return (
        same(prod(A, A), w.slice(0, 4)) &&
        same(
          v.map((x, i) => p * x + (i % 3 ? 0 : k)),
          w.slice(0, 4),
        )
      )
    },
  },
  'mole-concept': {
    easy: (q, a) => close(nums(q)[0] / molarOf(q, formula(q)), nums(a)[0]),
    moderate: (q, a) => Math.abs(((nums(q)[0] / molarOf(q, formula(q))) * 6.022e23) / sciNum(a) - 1) < 1e-5,
    difficult: (q, a) => {
      const f = /element in ([A-Z][A-Za-z₀-₉]*)/u.exec(q)[1],
        M = molarOf(q, f)
      return (
        a ===
        atoms(f)
          .map(([e, k]) => `${e} ${((masses(q)[e] * k * 100) / M).toFixed(2)}%`)
          .join(', ')
      )
    },
    boss: (q, a) => {
      const [gN, gH] = [Number(/(\d+) g of nitrogen/.exec(q)[1]), Number(/(\d+) g of hydrogen/.exec(q)[1])],
        [made, left] = nums(a),
        // Runs the reaction until one reactant is used up. Mass is conserved.
        turns = Math.min(gN / 28, gH / 6),
        lim = gN / 28 < gH / 6 ? 'Nitrogen' : 'Hydrogen'
      return a.startsWith(lim) && left > 0 && close(made, turns * 34, 0.006) && close(made + left, gN + gH, 0.011)
    },
  },
  solutions: {
    easy: (q, a) => {
      const [m, M, V] = nums(q)
      return close(m / M / (V / 1000), nums(a)[0])
    },
    moderate: (q, a) => {
      const [m, M, W] = nums(q)
      return close(m / M / (W / 1000), nums(a)[0])
    },
    difficult: (q, a) => {
      const [m, W, dT, Kf] = nums(q)
      return close((Kf * m * 1000) / (dT * W), nums(a)[0])
    },
    boss: (q, a) => {
      const [p, r, x, y] = nums(q),
        [T, f] = nums(a),
        pa = (p * x) / (x + y),
        pb = (r * y) / (x + y)
      return close(pa + pb, T) && Math.abs(pa / (pa + pb) - f) < 6e-4
    },
  },
  'chemical-kinetics': {
    // 0.693 is log 2 rounded, so allow for that and no more.
    easy: (q, a) => Math.abs((nums(a)[0] * nums(q)[0]) / Math.LN2 - 1) < 1e-3,
    moderate: (q, a) => {
      const [T, m, t] = nums(q)
      return close(m * Math.exp((-Math.LN2 * t) / T), nums(a)[0])
    },
    difficult: (q, a) => {
      const [k, pc] = nums(q)
      return Math.abs(-Math.log(1 - pc / 100) / k / nums(a)[0] - 1) < 1e-2
    },
    boss: (q, a) => {
      const v = [...q.matchAll(/\[A\] = ([\d.]+) M and \[B\] = ([\d.]+) M,? (?:and|it) was ([\d.]+)/g)].map((m) =>
          m.slice(1).map(Number),
        ),
        word = ['zero', 'first', 'second'],
        m = /^(\w+) order in A, (\w+) order in B, k = (\d+) (.*)$/.exec(a),
        [x, y] = [word.indexOf(m[1]), word.indexOf(m[2])]
      return (
        v.length === 3 &&
        v.every(([A, B, rate]) => Math.abs((Number(m[3]) * A ** x * B ** y) / rate - 1) < 1e-4) &&
        m[4] === [, 'min⁻¹', 'L mol⁻¹ min⁻¹', 'L² mol⁻² min⁻¹'][x + y]
      )
    },
  },
  'national-income': {
    easy: (q, a) => money(q)[0] - money(q)[1] === money(a)[0],
    moderate: (q, a) => {
      const [G, d, t] = money(q)
      return G === money(a)[0] + d + t
    },
    difficult: (q, a) => {
      const [G, d, t, s, f] = money(q)
      return G + f - d + s - t === money(a)[0]
    },
    boss: (q, a) => {
      const [c, gov, i, x, m, d, t, f] = money(q),
        [G, N] = money(a)
      return G === c + gov + i + x - m && N === G + f - t - d
    },
  },
  'accounting-ratios': {
    easy: (q, a) => close(money(q)[0] / money(q)[1], nums(a)[0]),
    moderate: (q, a) => {
      const [A, i, p, L] = money(q)
      return close((A - i - p) / L, nums(a)[0])
    },
    difficult: (q, a) => {
      const [S, o, c] = money(q),
        pc = Number(/(\d+)% of it/.exec(q)[1])
      return close((S * (100 - pc)) / 100 / ((o + c) / 2), nums(a)[0])
    },
    boss: (q, a) => {
      const [cap, res, debt, cl] = money(q),
        [d, t, p] = [...a.matchAll(/([\d.]+) : 1/g)].map((m) => Number(m[1])),
        E = cap + res,
        off = (x, y) => Math.abs(x - y) < 0.00501
      return off(debt / E, d) && off((E + debt + cl) / debt, t) && off(E / (E + debt + cl), p)
    },
  },
  depreciation: {
    easy: (q, a) => {
      const [c, s] = money(q),
        y = Number(/after (\d+) years/.exec(q)[1])
      return money(a)[0] * y + s === c
    },
    moderate: (q, a) => {
      const [c, i] = money(q),
        p = Number(/(\d+)% a year/.exec(q)[1]),
        y = Number(/after (\d+) years/.exec(q)[1])
      return close((c + i) * (1 - (p * y) / 100), money(a)[0])
    },
    difficult: (q, a) => close(money(q)[0] * (1 - Number(/(\d+)%/.exec(q)[1]) / 100) ** 3, money(a)[0]),
    boss: (q, a) => {
      const [c, S] = money(q),
        [b, d] = money(a)
      return (
        close(c * (1 - Number(/(\d+)%/.exec(q)[1]) / 100) ** 3, b) && close(a.includes('profit') ? b + d : b - d, S)
      )
    },
  },
})

describe.each(ALL.map((x) => [`${x.id}@${x.version}`, x]))('%s', (_, gen) => {
  test.each(gen.levels)(`%s: ${SEEDS} seeds`, (d) => {
    const verify = check[gen.id]?.[d]
    expect(verify, 'every level needs an independent check').toBeTypeOf('function')
    for (let seed = 0; seed < SEEDS; seed++) {
      const q = gen.make(seed, d),
        all = JSON.stringify(q)
      if (/NaN|undefined|Infinity|null/.test(all)) throw new Error(`seed ${seed}: impossible value ${all}`)
      if (q.marks !== MARKS[d] || q.steps.reduce((a, s) => a + s.marks, 0) !== q.marks)
        throw new Error(`seed ${seed}: step marks do not add up`)
      if (d === 'easy' || q.distractors) {
        const o = q.distractors ?? []
        if (o.length !== 3 || new Set([q.answer, ...o]).size !== 4)
          throw new Error(`seed ${seed}: bad options ${[q.answer, ...o]}`)
      }
      if (!verify(q.question, q.answer)) throw new Error(`seed ${seed}: wrong answer. ${q.question} => ${q.answer}`)
    }
  })
})

test('ids are unique and safe in a link', () => {
  expect(new Set(ALL.map((x) => `${x.id}@${x.version}`)).size).toBe(ALL.length)
  for (const x of ALL) expect(x.id).toMatch(/^[a-z0-9-]+$/)
})

test('released questions never change, so old challenge links keep working', () => {
  const file = 'tests/unit/golden.json'
  const now = Object.fromEntries(
    ALL.flatMap((x) =>
      x.levels.flatMap((d) =>
        [1, 42, 123456789, 4294967295].map((s) => [`${x.id}@${x.version}/${d}/${s}`, x.make(s, d)]),
      ),
    ),
  )
  if (!fs.existsSync(file) || process.env.UPDATE_GOLDEN) {
    const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
    fs.writeFileSync(file, JSON.stringify({ ...old, ...now }, null, 0).replace(/\},"/g, '},\n"') + '\n')
  }
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
  for (const [k, v] of Object.entries(saved)) expect(now[k], k).toEqual(v)
})

test('generators without a reviewer stay hidden', () => {
  const hidden = ALL.find((x) => !x.reviewers.length)
  if (hidden) {
    expect(findGenerator(hidden.id, hidden.version)).toBeDefined()
    expect(make(hidden.id, hidden.version, 1, 'easy')).toBeNull()
  }
})
