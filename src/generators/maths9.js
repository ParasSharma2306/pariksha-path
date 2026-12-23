import { define, n, near } from './kit'

export const identities = define(
  {
    id: 'algebraic-identities',
    version: 1,
    title: 'Using algebraic identities',
    chapters: ['9-041.exploring-algebraic-identities'],
  },
  {
    easy(r) {
      const b = r.pick([50, 100, 200, 300]),
        d = r.pick([-1, 1]) * r.int(1, 9),
        x = b + d,
        s = d < 0 ? '−' : '+',
        e = Math.abs(d)
      return {
        q: `Use an identity to find ${x}².`,
        a: n(x * x),
        wrong: near(x * x, [b * b + d * d, b * b + b * d + d * d, b * b + 2 * b * d - d * d]),
        steps: [[`(${b} ${s} ${e})² = ${b}² ${s} 2 × ${b} × ${e} + ${e}² = ${n(x * x)}.`, 1]],
      }
    },
    moderate(r) {
      const b = r.pick([50, 100, 200]),
        c = r.int(2, 9),
        d = r.int(1, 8),
        [x, y] = [b + c, b - d]
      return {
        q: `Use an identity to find ${x} × ${y}.`,
        a: n(x * y),
        steps: [
          [`${x} × ${y} = (${b} + ${c})(${b} − ${d}) = ${b}² + (${c} − ${d}) × ${b} − ${c} × ${d}`, 1],
          [`= ${b * b}${c - d < 0 ? ' − ' : ' + '}${Math.abs(c - d) * b} − ${c * d} = ${n(x * y)}`, 1],
        ],
      }
    },
    difficult(r) {
      const [a, b, c] = [r.int(1, 12), r.int(1, 12), r.int(1, 12)],
        s = a + b + c,
        q = a * a + b * b + c * c
      return {
        q: `If a + b + c = ${s} and a² + b² + c² = ${q}, find ab + bc + ca.`,
        a: n((s * s - q) / 2),
        steps: [
          ['(a + b + c)² = a² + b² + c² + 2(ab + bc + ca)', 1],
          [`${s}² = ${q} + 2(ab + bc + ca), so 2(ab + bc + ca) = ${s * s} − ${q} = ${s * s - q}`, 1],
          [`ab + bc + ca = ${(s * s - q) / 2}`, 1],
        ],
      }
    },
    boss(r) {
      const b = r.int(3, 20),
        l = b + r.int(1, 12),
        P = 2 * (l + b),
        A = l * b
      return {
        q: `A rectangle has a perimeter of ${P} cm and an area of ${A} cm². Without finding the sides first, use identities to find the square of its diagonal. Then find the difference between its length and breadth, and both sides.`,
        a: `Square of the diagonal ${n(l * l + b * b)} cm², difference ${l - b} cm, length ${l} cm, breadth ${b} cm`,
        steps: [
          [`Let the sides be x and y. x + y = ${P / 2} and xy = ${A}`, 1],
          [`Square of the diagonal = x² + y² = (x + y)² − 2xy = ${(l + b) ** 2} − ${2 * A} = ${l * l + b * b} cm²`, 1],
          [`(x − y)² = (x + y)² − 4xy = ${(l + b) ** 2} − ${4 * A} = ${(l - b) ** 2}`, 1],
          [`So the difference is ${l - b} cm`, 1],
          [`Adding x + y = ${l + b} and x − y = ${l - b} gives x = ${l}, so the sides are ${l} cm and ${b} cm`, 1],
        ],
      }
    },
  },
)
