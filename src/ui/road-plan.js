import { clip, textWidth, wrap } from './measure'

export const HEAD = 'Overpass, system-ui, sans-serif'
export const BODY = 'system-ui, sans-serif'

export const PHONE = {
  H: 292,
  top: 44,
  rows: [276, 184, 123, 100, 69],
  size: [116, 46, 38, 33, 29],
  near: 148,
  sun: 25,
}
export const WIDE = {
  H: 372,
  top: 74,
  rows: [348, 254, 181, 155, 120, 101],
  size: [164, 62, 54, 46, 40, 34],
  near: 190,
  sun: 44,
}
export const isWide = (w) => w >= 560

/** Everything follows from two rules: how wide the road is at a height, and where its middle is. */
export const stonesShown = (w) => (isWide(w) ? WIDE : PHONE).rows.length
/** Fits a name on one line, then a slightly smaller one, then two lines, before cutting it. */
function fitName(name, size, room) {
  for (let fs = size; fs >= 12.5; fs -= 0.5)
    if (textWidth(name, `700 ${fs}px ${HEAD}`) <= room) return { fs, lines: [name] }
  for (let fs = size; fs >= 11.5; fs -= 0.5) {
    const lines = wrap(name, `700 ${fs}px ${HEAD}`, room)
    if (lines?.length === 2) return { fs, lines }
  }
  return { fs: 12.5, lines: [clip(name, `700 12.5px ${HEAD}`, room)] }
}

export function shape(W) {
  const wide = isWide(W),
    g = wide ? WIDE : PHONE,
    k = W / 360
  const deep = (y) => (y - g.top) / (g.H - g.top)
  const span = (y) => (wide ? 13 + deep(y) * Math.min(270, W * 0.31) : (12 + deep(y) * 151) * Math.min(k, 1.2))
  const mid = (y) => {
    const d = Math.max(0, deep(y)),
      bend = Math.sin(Math.log(d * 5 + 0.55) * 2.55 + 1.05)
    return wide
      ? W * (0.6 - 0.05 * d) + bend * W * (0.045 + 0.12 * Math.min(1, d * 1.5)) * (1 - 0.2 * d)
      : (206 - 15 * (1 - d) + bend * (16 + 52 * Math.min(1, d * 1.5)) * (1 - 0.25 * d) + d * 34) * k
  }
  /** A strip painted along the road between two heights. l and r are shares of the road's width. */
  const strip = (from, to, l, r, n = 24) => {
    const ys = Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n)
    const at = (y, x) => `${(mid(y) + x * span(y)).toFixed(1)} ${y.toFixed(1)}`
    return `M${[...ys.map((y) => at(y, l)), ...ys.reverse().map((y) => at(y, r))].join('L')}Z`
  }
  // Equal steps on the ground bunch up with distance. Step n is this far up the picture.
  const zero = g.top - span(g.top) / ((span(g.H) - span(g.top)) / (g.H - g.top)),
    step = (n) => zero + (g.H - zero) * 0.8 ** n
  /** Paint that repeats along the road: `per` marks to a step, each filling half its gap. */
  const marks = (phase, l, r, per = 1) => {
    let d = ''
    for (let n = -1; step(n - phase) > g.top + 2; n += 1 / per) {
      const a = Math.min(g.H, step(n - phase)),
        b = Math.max(g.top, step(n + 0.5 / per - phase))
      if (a > b) d += strip(a, b, l, r, 3)
    }
    return d
  }
  return { ...g, W, wide, span, mid, strip, step, marks, zero }
}
/** What grows beside the road, over a stretch of eight steps that then repeats. */
const VERGE = [
  [0, -1.5, 'tree'],
  [0.7, 1.15, 'pole'],
  [1.5, 1.9, 'palm'],
  [2.4, -1.05, 'tree'],
  [3.2, 1.4, 'tree'],
  [4, -1.9, 'palm'],
  [4.7, 1.15, 'pole'],
  [5.6, -1.3, 'tree'],
  [6.3, 2.2, 'tree'],
  [7.2, 1.25, 'palm'],
  [0.4, 3.1, 'tree'],
  [1.9, -2.8, 'tree'],
  [3.6, 2.9, 'palm'],
  [5.1, 3.5, 'tree'],
  [6.8, -3.1, 'tree'],
]
export const PLANTS = [16, 8, 0, -8]
  .flatMap((far) => VERGE.map(([n, off, kind]) => ({ n: n + far, off, kind })))
  .sort((a, b) => b.n - a.n)

/** Everything in the picture, in px, for a list of stops. Both versions of the road draw from this. */
export function planRoad(W, stops) {
  const s = shape(W),
    { H, wide, rows, size, span, mid } = s
  const list = stops.slice(0, rows.length)
  // The first stretch ends level with the middle of the big stone, so there is road to paint.
  const end = (i) => (i ? rows[i] : rows[0] - (wide ? 50 : 56))
  const parts = list.map((p, i) => {
    const a = i ? end(i - 1) : H,
      b = end(i),
      value = Math.min(1, p.value)
    return { id: p.id, a, b, value, to: a - (a - b) * value }
  })
  const here = list.findIndex((p) => p.value < 0.995),
    at = Math.min(H - 8, parts[here < 0 ? list.length - 1 : here].to)
  const big = { x: wide ? 28 : 16, y: rows[0], w: size[0], h: s.near }
  const stones = list.slice(1).map((p, n) => {
    const i = n + 1,
      y = rows[i],
      w = size[i],
      h = w * 1.16,
      right = i % 2 === 1,
      gap = span(y) * 0.545 + 6,
      x = right ? mid(y) + gap : mid(y) - gap - w,
      tx = right ? x + w + 8 : x - 8,
      full = wide ? Math.max(14, 17 - i * 0.6) : i === 1 ? 15 : 13.5,
      small = wide ? 13 : 12,
      // Labels stop at the edge of the picture, or at the big stone.
      room = right ? W - 6 - tx : tx - (y - h * 0.42 + 18 > rows[0] - s.near + 20 ? size[0] + (wide ? 36 : 22) : 6)
    const noteRoom = !right && y - h * 0.42 + 18 > rows[0] - s.near ? tx - big.x - big.w : room
    return {
      ...{ id: p.id, x, y, w, h, right, tx, ty: y - h * 0.42, small, days: String(p.days) },
      kmSize: w * (p.days > 99 ? 0.4 : 0.5),
      ...fitName(p.name, full, room),
      // Drop the extra detail before cutting a date short.
      note: textWidth(p.note, `400 ${small}px ${BODY}`) > noteRoom ? p.date : p.note,
    }
  })
  // Trees never pass in front of anything you need to read.
  const keep = [
    [big.x - 6, big.x + big.w + (wide ? 34 : 22), big.y - big.h - 8, big.y + 60],
    ...stones.map((p) => {
      const label = p.right ? p.tx + 130 : p.tx - 130
      return [Math.min(p.x, label), Math.max(p.x + p.w, label), p.y - p.h - 4, p.y + 4]
    }),
  ]
  const clearOf = (x, y, tall) =>
    !keep.some(([l, r, t, b]) => x + tall * 0.4 > l && x - tall * 0.4 < r && y > t && y - tall < b)
  return {
    s,
    clearOf,
    parts,
    at,
    carSize: Math.max(12, span(at) * 0.3),
    carX: (y) => mid(y) - span(y) * 0.235,
    big,
    stones,
  }
}
/** The words on the big stone, as lines of text ready to draw. y counts up from the foot of the stone. */
export function bigText({ big, lead, name, note }, w, wide) {
  const u = wide ? 1.3 : 1,
    fs = 14.5 * u,
    font = `800 ${fs}px ${HEAD}`
  let lines = wrap(name, font, w - 8) ?? [clip(name, font, w - 8)]
  if (lines.length > 2) lines = [lines[0], clip(lines.slice(1).join(' '), font, w - 8)]
  const first = 8 * u + 15 * u + (lines.length - 1) * 15 * u
  return [
    {
      t: big,
      y: first + 30 * u,
      size: (lines.length > 1 ? 50 : 64) * u * (big.length > 2 ? 0.78 : 1),
      weight: 800,
      font: HEAD,
    },
    { t: lead, y: first + 15 * u, size: 13.5 * u, weight: 600, font: HEAD },
    ...lines.map((t, i) => ({ t, y: first - i * 15 * u, size: fs, weight: 800, font: HEAD })),
    { t: note, y: 8 * u, size: wide ? 14 : 12, weight: 400, font: BODY },
  ]
}
