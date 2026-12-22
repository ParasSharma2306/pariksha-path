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
/** The same picture with less empty road, so three suggestions still fit under it on a short phone. */
const SHORT = { ...PHONE, H: 272, rows: [258, 174, 108, 95, 62] }
export const WIDE = {
  H: 372,
  top: 74,
  rows: [348, 254, 181, 155, 120, 101],
  size: [164, 62, 54, 46, 40, 34],
  near: 190,
  sun: 44,
}
export const isWide = (w) => w >= 560
/** On a tall PC screen the picture grows to use the room below it. */
const grow = () => Math.min(1.5, Math.max(1, (innerHeight - 440) / WIDE.H))
export function heroFrame(W) {
  if (!isWide(W)) return innerHeight < 780 ? SHORT : PHONE
  const k = grow(),
    up = (n) => Math.round(n * k)
  return {
    H: up(WIDE.H),
    top: up(WIDE.top),
    rows: WIDE.rows.map(up),
    size: WIDE.size.map(up),
    near: up(WIDE.near),
    sun: up(WIDE.sun),
  }
}
/** An empty road of any height: behind the focus timer and the first screen. */
const openFrame = (W, { H, horizon = 0.46, sun = 1 }) => ({
  H,
  top: Math.round(H * horizon),
  rows: [H * 0.92],
  size: [0],
  near: 0,
  sun: Math.round(Math.min(W * 0.12, H * 0.12, 76) * sun),
  open: true,
})

/** Everything follows from two rules: how wide the road is at a height, and where its middle is. */
export const stonesShown = (w) => (isWide(w) ? WIDE : PHONE).rows.length
/** Fits a name on one line, then a slightly smaller one, then two lines, before cutting it. */
function fitName(name, size, room, least = 12.5) {
  for (let fs = size; fs >= least; fs -= 0.5)
    if (textWidth(name, `700 ${fs}px ${HEAD}`) <= room) return { fs, lines: [name] }
  for (let fs = size; fs >= Math.min(11.5, least); fs -= 0.5) {
    const lines = wrap(name, `700 ${fs}px ${HEAD}`, room)
    if (lines?.length === 2) return { fs, lines }
  }
  return { fs: least, lines: [clip(name, `700 ${least}px ${HEAD}`, room)] }
}

export function shape(W, view) {
  const wide = isWide(W),
    g = view ? openFrame(W, view) : heroFrame(W),
    k = W / 360,
    broad = view ? Math.min(W * 0.62, (g.H - g.top) * 0.9) : Math.min(270 * (g.H / WIDE.H), W * 0.31)
  const deep = (y) => (y - g.top) / (g.H - g.top)
  const span = (y) => (wide || view ? 13 + deep(y) * broad : (12 + deep(y) * 151) * Math.min(k, 1.2))
  const mid = (y) => {
    const d = Math.max(0, deep(y)),
      bend = Math.sin(Math.log(d * 5 + 0.55) * 2.55 + 1.05)
    if (view) return W * (view.at ?? 0.5) + bend * broad * 0.2 * (1 - 0.55 * d)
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
/**
 * How far each repeating picture has slid after `time` steps of driving. A growing offset brings
 * paint towards the reader, one step for each step that trees come closer.
 */
export const slide = (time) => ({ paint: time % 1, fields: (time / FIELD_STEPS) % 1 })
/** Steps of road before the farmland repeats. */
export const FIELD_STEPS = 4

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
export function planRoad(W, stops, view) {
  const s = shape(W, view),
    { H, wide, rows, size, span, mid } = s
  if (view) {
    const at = H * (view.car ?? 0.9)
    return {
      ...{ s, at, big: null, stones: [], parts: [], clearOf: () => true },
      carSize: Math.max(12, span(at) * 0.3),
      carX: (y) => mid(y) - span(y) * 0.235,
    }
  }
  const list = stops.slice(0, rows.length)
  // The first stretch ends level with the middle of the big stone, so there is road to paint.
  const end = (i) => (i ? rows[i] : rows[0] - (wide ? 50 * (H / WIDE.H) : 56))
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
      right = i % 2 === 1,
      side = right ? 1 : -1,
      least = wide ? 12.5 : W < 350 ? 10.5 : 11,
      edge = wide ? 12 : 9,
      far = span(y) * 0.545 + 6,
      close = span(y) * 0.5 + 2,
      // The longest word sets how much room the sign needs. To give it that, the stone first moves
      // closer to the road, then gets a little smaller.
      need = Math.max(...p.name.split(' ').map((t) => textWidth(t, `700 ${least}px ${HEAD}`))) + 1,
      lack = need + far + size[i] + edge * 2 - (right ? W - mid(y) : mid(y)),
      gap = Math.max(close, far - Math.max(0, lack)),
      w = Math.max(size[i] * 0.7, size[i] - Math.max(0, lack - (far - close))),
      h = w * 1.16,
      x = right ? mid(y) + gap : mid(y) - gap - w,
      tx = mid(y) + side * (gap + w + edge),
      full = wide ? Math.max(14, 17 - i * 0.6) : i === 1 ? 15 : 13.5,
      small = wide ? 13 : 12,
      // Labels stop at the edge of the picture, or at the big stone.
      room = right
        ? W - edge - tx
        : tx - (y - h * 0.42 + 18 > rows[0] - s.near + 20 ? size[0] + (wide ? 44 : 28) : edge)
    const noteRoom = !right && y - h * 0.42 + 18 > rows[0] - s.near ? tx - big.x - big.w : room
    const name = fitName(p.name, full, room, least),
      // Drop the extra detail before cutting a date short.
      note = textWidth(p.note, `400 ${small}px ${BODY}`) > noteRoom ? p.date : p.note,
      ty = y - h * 0.42,
      across = Math.max(
        textWidth(note, `400 ${small}px ${BODY}`),
        ...name.lines.map((l) => textWidth(l, `700 ${name.fs}px ${HEAD}`)),
      ),
      tall = name.lines.length * name.fs * 1.05 + small + 9
    // The label is a small road sign.
    const plate = { x: right ? tx - 6 : tx - across - 6, y: ty + 15 + 6 - tall, w: across + 12, h: tall }
    return {
      ...{ id: p.id, x, y, w, h, right, tx, ty, small, note, plate, days: String(p.days) },
      kmSize: w * (p.days > 99 ? 0.4 : 0.5),
      ...name,
    }
  })
  // Trees never pass in front of anything you need to read.
  const keep = [
    [big.x - 6, big.x + big.w + (wide ? 34 : 22), big.y - big.h - 8, big.y + 60],
    ...stones.map((p) => {
      const { x, w } = p.plate
      return [Math.min(p.x, x) - 4, Math.max(p.x + p.w, x + w) + 4, p.y - p.h - 4, p.y + 4]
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
  const u = wide ? w / 126 : 1,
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
