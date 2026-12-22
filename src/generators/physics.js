import { define, frac, n, near, root, sci } from './kit'

/* ---------- Class 10 Science ---------- */
const PAIRS = [
  [6, 3, 2],
  [12, 4, 3],
  [10, 15, 6],
  [20, 30, 12],
  [12, 6, 4],
  [20, 5, 4],
  [30, 15, 10],
  [60, 30, 20],
  [24, 8, 6],
  [40, 10, 8],
  [36, 18, 12],
  [45, 30, 18],
]
export const electricity10 = define(
  { id: 'electricity-basics', version: 1, title: 'Electricity', chapters: ['10-086.electricity'] },
  {
    easy(r) {
      const I = r.pick([0.5, 2, 3, 4, 5]),
        R = r.int(3, 30) * 2,
        V = I * R,
        u = (x) => `${n(x)} Ω`
      return {
        q: `A current of ${I} A flows through a resistor when the potential difference across it is ${n(V)} V. Find its resistance.`,
        a: u(R),
        wrong: near(R, [V * I, V + I, V - I], u),
        steps: [[`R = V/I = ${n(V)}/${I} = ${R} Ω.`, 1]],
      }
    },
    moderate(r) {
      const [a, b, p] = r.pick(PAIRS),
        s = r.int(1, 12)
      return {
        q: `Resistors of ${a} Ω and ${b} Ω are joined in parallel, and a ${s} Ω resistor is joined in series with them. Find the total resistance.`,
        a: `${p + s} Ω`,
        steps: [
          [`1/R = 1/${a} + 1/${b}, so R = ${p} Ω for the parallel pair`, 1],
          [`Total = ${p} + ${s} = ${p + s} Ω`, 1],
        ],
      }
    },
    difficult(r) {
      const [a, b, p] = r.pick(PAIRS),
        s = r.int(1, 12),
        I = r.pick([0.5, 1, 2, 3]),
        V = I * (p + s)
      return {
        q: `A ${s} Ω resistor is in series with a parallel combination of ${a} Ω and ${b} Ω. The circuit is connected to a ${n(V)} V battery. Find the total current and the potential difference across the parallel combination.`,
        a: `${n(I)} A, ${n(I * p)} V`,
        steps: [
          [`The parallel pair is ${p} Ω, so the total resistance is ${p + s} Ω`, 1],
          [`I = V/R = ${n(V)}/${p + s} = ${n(I)} A`, 1],
          [`Potential difference = ${n(I)} × ${p} = ${n(I * p)} V`, 1],
        ],
      }
    },
    boss(r) {
      const P = r.pick([1000, 1500, 2000]),
        h = r.pick([1, 2]),
        k = r.int(3, 8),
        p = r.pick([40, 50, 60]),
        t = r.pick([4, 5, 6, 8]),
        rate = r.int(4, 9),
        a = (P * h * 30) / 1000,
        b = (k * p * t * 30) / 1000
      return {
        q: `A house uses a ${P} W heater for ${h} ${h === 1 ? 'hour' : 'hours'} a day and ${k} lamps of ${p} W each for ${t} hours a day. Find the electrical energy used in 30 days and its cost at ₹${rate} per kWh.`,
        a: `${n(a + b)} kWh, ₹${((a + b) * rate).toFixed(2)}`,
        steps: [
          ['Energy = power × time', 1],
          [`Heater: ${P} × ${h} × 30 = ${P * h * 30} Wh = ${n(a)} kWh`, 1],
          [`Lamps: ${k} × ${p} × ${t} × 30 = ${k * p * t * 30} Wh = ${n(b)} kWh`, 1],
          [`Total = ${n(a + b)} kWh`, 1],
          [`Cost = ${n(a + b)} × ${rate} = ₹${((a + b) * rate).toFixed(2)}`, 1],
        ],
      }
    },
  },
)

// f, u, v as sizes in cm, with 1/v = 1/f − 1/u in whole numbers.
const LENS = []
for (let f = 5; f <= 30; f += 1)
  for (let u = f + 1; u <= 90; u++) {
    const v = (f * u) / (u - f)
    if (Number.isInteger(v) && v <= 120 && u !== 2 * f) LENS.push([f, u, v])
  }
const size = (m) => (m > 1 ? 'enlarged' : 'diminished')
export const light10 = define(
  {
    id: 'mirrors-lenses',
    version: 1,
    title: 'Mirrors and lenses',
    chapters: ['10-086.reflection-and-refraction-of-light'],
  },
  {
    easy(r) {
      const f = r.pick([10, 20, 25, 40, 50, 100, 200]) * r.pick([-1, 1]),
        P = 100 / f,
        u = (x) => `${n(x)} D`
      return {
        q: `A lens has a focal length of ${n(f)} cm. Find its power.`,
        a: u(P),
        wrong: [u(-P), u(P * 10), u(f / 100), u(P * 2)],
        steps: [[`f = ${n(f / 100)} m, so P = 1/f = ${n(P)} D.`, 1]],
      }
    },
    moderate(r) {
      const m = r.pick([2, 3, 4, 5]),
        u = r.int(8, 30),
        h = r.int(1, 6)
      return {
        q: `An object ${h} cm high is placed ${u} cm in front of a concave mirror. A real image forms ${m * u} cm in front of the mirror. Find the height of the image and say whether it is erect or inverted.`,
        a: `${m * h} cm, inverted`,
        steps: [
          [`m = −v/u = −(−${m * u})/(−${u}) = −${m}`, 1],
          [`Image height = −${m} × ${h} = −${m * h} cm. The minus sign means it is inverted.`, 1],
        ],
      }
    },
    difficult(r) {
      const [f, u, v] = r.pick(LENS)
      return {
        q: `An object is placed ${u} cm in front of a concave mirror of focal length ${f} cm. Find the position and nature of the image.`,
        a: `${v} cm in front of the mirror; real, inverted and ${size(v / u)}`,
        steps: [
          [`u = −${u} cm, f = −${f} cm. Mirror formula: 1/v + 1/u = 1/f`, 1],
          [`1/v = −1/${f} + 1/${u}, so v = −${v} cm`, 1],
          [
            `v is negative, so the image is real and inverted, ${v} cm in front of the mirror. |m| = ${frac(v, u)}, so it is ${size(v / u)}.`,
            1,
          ],
        ],
      }
    },
    boss(r) {
      const [f, u, v] = r.pick(LENS),
        h = r.int(1, 6),
        H = frac(h * v, u)
      return {
        q: `An object ${h} cm high is placed ${u} cm from a convex lens of focal length ${f} cm. Find the position, size and nature of the image.`,
        a: `${v} cm on the other side; ${H} cm high; real, inverted and ${size(v / u)}`,
        steps: [
          [`u = −${u} cm, f = +${f} cm. Lens formula: 1/v − 1/u = 1/f`, 1],
          [`1/v = 1/${f} − 1/${u}`, 1],
          [`v = +${v} cm, on the other side of the lens`, 1],
          [`m = v/u = −${frac(v, u)}, so the image height is ${H} cm`, 1],
          [`The image is real, inverted and ${size(v / u)}.`, 1],
        ],
      }
    },
  },
)

/* ---------- Class 11 Physics ---------- */
export const kinematics = define(
  {
    id: 'straight-line-motion',
    version: 1,
    title: 'Motion in a straight line',
    chapters: ['11-042.motion-in-a-straight-line', '9-086.motion'],
  },
  {
    easy(r) {
      const u = r.int(2, 20),
        a = r.int(1, 8),
        t = r.int(2, 12),
        v = u + a * t,
        w = (x) => `${n(x)} m/s`
      return {
        q: `A body moving at ${u} m/s accelerates at ${a} m/s² for ${t} s. Find its final velocity.`,
        a: w(v),
        wrong: near(v, [a * t, u * t + a, u + a + t], w),
        steps: [[`v = u + at = ${u} + ${a} × ${t} = ${v} m/s.`, 1]],
      }
    },
    moderate(r) {
      const u = r.int(2, 15),
        a = 2 * r.int(1, 4),
        t = r.int(2, 10),
        s = u * t + (a * t * t) / 2
      return {
        q: `A car moving at ${u} m/s accelerates uniformly at ${a} m/s² for ${t} s. How far does it travel in this time?`,
        a: `${s} m`,
        steps: [
          ['s = ut + ½at²', 1],
          [`= ${u} × ${t} + ½ × ${a} × ${t}² = ${s} m`, 1],
        ],
      }
    },
    difficult(r) {
      const t = r.int(1, 8),
        u = 10 * t
      return {
        q: `A ball is thrown vertically upwards at ${u} m/s. Find the greatest height it reaches and the total time it takes to return to the thrower. (Take g = 10 m/s²)`,
        a: `${5 * t * t} m, ${2 * t} s`,
        steps: [
          ['At the top v = 0. Use v² = u² − 2gh.', 1],
          [`h = ${u}²/(2 × 10) = ${5 * t * t} m`, 1],
          [`Time up = ${u}/10 = ${t} s, so the total time is ${2 * t} s`, 1],
        ],
      }
    },
    boss(r) {
      const a = r.int(1, 4),
        t1 = 2 * r.int(2, 5),
        v = a * t1,
        t2 = r.int(5, 20),
        t3 = 2 * r.int(1, 5),
        s = (v * t1) / 2 + v * t2 + (v * t3) / 2,
        T = t1 + t2 + t3
      return {
        q: `A train starts from rest and accelerates at ${a} m/s² for ${t1} s. It then moves at constant speed for ${t2} s and is brought to rest uniformly in the next ${t3} s. Find the total distance covered and the average speed.`,
        a: `${n(s)} m, ${n(+(s / T).toFixed(2))} m/s`,
        steps: [
          [`Greatest speed = ${a} × ${t1} = ${v} m/s`, 1],
          [`Distance while speeding up = ½ × ${v} × ${t1} = ${(v * t1) / 2} m`, 1],
          [`Distance at constant speed = ${v} × ${t2} = ${v * t2} m`, 1],
          [`Distance while slowing down = ½ × ${v} × ${t3} = ${(v * t3) / 2} m`, 1],
          [`Total = ${n(s)} m in ${T} s, so the average speed is ${n(+(s / T).toFixed(2))} m/s`, 1],
        ],
      }
    },
  },
)

const ATWOOD = []
for (let a = 1; a <= 12; a++)
  for (let b = a + 1; b <= 15; b++)
    if ((10 * (b - a)) % (a + b) === 0 && (20 * a * b) % (a + b) === 0) ATWOOD.push([a, b])
const TABLE = []
for (let M = 2; M <= 12; M++)
  for (let m = 1; m <= 10; m++)
    for (const k of [1, 2, 3, 4, 5]) {
      const a = (10 * m - k * M) / (M + m)
      if (a > 0 && Number.isInteger(a * 2)) TABLE.push([M, m, k])
    }
export const forces = define(
  { id: 'laws-of-motion', version: 1, title: 'Laws of motion', chapters: ['11-042.laws-of-motion'] },
  {
    easy(r) {
      const m = r.int(2, 20),
        a = r.int(2, 9),
        F = m * a,
        w = (x) => `${n(x)} m/s²`
      return {
        q: `A net force of ${F} N acts on a body of mass ${m} kg. Find its acceleration.`,
        a: w(a),
        wrong: near(a, [F * m, F - m, a * 10], w),
        steps: [[`a = F/m = ${F}/${m} = ${a} m/s².`, 1]],
      }
    },
    moderate(r) {
      const m = r.int(2, 20),
        k = r.int(1, 6),
        a = r.int(1, 6),
        F = k * m + m * a
      return {
        q: `A ${m} kg block on a rough horizontal floor is pulled by a horizontal force of ${F} N. The coefficient of kinetic friction is ${k / 10}. Find the acceleration of the block. (Take g = 10 m/s²)`,
        a: `${a} m/s²`,
        steps: [
          [`Friction = μmg = ${k / 10} × ${m} × 10 = ${k * m} N`, 1],
          [`a = (${F} − ${k * m})/${m} = ${a} m/s²`, 1],
        ],
      }
    },
    difficult(r) {
      const [a, b] = r.pick(ATWOOD),
        acc = (10 * (b - a)) / (a + b),
        T = (20 * a * b) / (a + b)
      return {
        q: `Masses of ${a} kg and ${b} kg hang from the ends of a light string that passes over a smooth light pulley. Find the acceleration of the masses and the tension in the string. (Take g = 10 m/s²)`,
        a: `${acc} m/s², ${T} N`,
        steps: [
          [`${b} × 10 − T = ${b}a and T − ${a} × 10 = ${a}a`, 1],
          [`Adding, ${10 * (b - a)} = ${a + b}a, so a = ${acc} m/s²`, 1],
          [`T = ${a}(10 + ${acc}) = ${T} N`, 1],
        ],
      }
    },
    boss(r) {
      const [M, m, k] = r.pick(TABLE),
        a = (10 * m - k * M) / (M + m),
        T = m * (10 - a)
      return {
        q: `A ${M} kg block on a rough horizontal table is joined by a light string over a smooth pulley to a hanging ${m} kg mass. The coefficient of kinetic friction between block and table is ${k / 10}. Find the acceleration of the system and the tension in the string. (Take g = 10 m/s²)`,
        a: `${n(a)} m/s², ${n(T)} N`,
        steps: [
          [`Friction on the block = ${k / 10} × ${M} × 10 = ${k * M} N`, 1],
          [`Hanging mass: ${10 * m} − T = ${m}a`, 1],
          [`Block: T − ${k * M} = ${M}a`, 1],
          [`Adding, a = (${10 * m} − ${k * M})/${M + m} = ${n(a)} m/s²`, 1],
          [`T = ${m}(10 − ${n(a)}) = ${n(T)} N`, 1],
        ],
      }
    },
  },
)

/* ---------- Class 12 Physics ---------- */
export const electrostatics = define(
  {
    id: 'electric-charges',
    version: 1,
    title: 'Electric force and field',
    chapters: ['12-042.electric-charges-and-fields'],
  },
  {
    easy(r) {
      const k = r.int(2, 5),
        F = k * k * r.int(1, 9),
        u = (x) => `${n(x)} N`
      return {
        q: `Two point charges repel each other with a force of ${F} N. The distance between them is made ${k} times as large. Find the new force.`,
        a: u(F / k ** 2),
        wrong: near(F / k ** 2, [F / k, F * k, F * k * k], u),
        steps: [[`F is proportional to 1/r², so the new force is ${F}/${k * k} = ${n(F / k ** 2)} N.`, 1]],
      }
    },
    moderate(r) {
      const a = r.int(1, 9),
        b = r.int(1, 9),
        d = r.pick([10, 30, 60]),
        F = (0.009 * a * b) / (d / 100) ** 2
      return {
        q: `Find the force between point charges of ${a} μC and ${b} μC placed ${d} cm apart in air. (Take 1/4πε₀ = 9 × 10⁹ N m² C⁻²)`,
        a: `${n(F)} N, repulsive`,
        steps: [
          [`F = 9 × 10⁹ × ${a} × 10⁻⁶ × ${b} × 10⁻⁶ / (${d / 100})²`, 1],
          [`= ${n(F)} N. Both charges are positive, so the force is repulsive.`, 1],
        ],
      }
    },
    difficult(r) {
      const k = r.int(2, 5),
        q = r.int(1, 6),
        x = r.int(3, 20),
        d = x * (k + 1)
      return {
        q: `Point charges of ${q} μC and ${q * k * k} μC are placed ${d} cm apart. Find the point on the line joining them where the electric field is zero.`,
        a: `${x} cm from the ${q} μC charge, between the two`,
        steps: [
          ['Both charges are positive, so the field can be zero only between them.', 1],
          [`At distance x from the first charge, ${q}/x² = ${q * k * k}/(${d} − x)²`, 1],
          [`(${d} − x)/x = ${k}, so x = ${x} cm from the ${q} μC charge`, 1],
        ],
      }
    },
    boss(r) {
      const q = r.int(1, 9),
        a = r.pick([10, 30]),
        t = r.int(1, 9),
        E = (2 * 9e9 * q * 1e-6) / (a / 100) ** 2,
        F = E * t * 1e-9
      return {
        q: `Charges of +${q} μC and −${q} μC are placed ${2 * a} cm apart in air. Find the electric field at the midpoint, and the force on a charge of +${t} nC placed there. (Take 1/4πε₀ = 9 × 10⁹ N m² C⁻²)`,
        a: `${sci(E)} N/C towards the negative charge; ${sci(F)} N in the same direction`,
        steps: [
          [`Each charge is ${a / 100} m from the midpoint.`, 1],
          [`Field due to each = 9 × 10⁹ × ${q} × 10⁻⁶ / (${a / 100})² = ${sci(E / 2)} N/C`, 1],
          ['Both fields point from the positive to the negative charge, so they add.', 1],
          [`E = ${sci(E)} N/C towards the negative charge`, 1],
          [`F = qE = ${t} × 10⁻⁹ × ${sci(E)} = ${sci(F)} N, in the direction of E`, 1],
        ],
      }
    },
  },
)

const CELLS = []
for (let e = 2; e <= 24; e++)
  for (let r = 1; r <= 3; r++)
    for (let a = 1; a <= 20; a++)
      for (let b = a + 1; b <= 23; b++)
        if (Number.isInteger((e / (a + r)) * 2) && Number.isInteger((e / (b + r)) * 2)) CELLS.push([e, r, a, b])
export const cells = define(
  { id: 'current-electricity', version: 1, title: 'Cells and circuits', chapters: ['12-042.current-electricity'] },
  {
    easy(r) {
      const i = r.pick([0.5, 1, 2, 3]),
        x = r.pick([0.5, 1, 2]),
        E = r.int(8, 24),
        V = E - i * x,
        u = (y) => `${n(y)} V`
      return {
        q: `A cell of emf ${E} V and internal resistance ${x} Ω supplies a current of ${i} A. Find its terminal voltage.`,
        a: u(V),
        wrong: near(V, [E + i * x, E, i * x], u),
        steps: [[`V = E − Ir = ${E} − ${i} × ${x} = ${n(V)} V.`, 1]],
      }
    },
    moderate(r) {
      const i = r.int(1, 4),
        x = r.int(1, 3),
        R = r.int(2, 12),
        E = i * (R + x)
      return {
        q: `A battery of emf ${E} V and internal resistance ${x} Ω is connected to a ${R} Ω resistor. Find the current and the power dissipated in the resistor.`,
        a: `${i} A, ${i * i * R} W`,
        steps: [
          [`I = E/(R + r) = ${E}/${R + x} = ${i} A`, 1],
          [`P = I²R = ${i}² × ${R} = ${i * i * R} W`, 1],
        ],
      }
    },
    difficult(r) {
      const [E, x, a, b] = r.pick(CELLS),
        i = E / (a + x),
        j = E / (b + x)
      return {
        q: `A cell gives a current of ${n(i)} A through a ${a} Ω resistor and ${n(j)} A through a ${b} Ω resistor. Find its emf and internal resistance.`,
        a: `${E} V, ${x} Ω`,
        steps: [
          [`E = ${n(i)}(${a} + r) and E = ${n(j)}(${b} + r)`, 1],
          [`Equating the two, r = ${x} Ω`, 1],
          [`E = ${n(i)} × ${a + x} = ${E} V`, 1],
        ],
      }
    },
    boss(r) {
      const P = r.int(1, 6),
        Q = r.int(1, 6),
        k = r.int(2, 4),
        i = (k + 1) * r.int(1, 2),
        Req = ((P + Q) * k) / (k + 1),
        V = Req * i
      return {
        q: `In a Wheatstone bridge ABCD, AB = ${P} Ω, BC = ${Q} Ω and AD = ${k * P} Ω. No current flows through the galvanometer between B and D. Find the resistance DC, and the current drawn from a ${n(V)} V battery of negligible internal resistance connected across A and C.`,
        a: `${k * Q} Ω, ${i} A`,
        steps: [
          ['The bridge is balanced, so AB/BC = AD/DC', 1],
          [`DC = ${k * P} × ${Q}/${P} = ${k * Q} Ω`, 1],
          [`No current flows in BD, so ABC = ${P + Q} Ω and ADC = ${k * (P + Q)} Ω are in parallel`, 1],
          [`Total resistance = ${P + Q} × ${k * (P + Q)} / ${(k + 1) * (P + Q)} = ${frac((P + Q) * k, k + 1)} Ω`, 1],
          [`Current = V/R = ${i} A`, 1],
        ],
      }
    },
  },
)

const WAVES = [
  [200, 6.2],
  [248, 5],
  [310, 4],
  [400, 3.1],
  [496, 2.5],
  [500, 2.48],
  [620, 2],
]
const METALS = [
  [1.55, 800],
  [1.24, 1000],
  [2, 620],
  [2.48, 500],
  [2.5, 496],
]
export const photoelectric = define(
  {
    id: 'photoelectric-effect',
    version: 1,
    title: 'Photoelectric effect',
    chapters: ['12-042.dual-nature-of-radiation-and-matter'],
  },
  {
    easy(r) {
      const w = r.int(15, 45) / 10,
        k = r.int(3, 40) / 10,
        u = (x) => `${n(x)} eV`
      return {
        q: `Photons of energy ${n(w + k)} eV fall on a metal of work function ${w} eV. Find the maximum kinetic energy of the photoelectrons.`,
        a: u(k),
        wrong: near(k, [2 * w + k, w, w + k], (x) => u(+x.toFixed(2))),
        steps: [[`K = hν − φ₀ = ${n(w + k)} − ${w} = ${n(k)} eV.`, 1]],
      }
    },
    moderate(r) {
      const [l, e] = r.pick(WAVES),
        w = r.int(5, Math.floor(e * 10) - 3) / 10
      return {
        q: `Light of wavelength ${l} nm falls on a metal of work function ${n(w)} eV. Find the stopping potential. (Take hc = 1240 eV nm)`,
        a: `${n(e - w)} V`,
        steps: [
          [`Photon energy = 1240/${l} = ${e} eV`, 1],
          [`Maximum kinetic energy = ${e} − ${n(w)} = ${n(e - w)} eV, so the stopping potential is ${n(e - w)} V`, 1],
        ],
      }
    },
    difficult(r) {
      const [w, th] = r.pick(METALS),
        [l, e] = r.pick(WAVES.filter((x) => x[1] > w))
      return {
        q: `The work function of a metal is ${w} eV. Find its threshold wavelength and the maximum kinetic energy of electrons emitted by light of wavelength ${l} nm. (Take hc = 1240 eV nm)`,
        a: `${th} nm, ${n(e - w)} eV`,
        steps: [
          [`Threshold wavelength = hc/φ₀ = 1240/${w} = ${th} nm`, 1],
          [`Photon energy = 1240/${l} = ${e} eV`, 1],
          [`K = ${e} − ${w} = ${n(e - w)} eV`, 1],
        ],
      }
    },
    boss(r) {
      const [w, th] = r.pick(METALS),
        two = r
          .shuffle(WAVES.filter((x) => x[1] > w))
          .slice(0, 2)
          .sort((a, b) => a[0] - b[0]),
        [a, b] = two
      return {
        q: `When light of wavelength ${a[0]} nm falls on a metal, the stopping potential is ${n(a[1] - w)} V. For wavelength ${b[0]} nm it is ${n(b[1] - w)} V. Find the value of hc in eV nm, the work function and the threshold wavelength of the metal.`,
        a: `hc = 1240 eV nm, work function ${w} eV, threshold ${th} nm`,
        steps: [
          ['eV₀ = hc/λ − φ₀ for each wavelength', 1],
          [`Subtract: hc(1/${a[0]} − 1/${b[0]}) = ${n(a[1] - b[1])}`, 1],
          ['hc = 1240 eV nm', 1],
          [`φ₀ = 1240/${a[0]} − ${n(a[1] - w)} = ${w} eV`, 1],
          [`Threshold wavelength = 1240/${w} = ${th} nm`, 1],
        ],
      }
    },
  },
)

export const lcr = define(
  { id: 'alternating-current', version: 1, title: 'AC circuits', chapters: ['12-042.alternating-current'] },
  {
    easy(r) {
      const w = r.pick([100, 200, 400, 500]),
        L = r.int(1, 12) * 10,
        X = (w * L) / 1000,
        u = (x) => `${n(x)} Ω`
      return {
        q: `An inductor of ${L} mH is connected to an ac source of angular frequency ${w} rad/s. Find its inductive reactance.`,
        a: u(X),
        wrong: near(X, [X * 1000, 1 / X, X * 10], u),
        steps: [[`X = ωL = ${w} × ${n(L / 1000)} = ${n(X)} Ω.`, 1]],
      }
    },
    moderate(r) {
      const [a, b, c] = r.pick([
          [3, 4, 5],
          [4, 3, 5],
          [5, 12, 13],
          [12, 5, 13],
          [8, 15, 17],
        ]),
        k = r.int(1, 8),
        xc = r.int(5, 40)
      return {
        q: `A series LCR circuit has R = ${a * k} Ω, inductive reactance ${xc + b * k} Ω and capacitive reactance ${xc} Ω. Find its impedance.`,
        a: `${c * k} Ω`,
        steps: [
          [`Z = √(R² + (X_L − X_C)²) = √(${a * k}² + ${b * k}²)`, 1],
          [`Z = ${c * k} Ω`, 1],
        ],
      }
    },
    difficult(r) {
      const w = r.pick([100, 200, 250, 400, 500, 1000]),
        L = r.pick([0.1, 0.2, 0.4, 0.5, 1, 2]),
        C = 1e6 / (w * w * L),
        R = r.pick([5, 10, 20, 25])
      return {
        q: `A series LCR circuit has L = ${L} H, C = ${n(C)} μF and R = ${R} Ω. Find the resonant angular frequency and the quality factor.`,
        a: `${w} rad/s, Q = ${n((w * L) / R)}`,
        steps: [
          ['At resonance ω = 1/√(LC)', 1],
          [`ω = 1/√(${L} × ${n(C)} × 10⁻⁶) = ${w} rad/s`, 1],
          [`Q = ωL/R = ${w} × ${L}/${R} = ${n((w * L) / R)}`, 1],
        ],
      }
    },
    boss(r) {
      const k = r.pick([5, 10, 20]),
        xc = r.pick([10, 20, 25, 40, 50]),
        R = 3 * k,
        xl = xc + 4 * k,
        Z = 5 * k,
        i = r.int(1, 4),
        V = Z * i
      return {
        q: `A series circuit has R = ${R} Ω, L = ${n(xl / 100)} H and C = ${n(1e4 / xc)} μF. It is connected to a ${V} V (rms) source of angular frequency 100 rad/s. Find the impedance, the rms current, the power factor and the average power.`,
        a: `Z = ${Z} Ω, I = ${i} A, power factor 0.6, P = ${i * i * R} W`,
        steps: [
          [`X_L = 100 × ${n(xl / 100)} = ${xl} Ω and X_C = 1/(100 × ${n(1e4 / xc)} × 10⁻⁶) = ${xc} Ω`, 1],
          [`Z = √(${R}² + ${4 * k}²) = ${root(Z * Z)} Ω`, 1],
          [`I = V/Z = ${V}/${Z} = ${i} A`, 1],
          [`Power factor = R/Z = ${R}/${Z} = 0.6`, 1],
          [`P = VI cos φ = ${V} × ${i} × 0.6 = ${i * i * R} W`, 1],
        ],
      }
    },
  },
)
