import { define, frac, linear, n, near } from './kit'

const fact = (k) => (k < 2 ? 1 : k * fact(k - 1))
const P = (a, b) => fact(a) / fact(a - b)
const C = (a, b) => Math.round(P(a, b) / fact(b))
const nz = (r, k) => r.pick([-1, 1]) * r.int(1, k)
// Every word has a repeated letter and at least two vowels.
const WORDS = ['BALLOON', 'COMMITTEE', 'KOLKATA', 'PARALLEL', 'SUCCESSION', 'CORRIDOR', 'BARRACUDA', 'CANTEEN']
const counts = (s) => Object.values([...s].reduce((o, c) => ({ ...o, [c]: (o[c] ?? 0) + 1 }), {})).filter((k) => k > 1)
const ways = (s, extra = 0) => fact(s.length + extra) / counts(s).reduce((a, k) => a * fact(k), 1)
const shown = (s, extra = 0) => {
  const c = counts(s)
  return `${s.length + extra}!${c.length ? ` ÷ ${c.length > 1 ? '(' : ''}${c.map((k) => `${k}!`).join(' × ')}${c.length > 1 ? ')' : ''}` : ''}`
}

export const permutations = define(
  {
    id: 'permutations-combinations',
    version: 1,
    title: 'Permutations and combinations',
    chapters: ['11-041.permutations-and-combinations'],
  },
  {
    easy(r) {
      const a = r.int(6, 12),
        b = r.int(2, 4)
      return {
        q: `In how many ways can a team of ${b} be chosen from ${a} players?`,
        a: n(C(a, b)),
        wrong: near(C(a, b), [P(a, b), a * b, a ** b]),
        steps: [
          [`The order does not matter, so the number of ways is ${a}! ÷ (${b}! × ${a - b}!) = ${n(C(a, b))}.`, 1],
        ],
      }
    },
    moderate(r) {
      const m = r.int(5, 9),
        k = r.int(3, 4),
        e = Math.floor(m / 2)
      return {
        q: `How many even numbers of ${k} digits can be formed with the digits 1 to ${m} if no digit is repeated?`,
        a: n(e * P(m - 1, k - 1)),
        steps: [
          [`The last digit must be even, so there are ${e} ways to choose it`, 1],
          [
            `The other ${k - 1} places can be filled from the ${m - 1} digits left in ${P(m - 1, k - 1)} ways. Total = ${e} × ${P(m - 1, k - 1)} = ${n(e * P(m - 1, k - 1))}`,
            1,
          ],
        ],
      }
    },
    difficult(r) {
      const b = r.int(4, 7),
        w = r.int(3, 6),
        t = r.int(4, 5),
        parts = []
      for (let i = 2; i <= Math.min(w, t); i++) if (t - i <= b) parts.push([i, C(w, i) * C(b, t - i)])
      const sum = parts.reduce((a, x) => a + x[1], 0)
      return {
        q: `A committee of ${t} is to be formed from ${b} boys and ${w} girls. In how many ways can this be done if it must have at least 2 girls?`,
        a: n(sum),
        steps: [
          [`Add the cases with ${parts.map((x) => x[0]).join(', ')} girls`, 1],
          [`${parts.map(([i, v]) => `${i} girls and ${t - i} boys: ${v} ways`).join('; ')}`, 1],
          [`Total = ${parts.map((x) => x[1]).join(' + ')} = ${n(sum)}`, 1],
        ],
      }
    },
    boss(r) {
      const w = r.pick(WORDS),
        v = [...w].filter((c) => 'AEIOU'.includes(c)).join(''),
        rest = [...w].filter((c) => !'AEIOU'.includes(c)).join(''),
        all = ways(w),
        block = ways(rest, 1),
        inside = ways(v),
        together = block * inside
      return {
        q: `In how many ways can all the letters of the word ${w} be arranged? In how many of these are all the vowels together, and in how many are they not all together?`,
        a: `${n(all)} in all, ${n(together)} with the vowels together, ${n(all - together)} with them not all together`,
        steps: [
          [`All arrangements = ${shown(w)} = ${n(all)}`, 1],
          [
            `Treat the ${v.length} vowels as one block. The block and ${rest.length} consonants: ${shown(rest, 1)} = ${n(block)}`,
            1,
          ],
          [`Inside the block the vowels can be arranged in ${shown(v)} = ${n(inside)} ways`, 1],
          [`Vowels together = ${n(block)} × ${n(inside)} = ${n(together)}`, 1],
          [`Not all together = ${n(all)} − ${n(together)} = ${n(all - together)}`, 1],
        ],
      }
    },
  },
)

const gp = (a, q) => `${n(a)}, ${n(a * q)}, ${n(a * q * q)}, ...`
export const geometric = define(
  {
    id: 'geometric-progressions',
    version: 1,
    title: 'Geometric progressions',
    chapters: ['11-041.sequence-and-series'],
  },
  {
    easy(r) {
      const a = r.int(1, 7),
        q = r.pick([2, 3, -2, -3]),
        k = r.int(5, 8),
        t = a * q ** (k - 1)
      return {
        q: `Find term number ${k} of the GP ${gp(a, q)}`,
        a: n(t),
        wrong: near(t, [t * q, t / q, a + (k - 1) * q]),
        steps: [[`a = ${a}, r = ${n(q)}. Term = a × r to the power ${k - 1} = ${n(t)}.`, 1]],
      }
    },
    moderate(r) {
      const a = r.int(1, 9),
        q = r.pick([2, 3, 4]),
        k = r.int(5, 9),
        t = a * q ** (k - 1)
      return {
        q: `Which term of the GP ${gp(a, q).replace('...', '... is')} ${n(t)}?`,
        a: `Term number ${k}`,
        steps: [
          [`${a} × ${q} to the power (n − 1) = ${n(t)}, so ${q} to the power (n − 1) = ${n(t / a)}`, 1],
          [`${n(t / a)} is ${q} to the power ${k - 1}, so n = ${k}`, 1],
        ],
      }
    },
    difficult(r) {
      const a = r.int(1, 9),
        q = r.pick([2, 3, 4]),
        k = r.int(5, 9),
        s = (a * (q ** k - 1)) / (q - 1)
      return {
        q: `Find the sum of the first ${k} terms of the GP ${gp(a, q)}`,
        a: n(s),
        steps: [
          [`a = ${a}, r = ${q}, n = ${k}`, 1],
          [`Sum = a(r to the power n − 1) / (r − 1) = ${a} × (${n(q ** k)} − 1) / ${q - 1}`, 1],
          [`Sum = ${n(s)}`, 1],
        ],
      }
    },
    boss(r) {
      const a = r.int(1, 8),
        q = r.pick([2, 3]),
        i = r.int(2, 3),
        j = i + r.int(2, 3),
        k = r.int(6, 9),
        X = a * q ** (i - 1),
        Y = a * q ** (j - 1),
        s = (a * (q ** k - 1)) / (q - 1)
      return {
        q: `All the terms of a GP are positive. Term number ${i} is ${n(X)} and term number ${j} is ${n(Y)}. Find the first term, the common ratio and the sum of the first ${k} terms.`,
        a: `First term ${a}, common ratio ${q}, sum ${n(s)}`,
        steps: [
          [`Dividing the two terms, r to the power ${j - i} = ${n(Y)} ÷ ${n(X)} = ${n(Y / X)}`, 1],
          [`The terms are positive, so r = ${q}`, 1],
          [`a = ${n(X)} ÷ ${n(X / a)} = ${a}`, 1],
          [`Sum = ${a} × (${q} to the power ${k} − 1) / (${q} − 1)`, 1],
          [`Sum = ${n(s)}`, 1],
        ],
      }
    },
  },
)

const pt = (x, y) => `(${n(x)}, ${n(y)})`
export const straightLines = define(
  { id: 'straight-lines', version: 1, title: 'Straight lines', chapters: ['11-041.straight-lines'] },
  {
    easy(r) {
      const x = r.int(-8, 8),
        y = r.int(-8, 8)
      let dx = 1,
        dy = 1
      while (Math.abs(dx) === Math.abs(dy)) {
        dx = nz(r, 9)
        dy = nz(r, 9)
      }
      return {
        q: `Find the slope of the line through ${pt(x, y)} and ${pt(x + dx, y + dy)}.`,
        a: frac(dy, dx),
        wrong: [frac(dx, dy), frac(-dy, dx), frac(-dx, dy)],
        steps: [[`Slope = (${n(y + dy)} − (${n(y)})) / (${n(x + dx)} − (${n(x)})) = ${frac(dy, dx)}.`, 1]],
      }
    },
    moderate(r) {
      const x = r.int(-7, 7),
        y = r.int(-7, 7),
        m = r.pick([-1, 1]) * r.int(2, 6),
        c = m > 0 ? m * x - y : y - m * x
      return {
        q: `Find the equation of the line through ${pt(x, y)} with slope ${n(m)}.`,
        a: `${linear(Math.abs(m), m > 0 ? -1 : 1)} = ${n(c)}`,
        steps: [
          [`y − (${n(y)}) = ${n(m)}(x − (${n(x)}))`, 1],
          [`${linear(Math.abs(m), m > 0 ? -1 : 1)} = ${n(c)}`, 1],
        ],
      }
    },
    difficult(r) {
      const [a, b, h] = r.pick([
          [3, 4, 5],
          [4, 3, 5],
          [5, 12, 13],
          [12, 5, 13],
          [8, 6, 10],
          [8, 15, 17],
        ]),
        s = r.pick([-1, 1]),
        x = r.int(-6, 6),
        y = r.int(-6, 6)
      let c = 0
      while (a * x + s * b * y === c) c = r.int(-20, 20)
      const v = a * x + s * b * y - c
      return {
        q: `Find the distance of the point ${pt(x, y)} from the line ${linear(a, s * b)} = ${n(c)}.`,
        a: `${frac(Math.abs(v), h)} ${Math.abs(v) === h ? 'unit' : 'units'}`,
        steps: [
          [`Distance = |${a}(${n(x)})${s < 0 ? ' − ' : ' + '}${b}(${n(y)}) − (${n(c)})| / √(${a}² + ${b}²)`, 1],
          [`= |${n(v)}| / ${h}`, 1],
          [`= ${frac(Math.abs(v), h)} units`, 1],
        ],
      }
    },
    boss(r) {
      const [a, b] = r.pick([
          [3, 4],
          [4, 3],
        ]),
        t = r.int(1, 3),
        k = nz(r, 5),
        bx = r.int(-5, 5),
        by = r.int(-5, 5),
        cx = bx + b * t,
        cy = by - a * t,
        c = a * bx + b * by
      // A lies on a line at right angles to BC, through a point of BC, so the distance is a whole number.
      const j = r.int(-1, 2),
        ax = bx + b * j + a * k,
        ay = by - a * j + b * k,
        d = 5 * Math.abs(k)
      return {
        q: `The vertices of a triangle are A${pt(ax, ay)}, B${pt(bx, by)} and C${pt(cx, cy)}. Find the equation of BC, the length of the altitude from A, and the area of the triangle.`,
        a: `${linear(a, b)} = ${n(c)}, altitude ${d} units, area ${n((d * 5 * t) / 2)} square units`,
        steps: [
          [`Slope of BC = (${n(cy)} − (${n(by)})) / (${n(cx)} − (${n(bx)})) = ${frac(-a, b)}`, 1],
          [`y − (${n(by)}) = ${frac(-a, b)}(x − (${n(bx)})), which gives ${linear(a, b)} = ${n(c)}`, 1],
          [
            `Altitude = |${a}(${n(ax)}) + ${b}(${n(ay)}) − (${n(c)})| / √(${a}² + ${b}²) = ${n(25 * Math.abs(k))}/5 = ${d} units`,
            1,
          ],
          [`BC = √(${n(b * t)}² + ${n(a * t)}²) = ${5 * t} units`, 1],
          [`Area = ½ × ${5 * t} × ${d} = ${n((d * 5 * t) / 2)} square units`, 1],
        ],
      }
    },
  },
)
