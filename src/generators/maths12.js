import { define, frac, gcd, linear, matrix, n, near, quadratic, root, signed, vec } from './kit'

const ch = (...s) => s.map((x) => `12-041.${x}`)
const nz = (r, k) => r.pick([-1, 1]) * r.int(1, k)
const det3 = (m) => {
  const [a, b, c] = m
  return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])
}

export const determinants = define(
  { id: 'determinants', version: 1, title: 'Determinants and matrix method', chapters: ch('determinants') },
  {
    easy(r) {
      const a = nz(r, 7),
        b = nz(r, 7),
        c = nz(r, 7),
        d = nz(r, 7),
        D = a * d - b * c
      return {
        q: `Find |A| if A = ${matrix([
          [a, b],
          [c, d],
        ])} (rows in order).`,
        a: n(D),
        wrong: near(D, [a * d + b * c, b * c - a * d, a * c - b * d]),
        steps: [[`|A| = (${n(a)})(${n(d)}) − (${n(b)})(${n(c)}) = ${n(D)}.`, 1]],
      }
    },
    moderate(r) {
      const c = r.int(2, 6),
        k = nz(r, 8),
        a = r.pick([1, 2, 3]) * c,
        b = ((k * c) / gcd(a, c)) * (gcd(a, c) / c)
      return {
        q: `Find k if the matrix ${matrix([
          [0, a],
          [b, c],
        ]).replace('0', 'k')} is singular.`,
        a: `k = ${n((a * b) / c)}`,
        steps: [
          [`A singular matrix has determinant 0, so ${c}k − (${a})(${n(b)}) = 0`, 1],
          [`k = ${n(a * b)} ÷ ${c} = ${n((a * b) / c)}`, 1],
        ],
      }
    },
    difficult(r) {
      let a = 0,
        b = 0,
        c = 0,
        d = 0,
        D = 0
      while (!D || Math.abs(D) === 1) {
        a = nz(r, 6)
        b = nz(r, 6)
        c = nz(r, 6)
        d = nz(r, 6)
        D = a * d - b * c
      }
      return {
        q: `Find the inverse of A = ${matrix([
          [a, b],
          [c, d],
        ])} (rows in order).`,
        a: `A⁻¹ = (1/${D < 0 ? `(${n(D)})` : D}) ${matrix([
          [d, -b],
          [-c, a],
        ])}`,
        steps: [
          [`|A| = ${n(D)}, which is not 0, so the inverse exists.`, 1],
          [
            `adj A = ${matrix([
              [d, -b],
              [-c, a],
            ])}`,
            1,
          ],
          [`A⁻¹ = (1/|A|) adj A, with |A| = ${n(D)}`, 1],
        ],
      }
    },
    boss(r) {
      const x = r.int(-4, 5),
        y = r.int(-4, 5),
        z = r.int(-4, 5)
      let m = [[0]],
        D = 0
      while (!D) {
        m = [0, 1, 2].map(() => [nz(r, 4), nz(r, 4), nz(r, 4)])
        D = det3(m)
      }
      const b = m.map((v) => v[0] * x + v[1] * y + v[2] * z)
      const eq = m.map(
        (v, i) =>
          `${linear(v[0], v[1])}${v[2] < 0 ? ' − ' : ' + '}${Math.abs(v[2]) === 1 ? '' : Math.abs(v[2])}z = ${n(b[i])}`,
      )
      const rep = (j) => det3(m.map((v, i) => v.map((q, k) => (k === j ? b[i] : q))))
      return {
        q: `Solve using matrices: ${eq.join('; ')}.`,
        a: `x = ${n(x)}, y = ${n(y)}, z = ${n(z)}`,
        steps: [
          ['Write the system as AX = B.', 1],
          [`|A| = ${n(D)}, which is not 0, so there is a unique solution X = A⁻¹B.`, 1],
          ['Find the nine cofactors and write adj A.', 1.5],
          [`(adj A)B has entries ${n(rep(0))}, ${n(rep(1))}, ${n(rep(2))}. Divide by ${n(D)}.`, 0.5],
          [`x = ${n(x)}, y = ${n(y)}, z = ${n(z)}`, 1],
        ],
      }
    },
  },
)

export const integrals = define(
  { id: 'definite-integrals', version: 1, title: 'Definite integrals', chapters: ch('integrals') },
  {
    easy(r) {
      const p = r.int(1, 3),
        a = r.int(1, 4),
        k = r.int(1, 5),
        b = k * (p + 1),
        v = k * a ** (p + 1)
      const x = ['', 'x', 'x²', 'x³', 'x⁴']
      return {
        q: `Evaluate the integral of ${b}${x[p]} dx from 0 to ${a}.`,
        a: n(v),
        wrong: near(v, [b * a ** p, b * a ** (p + 1), k * a ** p]),
        steps: [[`The antiderivative is ${k === 1 ? '' : k}${x[p + 1]}. Its value from 0 to ${a} is ${n(v)}.`, 1]],
      }
    },
    moderate(r) {
      const a = 3 * r.int(1, 3),
        b = 2 * nz(r, 4),
        c = nz(r, 6),
        lo = r.int(-1, 1),
        hi = lo + r.int(1, 3)
      const F = (x) => (a / 3) * x ** 3 + (b / 2) * x * x + c * x
      return {
        q: `Evaluate the integral of (${quadratic(a, b, c)}) dx from ${n(lo)} to ${hi}.`,
        a: n(F(hi) - F(lo)),
        steps: [
          [
            `Antiderivative F(x) = ${a / 3 === 1 ? '' : a / 3}x³${b / 2 < 0 ? ' − ' : ' + '}${Math.abs(b / 2) === 1 ? '' : Math.abs(b / 2)}x²${c < 0 ? ' − ' : ' + '}${Math.abs(c) === 1 ? '' : Math.abs(c)}x`,
            1,
          ],
          [`F(${hi}) − F(${n(lo)}) = ${n(F(hi))} − (${n(F(lo))}) = ${n(F(hi) - F(lo))}`, 1],
        ],
      }
    },
  },
)

export const area = define(
  { id: 'area-under-curves', version: 1, title: 'Area using integrals', chapters: ch('application-of-the-integrals') },
  {
    easy(r) {
      const m = 2 * r.int(1, 5),
        a = r.int(2, 8),
        v = (m * a * a) / 2,
        u = (x) => `${n(x)} sq units`
      return {
        q: `Find the area bounded by y = ${m}x, the x-axis and the line x = ${a}.`,
        a: u(v),
        wrong: near(v, [m * a * a, m * a, (m * a) / 2], u),
        steps: [[`Area = integral of ${m}x from 0 to ${a} = ${m / 2} × ${a}² = ${n(v)} sq units.`, 1]],
      }
    },
    moderate(r) {
      const k = 3 * r.int(1, 4),
        a = r.int(0, 3),
        b = a + r.int(1, 3),
        v = (k / 3) * (b ** 3 - a ** 3)
      return {
        q: `Find the area bounded by y = ${k}x², the x-axis and the lines x = ${a} and x = ${b}.`,
        a: `${n(v)} sq units`,
        steps: [
          [`Area = integral of ${k}x² from ${a} to ${b} = [${k / 3 === 1 ? '' : k / 3}x³]`, 1],
          [`= ${(k / 3) * b ** 3} − ${(k / 3) * a ** 3} = ${n(v)} sq units`, 1],
        ],
      }
    },
    difficult(r) {
      const k = r.int(1, 12)
      return {
        q: `Find the area of the region bounded by the parabola y = x² and the line y = ${k === 1 ? '' : k}x.`,
        a: `${frac(k ** 3, 6)} sq units`,
        steps: [
          [`They meet where x² = ${k === 1 ? '' : k}x, at x = 0 and x = ${k}.`, 1],
          [`Area = integral of (${k === 1 ? '' : k}x − x²) from 0 to ${k}`, 1],
          [`= ${k ** 3}/2 − ${k ** 3}/3 = ${frac(k ** 3, 6)} sq units`, 1],
        ],
      }
    },
    boss(r) {
      const p = -r.int(1, 5),
        q = r.int(1, 6),
        s = p + q,
        w = q - p
      const line = s === 0 ? n(-p * q) : `${s === 1 ? '' : s === -1 ? '−' : n(s)}x${signed(-p * q)}`
      return {
        q: `Using integration, find the area of the region bounded by the parabola y = x² and the line y = ${line}.`,
        a: `${frac(w ** 3, 6)} sq units`,
        steps: [
          [`At the points of intersection, x² = ${line}`, 1],
          [`(x${signed(-p)})(x${signed(-q)}) = 0, so x = ${n(p)} and x = ${q}`, 1],
          [`The line is above the parabola here, so area = integral of (${line} − x²) from ${n(p)} to ${q}`, 1],
          ['Integrate each term and put in the limits.', 1],
          [`Area = ${frac(w ** 3, 6)} sq units`, 1],
        ],
      }
    },
  },
)

const QUADS = [
  [1, 2, 2, 3],
  [2, 3, 6, 7],
  [1, 4, 8, 9],
  [4, 4, 7, 9],
  [2, 6, 9, 11],
  [6, 6, 7, 11],
  [2, 4, 4, 6],
  [3, 4, 12, 13],
  [2, 5, 14, 15],
  [2, 10, 11, 15],
]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const sq = (v) => v.reduce((s, x) => s + x * x, 0)
export const vectors = define(
  { id: 'vectors', version: 1, title: 'Vectors', chapters: ch('vectors') },
  {
    easy(r) {
      const t = r.pick(QUADS),
        v = r.shuffle([t[0], t[1], t[2]]).map((x) => x * r.pick([-1, 1]))
      return {
        q: `Find the magnitude of the vector ${vec(v)}.`,
        a: n(t[3]),
        wrong: near(t[3], [t[0] + t[1] + t[2], t[3] * t[3]]),
        steps: [[`√(${v.map((x) => `${Math.abs(x)}²`).join(' + ')}) = √${t[3] ** 2} = ${t[3]}.`, 1]],
      }
    },
    moderate(r) {
      const t = r.pick(QUADS),
        b = r.shuffle([t[0], t[1], t[2]]).map((x) => x * r.pick([-1, 1])),
        a = [nz(r, 6), nz(r, 6), nz(r, 6)],
        d = a.reduce((s, x, i) => s + x * b[i], 0)
      return {
        q: `Find the projection of the vector a = ${vec(a)} on the vector b = ${vec(b)}.`,
        a: frac(d, t[3]),
        steps: [
          [`a · b = ${n(d)} and |b| = ${t[3]}`, 1],
          [`Projection = (a · b)/|b| = ${frac(d, t[3])}`, 1],
        ],
      }
    },
    difficult(r) {
      let a = [1, 1, 1],
        b = a,
        c = [0, 0, 0]
      while (!sq(c)) {
        a = [nz(r, 4), nz(r, 4), nz(r, 4)]
        b = [nz(r, 4), nz(r, 4), nz(r, 4)]
        c = cross(a, b)
      }
      return {
        q: `Find the area of the parallelogram whose adjacent sides are a = ${vec(a)} and b = ${vec(b)}.`,
        a: `${root(sq(c))} sq units`,
        steps: [
          ['Area = |a × b|', 1],
          [`a × b = ${vec(c)}`, 1],
          [`Area = √${sq(c)}${root(sq(c)) === `√${sq(c)}` ? '' : ` = ${root(sq(c))}`} sq units`, 1],
        ],
      }
    },
    boss(r) {
      let a = [1, 1, 1],
        b = a,
        c = [0, 0, 0]
      while (!sq(c)) {
        a = [nz(r, 4), nz(r, 4), nz(r, 4)]
        b = [nz(r, 4), nz(r, 4), nz(r, 4)]
        c = cross(a, b)
      }
      const g = c.reduce((x, y) => gcd(x, y), 0),
        u = c.map((x) => -x / g),
        s = a.map((x, i) => x + b[i]),
        d = a.map((x, i) => x - b[i])
      return {
        q: `If a = ${vec(a)} and b = ${vec(b)}, find a unit vector perpendicular to both a + b and a − b.`,
        a: `±(1/${root(sq(u))})(${vec(u)})`,
        steps: [
          [`a + b = ${vec(s) || '0'} and a − b = ${vec(d) || '0'}`, 1],
          ['A vector perpendicular to both is (a + b) × (a − b).', 1],
          [`(a + b) × (a − b) = ${vec(c.map((x) => -2 * x))}, which is parallel to ${vec(u)}`, 1.5],
          [`Its magnitude: |${vec(u)}| = ${root(sq(u))}`, 0.5],
          [`Unit vector = ±(1/${root(sq(u))})(${vec(u)})`, 1],
        ],
      }
    },
  },
)

export const probability12 = define(
  {
    id: 'conditional-probability',
    version: 1,
    title: "Conditional probability and Bayes' theorem",
    chapters: ch('probability'),
  },
  {
    easy(r) {
      const d = r.pick([10, 12, 15, 20]),
        b = r.int(4, d - 1),
        x = r.int(1, b - 1),
        f = frac(x, b)
      return {
        q: `If P(B) = ${frac(b, d)} and P(A ∩ B) = ${frac(x, d)}, find P(A | B).`,
        a: f,
        wrong: [
          frac(x * b, d * d),
          frac(b - x, b),
          frac(x, d),
          frac(b - x, d),
          frac(x, b + 1),
          frac(b, d),
          frac(x + 1, b + 1),
        ],
        steps: [[`P(A | B) = P(A ∩ B) ÷ P(B) = ${f}.`, 1]],
      }
    },
    moderate(r) {
      const a = r.int(1, 9),
        b = r.int(1, 9),
        u = a / 10 + b / 10 - (a * b) / 100
      return {
        q: `A and B are independent events with P(A) = ${n(a / 10)} and P(B) = ${n(b / 10)}. Find P(A ∪ B).`,
        a: n(u),
        steps: [
          [`P(A ∩ B) = ${n(a / 10)} × ${n(b / 10)} = ${n((a * b) / 100)}`, 1],
          [`P(A ∪ B) = ${n(a / 10)} + ${n(b / 10)} − ${n((a * b) / 100)} = ${n(u)}`, 1],
        ],
      }
    },
    difficult(r) {
      const a = r.int(2, 7),
        b = r.int(2, 7),
        c = r.int(2, 7),
        d = r.int(2, 7),
        top = a * (c + d),
        bottom = a * (c + d) + c * (a + b)
      return {
        q: `Bag I has ${a} red and ${b} black balls. Bag II has ${c} red and ${d} black balls. A bag is chosen at random and a ball drawn from it is red. Find the probability that it came from Bag I.`,
        a: frac(top, bottom),
        steps: [
          [`P(I) = P(II) = 1/2, P(red | I) = ${frac(a, a + b)}, P(red | II) = ${frac(c, c + d)}`, 1],
          [
            `By Bayes' theorem, P(I | red) = (1/2 × ${frac(a, a + b)}) / (1/2 × ${frac(a, a + b)} + 1/2 × ${frac(c, c + d)})`,
            1,
          ],
          [`= ${frac(top, bottom)}`, 1],
        ],
      }
    },
    boss(r) {
      const s = r.pick([
          [25, 35, 40],
          [30, 30, 40],
          [20, 30, 50],
          [50, 30, 20],
          [45, 25, 30],
          [60, 30, 10],
        ]),
        e = [r.int(1, 6), r.int(1, 6), r.int(1, 6)],
        w = s.map((x, i) => x * e[i]),
        T = w.reduce((x, y) => x + y, 0),
        i = r.int(0, 2),
        nm = 'ABC'
      return {
        q: `Machines A, B and C make ${s[0]}%, ${s[1]}% and ${s[2]}% of the bolts in a factory. Of their output, ${e[0]}%, ${e[1]}% and ${e[2]}% are defective. A bolt chosen at random is defective. Find the probability that machine ${nm[i]} made it.`,
        a: frac(w[i], T),
        steps: [
          [`P(A) = ${s[0]}/100, P(B) = ${s[1]}/100, P(C) = ${s[2]}/100`, 1],
          [`P(D | A) = ${e[0]}/100, P(D | B) = ${e[1]}/100, P(D | C) = ${e[2]}/100`, 1],
          [`P(D) = (${w.join(' + ')})/10000 = ${T}/10000`, 1],
          [`By Bayes' theorem, P(${nm[i]} | D) = P(${nm[i]})P(D | ${nm[i]}) ÷ P(D) = ${w[i]}/${T}`, 1],
          [`= ${frac(w[i], T)}`, 1],
        ],
      }
    },
  },
)

const mul = (A, B) => A.map((row) => B[0].map((_, j) => row.reduce((s, x, k) => s + x * B[k][j], 0)))
const square = (r, k) => [
  [nz(r, k), nz(r, k)],
  [nz(r, k), nz(r, k)],
]
export const matrices = define(
  { id: 'matrices', version: 1, title: 'Matrices', chapters: ['12-041.matrices', '12-241.matrices'] },
  {
    easy(r) {
      const A = square(r, 6),
        B = square(r, 6),
        i = r.int(1, 2),
        j = r.int(1, 2),
        [p, q] = A[i - 1],
        [s, t] = [B[0][j - 1], B[1][j - 1]],
        v = p * s + q * t
      return {
        q: `If A = ${matrix(A)} and B = ${matrix(B)} (rows in order), find the element in row ${i} and column ${j} of AB.`,
        a: n(v),
        wrong: near(v, [
          A[i - 1][j - 1] * B[i - 1][j - 1],
          p * s - q * t,
          B[i - 1][0] * A[0][j - 1] + B[i - 1][1] * A[1][j - 1],
        ]),
        steps: [[`Row ${i} of A times column ${j} of B: (${n(p)})(${n(s)}) + (${n(q)})(${n(t)}) = ${n(v)}.`, 1]],
      }
    },
    moderate(r) {
      const A = square(r, 7),
        B = square(r, 7),
        p = r.int(2, 5),
        q = r.int(2, 5),
        R = A.map((row, i) => row.map((x, j) => p * x - q * B[i][j]))
      return {
        q: `If A = ${matrix(A)} and B = ${matrix(B)} (rows in order), find ${p}A − ${q}B.`,
        a: matrix(R),
        steps: [
          [
            `${p}A = ${matrix(A.map((x) => x.map((y) => p * y)))} and ${q}B = ${matrix(B.map((x) => x.map((y) => q * y)))}`,
            1,
          ],
          [`${p}A − ${q}B = ${matrix(R)}`, 1],
        ],
      }
    },
    difficult(r) {
      let A, B, X, Y
      do {
        A = square(r, 5)
        B = square(r, 5)
        X = mul(A, B)
        Y = mul(B, A)
      } while (String(X) === String(Y))
      return {
        q: `If A = ${matrix(A)} and B = ${matrix(B)} (rows in order), find AB and BA. Are they equal?`,
        a: `AB = ${matrix(X)}, BA = ${matrix(Y)}, so they are not equal`,
        steps: [
          [`AB = ${matrix(X)}`, 1],
          [`BA = ${matrix(Y)}`, 1],
          ['The elements differ, so AB and BA are not equal. Multiplication of matrices is not commutative.', 1],
        ],
      }
    },
    boss(r) {
      let A
      do A = square(r, 5)
      while (A[0][0] + A[1][1] === 0 || A[0][0] * A[1][1] === A[0][1] * A[1][0])
      const [[a, b], [c, d]] = A,
        S = mul(A, A),
        p = a + d,
        q = b * c - a * d
      return {
        q: `If A = ${matrix(A)} (rows in order), find A². Then find the numbers p and q for which A² = pA + qI, where I is the identity matrix of order 2.`,
        a: `A² = ${matrix(S)}, p = ${n(p)}, q = ${n(q)}`,
        steps: [
          [`A² = A × A = ${matrix(S)}`, 2],
          [`Compare row 1, column 2: ${n(S[0][1])} = ${n(b)}p, so p = ${n(p)}`, 1],
          [`Compare row 1, column 1: ${n(S[0][0])} = ${n(a)}p + q, so q = ${n(q)}`, 1],
          [`Check row 2: ${n(c)}p = ${n(S[1][0])} and ${n(d)}p + q = ${n(S[1][1])}, so both hold`, 1],
        ],
      }
    },
  },
)
