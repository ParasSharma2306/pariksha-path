import { define, n, near, power10, sci } from './kit'

// Atomic masses are printed in each question, rounded as in school papers.
const MASS = { H: 1, C: 12, N: 14, O: 16, Na: 23, Mg: 24, S: 32, Ca: 40 }
const FORMULAS = {
  'CO₂': { C: 1, O: 2 },
  'NH₃': { N: 1, H: 3 },
  'H₂O': { H: 2, O: 1 },
  'CH₄': { C: 1, H: 4 },
  'CaCO₃': { Ca: 1, C: 1, O: 3 },
  'H₂SO₄': { H: 2, S: 1, O: 4 },
  NaOH: { Na: 1, O: 1, H: 1 },
  'HNO₃': { H: 1, N: 1, O: 3 },
  'MgSO₄': { Mg: 1, S: 1, O: 4 },
  'C₂H₆': { C: 2, H: 6 },
  'Na₂CO₃': { Na: 2, C: 1, O: 3 },
}
const molar = (f) => Object.entries(FORMULAS[f]).reduce((a, [e, k]) => a + MASS[e] * k, 0)
const given = (f) =>
  `(Atomic masses: ${Object.keys(FORMULAS[f])
    .map((e) => `${e} = ${MASS[e]} u`)
    .join(', ')}.)`
const adding = (f) =>
  Object.entries(FORMULAS[f])
    .map(([e, k]) => (k > 1 ? `${k} × ${MASS[e]}` : MASS[e]))
    .join(' + ')

export const mole = define(
  {
    id: 'mole-concept',
    version: 1,
    title: 'Mole concept and stoichiometry',
    chapters: ['11-043.some-basic-concepts-of-chemistry'],
  },
  {
    easy(r) {
      const f = r.pick(Object.keys(FORMULAS)),
        M = molar(f),
        k = r.pick([0.25, 0.5, 1.5, 2, 2.5, 3, 4, 5]),
        u = (x) => `${n(x)} mol`
      return {
        q: `How many moles are there in ${n(M * k)} g of ${f}? ${given(f)}`,
        a: u(k),
        wrong: near(k, [k * 2, k + 1, k / 2], u),
        steps: [[`Molar mass = ${adding(f)} = ${M} g/mol. Moles = ${n(M * k)} ÷ ${M} = ${n(k)} mol.`, 1]],
      }
    },
    moderate(r) {
      const f = r.pick(Object.keys(FORMULAS)),
        M = molar(f),
        k = r.pick([0.1, 0.2, 0.25, 0.5, 1.5, 2, 3])
      return {
        q: `Find the number of molecules or formula units in ${n(M * k)} g of ${f}. ${given(f)} Take the Avogadro constant as 6.022 × ${power10(23)} per mole.`,
        a: sci(6.022e23 * k),
        steps: [
          [`Moles = ${n(M * k)} ÷ ${M} = ${n(k)} mol`, 1],
          [`Number = ${n(k)} × 6.022 × ${power10(23)} = ${sci(6.022e23 * k)}`, 1],
        ],
      }
    },
    difficult(r) {
      const f = r.pick(Object.keys(FORMULAS)),
        M = molar(f),
        p = Object.entries(FORMULAS[f]).map(([e, k]) => [e, MASS[e] * k, ((MASS[e] * k * 100) / M).toFixed(2)])
      return {
        q: `Find the percentage by mass of each element in ${f}, to two decimal places. ${given(f)}`,
        a: p.map(([e, , v]) => `${e} ${v}%`).join(', '),
        steps: [
          [`Molar mass = ${adding(f)} = ${M} g/mol`, 1],
          [`Percentage = mass of the element in one mole ÷ ${M} × 100`, 1],
          [p.map(([e, m, v]) => `${e}: ${m}/${M} × 100 = ${v}%`).join('; '), 1],
        ],
      }
    },
    boss(r) {
      // Whole moles, so that the mass left over is exact.
      const x = r.int(1, 6)
      let h = 3 * x
      while (h === 3 * x) h = r.int(2, 18)
      const run = Math.min(x, h / 3),
        first = x < h / 3,
        nh3 = 2 * run,
        left = first ? (h - 3 * x) * 2 : (x - h / 3) * 28
      return {
        q: `Nitrogen reacts with hydrogen as N₂ + 3H₂ → 2NH₃. If ${28 * x} g of nitrogen is mixed with ${2 * h} g of hydrogen and the reaction goes to completion, find the limiting reagent, the mass of ammonia formed and the mass of the other reactant left over. (Atomic masses: H = 1 u, N = 14 u. Give masses to two decimal places.)`,
        a: `${first ? 'Nitrogen' : 'Hydrogen'} is limiting, ${(nh3 * 17).toFixed(2)} g of ammonia, ${left.toFixed(2)} g of ${first ? 'hydrogen' : 'nitrogen'} left`,
        steps: [
          [`Moles: N₂ = ${28 * x} ÷ 28 = ${x}, H₂ = ${2 * h} ÷ 2 = ${h}`, 1],
          [
            `${x} mol of N₂ needs ${3 * x} mol of H₂. There ${h === 1 ? 'is' : 'are'} ${h} mol, so ${first ? 'nitrogen' : 'hydrogen'} is limiting`,
            1,
          ],
          [`Ammonia = ${first ? `2 × ${x}` : `(2/3) × ${h}`} = ${nh3.toFixed(2)} mol`, 1],
          [`Mass of ammonia = ${(nh3 * 17).toFixed(2)} g (molar mass 17 g/mol)`, 1],
          [
            first
              ? `Hydrogen left = (${h} − ${3 * x}) × 2 = ${left.toFixed(2)} g`
              : `Nitrogen left = (${x} − ${h}/3) × 28 = ${left.toFixed(2)} g`,
            1,
          ],
        ],
      }
    },
  },
)

export const solutions = define(
  { id: 'solutions', version: 1, title: 'Solutions', chapters: ['12-043.solutions'] },
  {
    easy(r) {
      const c = r.pick([0.1, 0.2, 0.25, 0.4, 0.5, 1, 2]),
        V = r.pick([100, 200, 250, 500, 2000]),
        m = (c * 40 * V) / 1000,
        u = (x) => `${n(x)} M`
      return {
        q: `${n(m)} g of NaOH (molar mass 40 g/mol) is dissolved in water to make ${V} mL of solution. Find the molarity.`,
        a: u(c),
        wrong: near(c, [c * 2, c / 2, m / V, c * 10], u),
        steps: [[`Moles = ${n(m)} ÷ 40 = ${n(m / 40)}. Molarity = ${n(m / 40)} ÷ ${V / 1000} L = ${n(c)} M.`, 1]],
      }
    },
    moderate(r) {
      const [name, M] = r.pick([
          ['urea', 60],
          ['glucose', 180],
        ]),
        b = r.pick([0.1, 0.2, 0.25, 0.5, 1, 1.5]),
        W = r.pick([100, 200, 250, 400, 500]),
        w = (b * M * W) / 1000
      return {
        q: `${n(w)} g of ${name} (molar mass ${M} g/mol) is dissolved in ${W} g of water. Find the molality of the solution.`,
        a: `${n(b)} mol/kg`,
        steps: [
          [`Moles of ${name} = ${n(w)} ÷ ${M} = ${n(w / M)}`, 1],
          [`Molality = ${n(w / M)} ÷ ${W / 1000} kg = ${n(b)} mol/kg`, 1],
        ],
      }
    },
    difficult(r) {
      const M = r.pick([60, 92, 120, 180, 342]),
        W = r.pick([100, 200, 250, 500]),
        b = r.pick([0.1, 0.2, 0.25, 0.4, 0.5]),
        w = (b * M * W) / 1000,
        dT = 1.86 * b
      return {
        q: `${n(w)} g of a non-electrolyte is dissolved in ${W} g of water. The freezing point of the solution is ${n(dT)} K lower than that of water. Find the molar mass of the solute. (Kf for water = 1.86 K kg/mol.)`,
        a: `${M} g/mol`,
        steps: [
          [`Molality = ΔTf ÷ Kf = ${n(dT)} ÷ 1.86 = ${n(b)} mol/kg`, 1],
          [`Moles in ${W} g of water = ${n(b)} × ${W / 1000} = ${n((b * W) / 1000)}`, 1],
          [`Molar mass = ${n(w)} ÷ ${n((b * W) / 1000)} = ${M} g/mol`, 1],
        ],
      }
    },
    boss(r) {
      const p = r.int(12, 40) * 10
      let q = p
      while (q === p) q = r.int(12, 40) * 10
      const [a, b] = r.pick([
          [1, 1],
          [1, 3],
          [3, 1],
          [2, 3],
          [3, 2],
          [1, 4],
          [4, 1],
        ]),
        x = a / (a + b),
        T = x * p + (1 - x) * q
      return {
        q: `Liquids A and B form an ideal solution. At a certain temperature the vapour pressure of pure A is ${p} mm Hg and that of pure B is ${q} mm Hg. A solution has ${a} mol of A and ${b} mol of B. Find the total vapour pressure and the mole fraction of A in the vapour, to three decimal places.`,
        a: `${n(T)} mm Hg, ${((x * p) / T).toFixed(3)}`,
        steps: [
          [`Mole fractions in the liquid: A = ${a}/${a + b} = ${n(x)}, B = ${n(1 - x)}`, 1],
          [`Raoult’s law: partial pressure of A = ${n(x)} × ${p} = ${n(x * p)} mm Hg`, 1],
          [`Partial pressure of B = ${n(1 - x)} × ${q} = ${n((1 - x) * q)} mm Hg`, 1],
          [`Total = ${n(T)} mm Hg`, 1],
          [`Mole fraction of A in the vapour = ${n(x * p)} ÷ ${n(T)} = ${((x * p) / T).toFixed(3)}`, 1],
        ],
      }
    },
  },
)

const UNIT = { 1: 'min⁻¹', 2: 'L mol⁻¹ min⁻¹', 3: 'L² mol⁻² min⁻¹' }
const ORDER = ['zero order', 'first order', 'second order']
export const kinetics = define(
  { id: 'chemical-kinetics', version: 1, title: 'Chemical kinetics', chapters: ['12-043.chemical-kinetics'] },
  {
    easy(r) {
      const k = r.pick([0.001, 0.002, 0.003, 0.01, 0.02, 0.03, 0.05, 0.1]),
        T = 0.693 / k,
        u = (x) => `${n(x)} min⁻¹`
      return {
        q: `The half-life of a first order reaction is ${n(T)} minutes. Find its rate constant.`,
        a: u(k),
        wrong: near(k, [k / 10, k * 10, k * 2, k * 3], u),
        steps: [[`k = 0.693 ÷ half-life = 0.693 ÷ ${n(T)} = ${n(k)} min⁻¹.`, 1]],
      }
    },
    moderate(r) {
      const T = r.pick([5, 10, 12, 15, 20, 30, 45]),
        h = r.int(2, 5),
        m = r.int(1, 10) * 16
      return {
        q: `A substance decomposes by a first order reaction with a half-life of ${T} minutes. How much of ${m} g is left after ${T * h} minutes?`,
        a: `${n(m / 2 ** h)} g`,
        steps: [
          [`${T * h} ÷ ${T} = ${h} half-lives`, 1],
          [`The amount halves ${h} times: ${m} ÷ ${2 ** h} = ${n(m / 2 ** h)} g`, 1],
        ],
      }
    },
    difficult(r) {
      const k = r.pick([0.01, 0.02, 0.025, 0.04, 0.05, 0.1]),
        [pc, two] = r.pick([
          [50, 1],
          [75, 2],
          [87.5, 3],
          [93.75, 4],
        ]),
        t = ((2.303 / k) * two * 0.301).toFixed(1)
      return {
        q: `The rate constant of a first order reaction is ${k} per minute. Find the time in which ${pc}% of the reactant is used up, to one decimal place. (log 2 = 0.3010)`,
        a: `${t} minutes`,
        steps: [
          [`t = (2.303/k) log([R]₀/[R])`, 1],
          [
            `${n(100 - pc)}% is left, so [R]₀/[R] = ${2 ** two} and log ${2 ** two} = ${two === 1 ? '' : `${two} × `}0.3010`,
            1,
          ],
          [`t = (2.303 ÷ ${k}) × ${n(two * 0.301)} = ${t} minutes`, 1],
        ],
      }
    },
    boss(r) {
      let x = 0,
        y = 0
      while (x + y < 1 || x + y > 3) {
        x = r.int(0, 2)
        y = r.int(0, 2)
      }
      const k = r.int(2, 9),
        a = r.pick([0.1, 0.2, 0.3]),
        b = r.pick([0.1, 0.2, 0.3]),
        rate = (p, q) => +(k * p ** x * q ** y).toPrecision(8),
        [r1, r2, r3] = [rate(a, b), rate(2 * a, b), rate(a, 2 * b)],
        show = (v) => String(+v.toFixed(6))
      return {
        q: `For the reaction A + B → products, the first rate was measured with [A] = ${a} M and [B] = ${b} M, and was ${show(r1)} M per minute. With [A] = ${n(2 * a)} M and [B] = ${b} M it was ${show(r2)} M per minute. With [A] = ${a} M and [B] = ${n(2 * b)} M it was ${show(r3)} M per minute. Find the order in A, the order in B, and the rate constant with its unit.`,
        a: `${ORDER[x]} in A, ${ORDER[y]} in B, k = ${k} ${UNIT[x + y]}`,
        steps: [
          ['Let rate = k × [A] to the power x × [B] to the power y', 1],
          [`Doubling [A] makes the rate ${2 ** x} times as large, so x = ${x}`, 1],
          [`Doubling [B] makes the rate ${2 ** y} times as large, so y = ${y}`, 1],
          [
            `k = ${show(r1)} ÷ (${a}${x === 1 ? '' : ` to the power ${x}`} × ${b}${y === 1 ? '' : ` to the power ${y}`}) = ${k}`,
            1,
          ],
          [`The order is ${x + y} in all, so k = ${k} ${UNIT[x + y]}`, 1],
        ],
      }
    },
  },
)
