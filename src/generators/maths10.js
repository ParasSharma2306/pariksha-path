import { define, frac, gcd, lcm, linear, n, near, quadratic, signed } from './kit'

const ch = (slug) => [`10-041.${slug}`, `10-241.${slug}`]
const coprime = (r, lo, hi) => {
  for (;;) {
    const a = r.int(lo, hi),
      b = r.int(lo, hi)
    if (a !== b && gcd(a, b) === 1) return [a, b]
  }
}

export const hcfLcm = define(
  { id: 'hcf-lcm', version: 1, title: 'HCF and LCM', chapters: ch('real-numbers') },
  {
    easy(r) {
      const g = r.int(4, 18),
        [a, b] = coprime(r, 2, 9)
      return {
        q: `Find the HCF of ${g * a} and ${g * b}.`,
        a: n(g),
        wrong: near(g, [g * a * b, g * 2, Math.min(a, b)]),
        steps: [
          [
            `${g * a} = ${g} × ${a} and ${g * b} = ${g} × ${b}. ${a} and ${b} have no common factor, so the HCF is ${g}.`,
            1,
          ],
        ],
      }
    },
    moderate(r) {
      const g = r.int(3, 15),
        [a, b] = coprime(r, 3, 13),
        x = g * a,
        y = g * b
      return {
        q: `The HCF of ${x} and ${y} is ${g}. Find their LCM.`,
        a: n(g * a * b),
        steps: [
          [`HCF × LCM = product of the two numbers, so LCM = (${x} × ${y}) ÷ ${g}.`, 1],
          [`LCM = ${n(g * a * b)}.`, 1],
        ],
      }
    },
    difficult(r) {
      const base = r.pick([2, 3, 4, 5, 6]),
        [p, q, s] = r.shuffle([2, 3, 4, 5, 7]).slice(0, 3)
      const v = [base * p, base * q, base * s],
        l = v.reduce(lcm)
      return {
        q: `Three bells ring at intervals of ${v[0]}, ${v[1]} and ${v[2]} minutes. They ring together at 6 am. After how many minutes will they next ring together?`,
        a: `${n(l)} minutes`,
        steps: [
          ['They ring together after a time that is a multiple of all three intervals, so we need the LCM.', 1],
          [`Write ${v.join(', ')} as products of primes and take the highest power of each prime.`, 1],
          [`LCM = ${n(l)}, so they ring together after ${n(l)} minutes.`, 1],
        ],
      }
    },
    boss(r) {
      const g = r.int(12, 45),
        [a, b] = coprime(r, 3, 14),
        p = r.int(2, 11),
        q = r.int(2, 11),
        x = g * a + p,
        y = g * b + q
      return {
        q: `Find the greatest number that divides ${x} and ${y}, leaving remainders ${p} and ${q} respectively.`,
        a: n(g),
        steps: [
          [`The number divides ${x} − ${p} = ${g * a} exactly.`, 1],
          [`It also divides ${y} − ${q} = ${g * b} exactly.`, 1],
          [`So it is the HCF of ${g * a} and ${g * b}.`, 1],
          [`${g * a} = ${g} × ${a} and ${g * b} = ${g} × ${b}, where ${a} and ${b} have no common factor.`, 1],
          [`The greatest number is ${g}. It is larger than both remainders, so it works.`, 1],
        ],
      }
    },
  },
)

export const quadratics = define(
  { id: 'quadratic-equations', version: 1, title: 'Quadratic equations', chapters: ch('quadratic-equations') },
  {
    easy(r) {
      const a = r.int(1, 5),
        b = r.pick([-1, 1]) * r.int(2, 9),
        c = r.pick([-1, 1]) * r.int(1, 7),
        d = b * b - 4 * a * c
      return {
        q: `Find the discriminant of ${quadratic(a, b, c)} = 0.`,
        a: n(d),
        wrong: near(d, [b * b + 4 * a * c, -d, 2 * b - 4 * a * c]),
        steps: [[`D = b² − 4ac = (${n(b)})² − 4(${a})(${n(c)}) = ${n(d)}.`, 1]],
      }
    },
    moderate(r) {
      let p = 0,
        q = 0
      while (!p || !q || p === q || p === -q) {
        p = r.int(-9, 9)
        q = r.int(-9, 9)
      }
      const [lo, hi] = [Math.min(p, q), Math.max(p, q)]
      return {
        q: `Solve by factorisation: ${quadratic(1, -(p + q), p * q)} = 0.`,
        a: `x = ${n(lo)} or x = ${n(hi)}`,
        steps: [
          [`(x${signed(-lo)})(x${signed(-hi)}) = 0`, 1],
          [`x = ${n(lo)} or x = ${n(hi)}`, 1],
        ],
      }
    },
    difficult(r) {
      const m = r.pick([2, 3, 5]),
        k = r.pick([2, 3, 4].filter((x) => x !== m))
      let p = 0,
        q = 0
      while (!p || !q || gcd(p, m) !== 1 || gcd(q, k) !== 1 || p * k === q * m || p * k === -q * m) {
        p = r.int(-7, 7)
        q = r.int(-7, 7)
      }
      const a = m * k,
        b = -(m * q + k * p),
        c = p * q,
        D = b * b - 4 * a * c,
        s = Math.sqrt(D)
      const roots = [
        [p, m],
        [q, k],
      ]
        .sort((x, y) => x[0] / x[1] - y[0] / y[1])
        .map(([x, y]) => frac(x, y))
      return {
        q: `Find the roots of ${quadratic(a, b, c)} = 0 using the quadratic formula.`,
        a: `x = ${roots[0]} or x = ${roots[1]}`,
        steps: [
          [`D = (${n(b)})² − 4(${a})(${n(c)}) = ${n(D)}`, 1],
          [`x = (${n(-b)} ± √${n(D)}) / ${2 * a} = (${n(-b)} ± ${n(s)}) / ${2 * a}`, 1],
          [`x = ${roots[0]} or x = ${roots[1]}`, 1],
        ],
      }
    },
    boss(r) {
      const k = r.pick([5, 10]),
        s = k * r.int(k === 5 ? 5 : 3, k === 5 ? 12 : 8),
        D = (s * (s + k)) / k
      return {
        q: `A train covers ${n(D)} km at a uniform speed. If the speed had been ${k} km/h more, it would have taken 1 hour less for the same journey. Find the speed of the train.`,
        a: `${s} km/h`,
        steps: [
          ['Let the speed be x km/h.', 0.5],
          [`${n(D)}/x − ${n(D)}/(x + ${k}) = 1`, 1.5],
          [`This gives x² + ${k}x − ${n(k * D)} = 0`, 1],
          [`(x − ${s})(x + ${s + k}) = 0, so x = ${s} or x = ${n(-(s + k))}`, 1],
          [`Speed cannot be negative, so the speed is ${s} km/h.`, 1],
        ],
      }
    },
  },
)

export const ap = define(
  {
    id: 'arithmetic-progressions',
    version: 1,
    title: 'Arithmetic progressions',
    chapters: ch('arithmetic-progressions'),
  },
  {
    easy(r) {
      const a = r.int(-10, 20),
        d = r.pick([-1, 1]) * r.int(2, 9),
        k = r.int(10, 30),
        t = a + (k - 1) * d
      return {
        q: `Find term number ${k} of the AP ${n(a)}, ${n(a + d)}, ${n(a + 2 * d)}, ...`,
        a: n(t),
        wrong: near(t, [a + k * d, a + (k - 2) * d, t - 2 * a - 1]),
        steps: [[`a = ${n(a)}, d = ${n(d)}. Term = ${n(a)} + (${k} − 1)(${n(d)}) = ${n(t)}.`, 1]],
      }
    },
    moderate(r) {
      const a = r.int(2, 20),
        d = r.int(3, 9),
        k = r.int(12, 40),
        t = a + (k - 1) * d
      return {
        q: `Which term of the AP ${a}, ${a + d}, ${a + 2 * d}, ... is ${t}?`,
        a: `Term number ${k}`,
        steps: [
          [`${t} = ${a} + (n − 1) × ${d}`, 1],
          [`n − 1 = ${(k - 1) * d} ÷ ${d} = ${k - 1}, so n = ${k}.`, 1],
        ],
      }
    },
    difficult(r) {
      const a = r.int(1, 15),
        d = r.int(2, 8),
        k = r.int(10, 30),
        s = (k * (2 * a + (k - 1) * d)) / 2
      return {
        q: `Find the sum of the first ${k} terms of the AP ${a}, ${a + d}, ${a + 2 * d}, ...`,
        a: n(s),
        steps: [
          [`a = ${a}, d = ${d}, n = ${k}`, 1],
          [`Sum = (${k}/2)[2 × ${a} + (${k} − 1) × ${d}]`, 1],
          [`Sum = (${k}/2) × ${2 * a + (k - 1) * d} = ${n(s)}`, 1],
        ],
      }
    },
    boss(r) {
      const a = r.int(1, 12),
        d = r.int(2, 7),
        p = r.int(3, 7),
        q = p + r.int(4, 9),
        k = r.int(15, 30)
      const P = a + (p - 1) * d,
        Q = a + (q - 1) * d,
        s = (k * (2 * a + (k - 1) * d)) / 2
      return {
        q: `In an AP, term number ${p} is ${P} and term number ${q} is ${Q}. Find the first term, the common difference and the sum of the first ${k} terms.`,
        a: `First term ${a}, common difference ${d}, sum ${n(s)}`,
        steps: [
          [`a + ${p - 1}d = ${P} and a + ${q - 1}d = ${Q}`, 1],
          [`Subtract: ${q - p}d = ${Q - P}, so d = ${d}`, 1],
          [`a = ${P} − ${p - 1} × ${d} = ${a}`, 1],
          [`Sum = (${k}/2)[2 × ${a} + ${k - 1} × ${d}]`, 1],
          [`Sum = ${n(s)}`, 1],
        ],
      }
    },
  },
)

export const linearPair = define(
  {
    id: 'linear-pair',
    version: 1,
    title: 'Pair of linear equations',
    chapters: ch('pair-of-linear-equations-in-two-variables'),
  },
  {
    easy(r) {
      const a = r.int(2, 7),
        b = r.int(2, 7),
        m = r.int(2, 5),
        c = r.int(3, 12),
        k = a * m
      return {
        q: `For what value of k do the equations ${linear(a, b)} = ${c} and kx + ${b * m}y = ${c * m + r.int(1, 6)} have no solution?`,
        a: n(k),
        wrong: near(k, [a + m, b * m, a]),
        steps: [
          [
            `For no solution, ${a}/k = ${b}/${b * m}, so k = ${k}. The constants are not in this ratio, so the lines are parallel.`,
            1,
          ],
        ],
      }
    },
    moderate(r) {
      const x = r.int(-6, 8),
        y = r.int(-6, 8)
      let a = 1,
        b = 1,
        c = 1,
        d = 1
      while (a * d === b * c || Math.abs(a) === 1) {
        a = r.int(2, 6)
        b = r.pick([-1, 1]) * r.int(1, 6)
        c = r.int(1, 6)
        d = r.pick([-1, 1]) * r.int(1, 6)
      }
      return {
        q: `Solve: ${linear(a, b)} = ${n(a * x + b * y)} and ${linear(c, d)} = ${n(c * x + d * y)}.`,
        a: `x = ${n(x)}, y = ${n(y)}`,
        steps: [
          [
            `Multiply the first equation by ${n(d)} and the second by ${n(b)}, then subtract: ${n(a * d - b * c)}x = ${n((a * d - b * c) * x)}, so x = ${n(x)}.`,
            1,
          ],
          [`Put x = ${n(x)} in the first equation: y = ${n(y)}.`, 1],
        ],
      }
    },
    difficult(r) {
      const x = r.int(8, 30),
        y = r.int(35, 90)
      let a = 1,
        b = 1,
        c = 1,
        d = 1
      while (a * d === b * c) {
        a = r.int(2, 7)
        b = r.int(2, 7)
        c = r.int(2, 7)
        d = r.int(2, 7)
      }
      return {
        q: `${a} pens and ${b} notebooks cost ₹${a * x + b * y}. ${c} pens and ${d} notebooks cost ₹${c * x + d * y}. Find the cost of one pen and of one notebook.`,
        a: `Pen ₹${x}, notebook ₹${y}`,
        steps: [
          [
            `Let a pen cost ₹x and a notebook ₹y. Then ${a}x + ${b}y = ${a * x + b * y} and ${c}x + ${d}y = ${c * x + d * y}.`,
            1,
          ],
          [`Eliminate y: ${n(a * d - b * c)}x = ${n((a * d - b * c) * x)}, so x = ${x}.`, 1],
          [`Substitute back: y = ${y}. A pen costs ₹${x} and a notebook costs ₹${y}.`, 1],
        ],
      }
    },
    boss(r) {
      const s = r.int(1, 4),
        still = s + r.int(3, 9),
        up = still - s,
        down = still + s
      let a = 1,
        b = 1,
        c = 1,
        d = 1
      while (a * d === b * c) {
        a = r.int(1, 5)
        b = r.int(1, 5)
        c = r.int(1, 5)
        d = r.int(1, 5)
      }
      return {
        q: `A boat goes ${up * a} km upstream and ${down * b} km downstream in ${a + b} hours. It goes ${up * c} km upstream and ${down * d} km downstream in ${c + d} hours. Find the speed of the boat in still water and the speed of the stream.`,
        a: `Boat ${still} km/h, stream ${s} km/h`,
        steps: [
          ['Let the boat be x km/h and the stream y km/h. Put u = 1/(x − y) and v = 1/(x + y).', 1],
          [`${up * a}u + ${down * b}v = ${a + b} and ${up * c}u + ${down * d}v = ${c + d}`, 1],
          [`Solving, u = 1/${up} and v = 1/${down}`, 1],
          [`So x − y = ${up} and x + y = ${down}`, 1],
          [`x = ${still}, y = ${s}. The boat goes at ${still} km/h and the stream at ${s} km/h.`, 1],
        ],
      }
    },
  },
)

const TRIPLES = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [6, 8, 10],
  [9, 12, 15],
  [7, 24, 25],
]
const pt = (x, y) => `(${n(x)}, ${n(y)})`
export const coordinates = define(
  { id: 'coordinate-geometry', version: 1, title: 'Distance and section formula', chapters: ch('coordinate-geometry') },
  {
    easy(r) {
      const t = r.pick(TRIPLES),
        [dx, dy] = r.shuffle([t[0], t[1]]),
        x = r.int(-6, 6),
        y = r.int(-6, 6),
        sx = r.pick([-1, 1]),
        sy = r.pick([-1, 1])
      return {
        q: `Find the distance between ${pt(x, y)} and ${pt(x + sx * dx, y + sy * dy)}.`,
        a: `${t[2]} units`,
        wrong: near(t[2], [t[0] + t[1], Math.abs(dx - dy)], (v) => `${n(v)} units`),
        steps: [[`Distance = √(${dx}² + ${dy}²) = √${t[2] ** 2} = ${t[2]} units.`, 1]],
      }
    },
    moderate(r) {
      const [m, k] = coprime(r, 1, 5),
        ux = r.pick([-1, 1]) * r.int(1, 3),
        uy = r.pick([-1, 1]) * r.int(1, 3),
        x = r.int(-6, 6),
        y = r.int(-6, 6),
        t = m + k
      return {
        q: `Find the point that divides the line joining A${pt(x, y)} and B${pt(x + ux * t, y + uy * t)} in the ratio ${m} : ${k} internally.`,
        a: pt(x + ux * m, y + uy * m),
        steps: [
          [`x = (${m} × ${n(x + ux * t)} + ${k} × ${n(x)}) / ${t} = ${n(x + ux * m)}`, 1],
          [
            `y = (${m} × ${n(y + uy * t)} + ${k} × ${n(y)}) / ${t} = ${n(y + uy * m)}. The point is ${pt(x + ux * m, y + uy * m)}.`,
            1,
          ],
        ],
      }
    },
    difficult(r) {
      const [a, b] = coprime(r, 1, 6),
        k = r.int(1, 2),
        x1 = -a * k,
        x2 = b * k,
        y1 = r.int(-8, 8)
      let y2 = y1
      while (y2 === y1) y2 = r.int(-8, 8)
      const y = frac(a * y2 + b * y1, a + b)
      return {
        q: `In what ratio does the y-axis divide the line segment joining ${pt(x1, y1)} and ${pt(x2, y2)}? Also find the point of division.`,
        a: `${a} : ${b}, at (0, ${y})`,
        steps: [
          [`Let the ratio be k : 1. On the y-axis x = 0, so (${n(x2)}k${signed(x1)}) / (k + 1) = 0.`, 1],
          [`k = ${frac(a, b)}, so the ratio is ${a} : ${b}.`, 1],
          [`y = (${a} × ${n(y2)} + ${b} × ${n(y1)}) / ${a + b} = ${y}. The point is (0, ${y}).`, 1],
        ],
      }
    },
    boss(r) {
      const t = r.pick(TRIPLES),
        sx = r.pick([-1, 1]),
        sy = r.pick([-1, 1]),
        dx = sx * t[0],
        dy = sy * t[1],
        x = r.int(-6, 6),
        y = r.int(-6, 6)
      const p = pt(x + dx, y + dy),
        q = pt(x + 2 * dx, y + 2 * dy)
      return {
        q: `Points P and Q trisect the line segment joining A${pt(x, y)} and B${pt(x + 3 * dx, y + 3 * dy)}, with P nearer to A. Find P, Q and the length PQ.`,
        a: `P${p}, Q${q}, PQ = ${t[2]} units`,
        steps: [
          ['P divides AB in the ratio 1 : 2 and Q divides it in the ratio 2 : 1.', 1],
          [`P = ((${n(x + 3 * dx)} + 2 × ${n(x)})/3, (${n(y + 3 * dy)} + 2 × ${n(y)})/3) = ${p}`, 1.5],
          [`Q = ((2 × ${n(x + 3 * dx)}${signed(x)})/3, (2 × ${n(y + 3 * dy)}${signed(y)})/3) = ${q}`, 1.5],
          [`PQ = √(${Math.abs(dx)}² + ${Math.abs(dy)}²) = ${t[2]} units`, 1],
        ],
      }
    },
  },
)

const PI = 22 / 7
export const solids = define(
  { id: 'surface-volume', version: 1, title: 'Surface areas and volumes', chapters: ch('surface-areas-and-volumes') },
  {
    easy(r) {
      const R = r.pick([3.5, 7, 14, 21]),
        h = r.int(4, 20),
        v = Math.round(PI * R * R * h * 10) / 10
      return {
        q: `Find the volume of a cylinder of radius ${R} cm and height ${h} cm. (Take π = 22/7)`,
        a: `${n(v)} cm³`,
        wrong: near(v, [v / 3, 2 * PI * R * h, v * 2], (x) => `${n(+x.toFixed(1))} cm³`),
        steps: [[`V = πr²h = 22/7 × ${R} × ${R} × ${h} = ${n(v)} cm³.`, 1]],
      }
    },
    moderate(r) {
      const [R, h, l] = r.pick([
          [7, 24, 25],
          [21, 28, 35],
          [21, 20, 29],
          [14, 48, 50],
          [35, 12, 37],
          [28, 21, 35],
          [35, 84, 91],
          [28, 45, 53],
          [42, 40, 58],
          [56, 33, 65],
        ]),
        A = Math.round(PI * R * l)
      return {
        q: `A cone has base radius ${R} cm and height ${h} cm. Find its curved surface area. (Take π = 22/7)`,
        a: `${A} cm²`,
        steps: [
          [`Slant height = √(${R}² + ${h}²) = ${l} cm`, 1],
          [`Curved surface area = πrl = 22/7 × ${R} × ${l} = ${A} cm²`, 1],
        ],
      }
    },
    difficult(r) {
      const R = r.pick([7, 14, 21])
      let h = r.int(8, 30)
      while ((h + 2 * R) % 3) h++
      const V = Math.round((PI * R * R * (h + 2 * R)) / 3)
      return {
        q: `A solid toy is a cone mounted on a hemisphere of the same radius, ${R} cm. The height of the cone is ${h} cm. Find the volume of the toy. (Take π = 22/7)`,
        a: `${V} cm³`,
        steps: [
          ['Volume = (1/3)πr²h + (2/3)πr³ = (1/3)πr²(h + 2r)', 1],
          [`= (1/3) × 22/7 × ${R} × ${R} × (${h} + ${2 * R})`, 1],
          [`= ${V} cm³`, 1],
        ],
      }
    },
    boss(r) {
      const rad = r.int(2, 5),
        k = r.int(2, 4),
        R = rad * k,
        top = 4 * k ** 3 * rad,
        hs = [4, 5, 6, 8, 10, 12].filter((h) => top % h === 0),
        h = r.pick(hs),
        c = top / h
      return {
        q: `A solid metal sphere of radius ${R} cm is melted and recast into small solid cones, each of radius ${rad} cm and height ${h} cm. How many cones are made?`,
        a: `${c} cones`,
        steps: [
          [`Volume of the sphere = (4/3)π × ${R}³`, 1],
          [`Volume of one cone = (1/3)π × ${rad}² × ${h}`, 1],
          ['The volume of metal does not change, so number of cones = volume of sphere ÷ volume of one cone.', 1],
          [`= (4 × ${R ** 3}) / (${rad * rad} × ${h})`, 1],
          [`= ${c} cones`, 1],
        ],
      }
    },
  },
)

const spread = (r, total, parts, min) => {
  const f = Array(parts).fill(min)
  for (let left = total - min * parts; left > 0; left--) f[r.int(0, parts - 1)]++
  return f
}
const classes = (start, w, k) => Array.from({ length: k }, (_, i) => `${start + i * w}–${start + (i + 1) * w}`)
const table = (c, f) => c.map((x, i) => `${x}: ${f[i]}`).join('; ')
export const statistics = define(
  { id: 'grouped-statistics', version: 1, title: 'Mean, median and mode', chapters: ch('statistics') },
  {
    easy(r) {
      const mean = r.int(15, 50),
        med = mean + r.pick([-1, 1]) * r.int(1, 5),
        mode = 3 * med - 2 * mean
      return {
        q: `The mean of a data set is ${mean} and its median is ${med}. Use the empirical relation to find the mode.`,
        a: n(mode),
        wrong: near(mode, [3 * mean - 2 * med, 2 * med - mean, mean + med]),
        steps: [[`Mode = 3 × median − 2 × mean = 3 × ${med} − 2 × ${mean} = ${mode}.`, 1]],
      }
    },
    moderate(r) {
      const w = r.pick([10, 20]),
        f = spread(r, r.pick([20, 25, 50]), 4, 2),
        c = classes(0, w, 4),
        N = f.reduce((a, b) => a + b, 0),
        S = f.reduce((a, x, i) => a + x * (i * w + w / 2), 0)
      return {
        q: `Find the mean of this data (class: frequency). ${table(c, f)}.`,
        a: n(S / N),
        steps: [
          [`Class marks: ${f.map((_, i) => i * w + w / 2).join(', ')}. Σf = ${N} and Σfx = ${S}.`, 1],
          [`Mean = ${S} ÷ ${N} = ${n(S / N)}`, 1],
        ],
      }
    },
    difficult(r) {
      const f3 = r.pick([5, 8, 10, 20]),
        t = r.int(Math.ceil(f3 / 2), f3 - 1),
        a = r.int(4, 9),
        b = r.int(6, 12),
        cf = a + b,
        N = 2 * (cf + t),
        rest = N - cf - f3,
        d = r.int(1, rest - 1),
        w = r.pick([10, 20]),
        m = 2 * w + (t / f3) * w
      return {
        q: `Find the median of this data (class: frequency). ${table(classes(0, w, 5), [a, b, f3, d, rest - d])}.`,
        a: n(m),
        steps: [
          [
            `n = ${N}, so n/2 = ${N / 2}. The cumulative frequency before ${2 * w}–${3 * w} is ${cf}, so the median class is ${2 * w}–${3 * w}.`,
            1,
          ],
          [`Median = ${2 * w} + ((${N / 2} − ${cf}) / ${f3}) × ${w}`, 1],
          [`Median = ${n(m)}`, 1],
        ],
      }
    },
    boss(r) {
      const N = r.pick([20, 25, 50]),
        f = spread(r, N, 5, 2),
        w = 10,
        at = r.int(0, 4),
        x = f.map((_, i) => i * w + 5),
        S = f.reduce((s, v, i) => s + v * x[i], 0)
      const mean = S / N
      if (Math.abs(mean - x[at]) < 1e-9) {
        f[4 - at === at ? 0 : 4 - at] += 1
        f[at === 1 ? 3 : 1] -= 1
      }
      const S2 = f.reduce((s, v, i) => s + v * x[i], 0),
        M = S2 / N,
        p = f[at],
        Nk = N - p,
        Sk = S2 - p * x[at]
      return {
        q: `The mean of this data is ${n(M)}. Find the missing frequency p (class: frequency). ${table(
          classes(0, w, 5),
          f.map((v, i) => (i === at ? 'p' : v)),
        )}.`,
        a: `p = ${p}`,
        steps: [
          [`Class marks: ${x.join(', ')}`, 1],
          [`Σf = ${Nk} + p`, 1],
          [`Σfx = ${Sk} + ${x[at]}p`, 1],
          [`${n(M)} = (${Sk} + ${x[at]}p) / (${Nk} + p)`, 1],
          [`Solving, p = ${p}`, 1],
        ],
      }
    },
  },
)

const BAGS = []
for (let T = 8; T <= 40; T++)
  for (let a = 2; a <= 20; a++) {
    const x = (a * T) / (T + 2 * a)
    if (Number.isInteger(x) && 2 * x < T) BAGS.push([T, a, x])
  }
export const probability10 = define(
  { id: 'probability-basics', version: 1, title: 'Probability', chapters: ch('probability') },
  {
    easy(r) {
      const a = r.int(2, 9)
      let b = a
      while (b === a) b = r.int(2, 9)
      const f = frac(a, a + b)
      return {
        q: `A bag has ${a} red balls and ${b} blue balls. One ball is drawn at random. Find the probability that it is red.`,
        a: f,
        wrong: [
          frac(b, a + b),
          frac(1, a + b),
          frac(a + 1, a + b),
          frac(Math.min(a, b), Math.max(a, b)),
          frac(a, a + b + 1),
        ],
        steps: [[`${a} favourable outcomes out of ${a + b}, so P(red) = ${f}.`, 1]],
      }
    },
    moderate(r) {
      const s = r.int(3, 11),
        w = 6 - Math.abs(7 - s)
      return {
        q: `Two fair dice are thrown together. Find the probability that the sum of the numbers is ${s}.`,
        a: frac(w, 36),
        steps: [
          [`There are 36 outcomes. ${w} of them have a sum of ${s}.`, 1],
          [`P = ${w}/36 = ${frac(w, 36)}`, 1],
        ],
      }
    },
    difficult(r) {
      const N = r.pick([30, 40, 50, 60, 80, 90]),
        k = r.int(4, 9),
        sq = Math.floor(Math.sqrt(N)),
        mult = Math.floor(N / k),
        two = N - 9
      return {
        q: `Cards numbered 1 to ${N} are mixed and one is drawn at random. Find the probability that the number is (i) a perfect square, (ii) a multiple of ${k}, (iii) a two-digit number.`,
        a: `(i) ${frac(sq, N)}, (ii) ${frac(mult, N)}, (iii) ${frac(two, N)}`,
        steps: [
          [`There are ${sq} perfect squares, so P = ${frac(sq, N)}`, 1],
          [`There are ${mult} multiples of ${k}, so P = ${frac(mult, N)}`, 1],
          [`There are ${N} − 9 = ${two} two-digit numbers, so P = ${frac(two, N)}`, 1],
        ],
      }
    },
    boss(r) {
      const [T, a, x] = r.pick(BAGS)
      return {
        q: `A box has ${T} balls, of which x are black. When ${a} more black balls are put in, the probability of drawing a black ball becomes double what it was. Find x.`,
        a: `x = ${x}`,
        steps: [
          [`At first, P(black) = x/${T}`, 1],
          [`Later, P(black) = (x + ${a})/${T + a}`, 1],
          [`(x + ${a})/${T + a} = 2x/${T}`, 1],
          [`${T}x + ${T * a} = ${2 * (T + a)}x, so ${T + 2 * a}x = ${T * a}`, 1],
          [`x = ${x}`, 1],
        ],
      }
    },
  },
)

export const heights = define(
  { id: 'heights-distances', version: 1, title: 'Heights and distances', chapters: ch('heights-and-distances') },
  {
    easy(r) {
      const h = r.int(2, 30),
        [ang, sh] = r.pick([
          ['30°', `${h}√3`],
          ['45°', `${h}`],
          ['60°', null],
        ])
      const pole = sh === null ? `${h}√3` : `${h}`,
        shadow = sh ?? `${h}`
      return {
        q: `A vertical pole ${pole} m high casts a shadow ${shadow} m long. Find the angle of elevation of the sun.`,
        a: ang,
        wrong: ['30°', '45°', '60°', '90°'],
        steps: [
          [`tan θ = height ÷ shadow = ${ang === '30°' ? '1/√3' : ang === '45°' ? '1' : '√3'}, so θ = ${ang}.`, 1],
        ],
      }
    },
    moderate(r) {
      const k = r.int(3, 25),
        wall = r.pick([30, 60])
      const a = wall === 60 ? `${k}√3 m` : `${k} m`
      return {
        q: `A ladder ${2 * k} m long leans against a vertical wall and makes an angle of ${wall}° with the ground. How high up the wall does it reach?`,
        a,
        steps: [
          [`sin ${wall}° = height ÷ ${2 * k}`, 1],
          [`Height = ${2 * k} × ${wall === 60 ? '√3/2' : '1/2'} = ${a}`, 1],
        ],
      }
    },
    difficult(r) {
      const d = r.int(5, 60)
      return {
        q: `From a point on level ground ${d} m from the foot of a building, the angles of elevation of the bottom and the top of a flagstaff fixed on the building are 45° and 60°. Find the height of the flagstaff.`,
        a: `${d}(√3 − 1) m`,
        steps: [
          [`tan 45° = building ÷ ${d}, so the building is ${d} m high.`, 1],
          [`tan 60° = (building + flagstaff) ÷ ${d}, so the total height is ${d}√3 m.`, 1],
          [`Flagstaff = ${d}√3 − ${d} = ${d}(√3 − 1) m`, 1],
        ],
      }
    },
    boss(r) {
      const k = r.int(5, 60)
      return {
        q: `The angle of elevation of the top of a tower from a point on the ground is 30°. On walking ${2 * k} m towards the tower, the angle becomes 60°. Find the height of the tower and its distance from the second point.`,
        a: `Height ${k}√3 m, distance ${k} m`,
        steps: [
          ['Let the height be h and the distance from the second point be x.', 1],
          ['tan 60° = h/x, so h = x√3', 1],
          [`tan 30° = h/(x + ${2 * k}), so h = (x + ${2 * k})/√3`, 1],
          [`3x = x + ${2 * k}, so x = ${k}`, 1],
          [`h = ${k}√3 m`, 1],
        ],
      }
    },
  },
)

/** 6/10 = 3/5, but 3/5 only once. */
const eq = (a, b) => (`${a}/${b}` === frac(a, b) ? frac(a, b) : `${a}/${b} = ${frac(a, b)}`)
export const trigRatios = define(
  {
    id: 'trigonometric-ratios',
    version: 1,
    title: 'Trigonometric ratios',
    chapters: ch('introduction-to-trigonometry'),
  },
  {
    easy(r) {
      const t = r.pick(TRIPLES),
        [p, q] = r.shuffle([t[0], t[1]]),
        h = t[2]
      return {
        q: `Triangle ABC is right-angled at B. AB = ${q} cm, BC = ${p} cm and AC = ${h} cm. Find sin A.`,
        a: frac(p, h),
        wrong: [frac(q, h), frac(p, q), frac(h, p)],
        steps: [[`sin A = side opposite to A / hypotenuse = BC/AC = ${eq(p, h)}.`, 1]],
      }
    },
    moderate(r) {
      const t = r.pick(TRIPLES),
        [p, q] = r.shuffle([t[0], t[1]]),
        h = t[2]
      return {
        q: `If tan A = ${frac(p, q)} and A is an acute angle, find sin A and cos A.`,
        a: `sin A = ${frac(p, h)}, cos A = ${frac(q, h)}`,
        steps: [
          [
            `Take the opposite side as ${p}k and the adjacent side as ${q}k. The hypotenuse is √(${p}² + ${q}²) k = ${h}k.`,
            1,
          ],
          [`sin A = ${eq(p, h)} and cos A = ${eq(q, h)}`, 1],
        ],
      }
    },
    difficult(r) {
      const S = { 30: [1, 4], 45: [1, 2], 60: [3, 4] },
        C = { 30: [3, 4], 45: [1, 2], 60: [1, 4] },
        T = { 30: [1, 3], 45: [1, 1], 60: [3, 1] },
        [i, j, k] = r.shuffle([30, 45, 60]),
        [a, b, c] = [r.int(2, 8), r.int(2, 8), r.int(1, 6)],
        [s, u, v] = [S[i], C[j], T[k]],
        top = 12 * ((a * s[0]) / s[1] + (b * u[0]) / u[1] - (c * v[0]) / v[1]),
        ans = frac(Math.round(top), 12)
      return {
        q: `Without a calculator, find the value of ${a} sin² ${i}° + ${b} cos² ${j}° − ${c === 1 ? '' : `${c} `}tan² ${k}°.`,
        a: ans,
        steps: [
          [`sin² ${i}° = ${frac(...s)}, cos² ${j}° = ${frac(...u)}, tan² ${k}° = ${frac(...v)}`, 1],
          [`Value = ${a} × ${frac(...s)} + ${b} × ${frac(...u)} − ${c} × ${frac(...v)}`, 1],
          [`Value = ${ans}`, 1],
        ],
      }
    },
    boss(r) {
      const t = r.pick(TRIPLES),
        [p, q] = r.shuffle([t[0], t[1]]),
        h = t[2]
      let m = 0,
        k = 0
      while (!m || m * p === k * q) {
        m = r.int(2, 9)
        k = r.int(2, 9)
      }
      const g = gcd(p, q),
        [x, y] = [p / g, q / g]
      return {
        q: `If tan A = ${frac(p, q)}, where A is an acute angle, find sin A, cos A and the value of (${m} sin A + ${k} cos A) / (${m} sin A − ${k} cos A).`,
        a: `sin A = ${frac(p, h)}, cos A = ${frac(q, h)}, value = ${frac(m * x + k * y, m * x - k * y)}`,
        steps: [
          [`Opposite side ${p}k, adjacent side ${q}k, so the hypotenuse is ${h}k`, 1],
          [`sin A = ${frac(p, h)} and cos A = ${frac(q, h)}`, 1],
          [`Divide the top and the bottom by cos A: (${m} tan A + ${k}) / (${m} tan A − ${k})`, 1],
          [`= (${m} × ${frac(p, q)} + ${k}) / (${m} × ${frac(p, q)} − ${k})`, 1],
          [`= ${frac(m * x + k * y, m * x - k * y)}`, 1],
        ],
      }
    },
  },
)

/** Radii are multiples of 7, so that π = 22/7 divides out. */
const sector = (r, angles) => {
  for (;;) {
    const R = 7 * r.int(1, 6),
      deg = r.pick(angles)
    if ((44 * R * R * deg * 10) % (7 * 360) === 0 && (44 * R * deg * 10) % (7 * 360) === 0) return [R, deg]
  }
}
export const circleAreas = define(
  { id: 'sectors-segments', version: 1, title: 'Sectors and segments', chapters: ch('areas-related-to-circles') },
  {
    easy(r) {
      const [R, deg] = sector(r, [30, 36, 45, 60, 72, 90, 120, 180]),
        L = (44 * R * deg) / (7 * 360),
        u = (x) => `${n(x)} cm`
      return {
        q: `Find the length of the arc that subtends an angle of ${deg}° at the centre of a circle of radius ${R} cm. (Take π = 22/7.)`,
        a: u(L),
        wrong: near(L, [L / 2, (L * R) / 2, L * 2], u),
        steps: [[`Length = (${deg}/360) × 2 × (22/7) × ${R} = ${n(L)} cm.`, 1]],
      }
    },
    moderate(r) {
      const [R, deg] = sector(r, [30, 36, 45, 60, 72, 90, 120]),
        A = (22 * R * R * deg) / (7 * 360)
      return {
        q: `Find the area of a sector of a circle of radius ${R} cm if its angle is ${deg}°. (Take π = 22/7.)`,
        a: `${n(A)} cm²`,
        steps: [
          [`Area = (${deg}/360) × (22/7) × ${R}²`, 1],
          [`Area = ${n(A)} cm²`, 1],
        ],
      }
    },
    difficult(r) {
      const [R, deg] = sector(r, [30, 60, 90, 120, 150, 180, 210]),
        A = (22 * R * R * deg) / (7 * 360)
      return {
        q: `The minute hand of a clock is ${R} cm long. Find the area it sweeps in ${deg / 6} minutes. (Take π = 22/7.)`,
        a: `${n(A)} cm²`,
        steps: [
          [`The minute hand turns 360° in 60 minutes, so it turns ${deg}° in ${deg / 6} minutes`, 1],
          [`Area = (${deg}/360) × (22/7) × ${R}²`, 1],
          [`Area = ${n(A)} cm²`, 1],
        ],
      }
    },
    boss(r) {
      const R = 7 * r.int(1, 8),
        all = (22 * R * R) / 7,
        s = all / 4,
        t = (R * R) / 2
      return {
        q: `A chord of a circle of radius ${R} cm subtends a right angle at the centre. Find the areas of the minor sector, the minor segment and the major segment. (Take π = 22/7.)`,
        a: `Minor sector ${n(s)} cm², minor segment ${n(s - t)} cm², major segment ${n(all - s + t)} cm²`,
        steps: [
          [`Minor sector = (90/360) × (22/7) × ${R}² = ${n(s)} cm²`, 1],
          [`Triangle formed by the two radii and the chord = ½ × ${R} × ${R} = ${n(t)} cm²`, 1],
          [`Minor segment = ${n(s)} − ${n(t)} = ${n(s - t)} cm²`, 1],
          [`Whole circle = (22/7) × ${R}² = ${n(all)} cm²`, 1],
          [`Major segment = ${n(all)} − ${n(s - t)} = ${n(all - s + t)} cm²`, 1],
        ],
      }
    },
  },
)
