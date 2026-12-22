import {
  BoxGeometry,
  BufferAttribute,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  IcosahedronGeometry,
  Shape,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Joins coloured parts into one faceted shape, so each object is a single draw. */
export function build(parts) {
  return mergeGeometries(
    parts.map(([geo, colour]) => {
      const g = geo.index ? geo.toNonIndexed() : geo
      g.deleteAttribute('uv')
      g.computeVertexNormals()
      const c = new Color(colour),
        n = g.attributes.position.count,
        list = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) c.toArray(list, i * 3)
      g.setAttribute('color', new BufferAttribute(list, 3))
      return g
    }),
  )
}
/** An arch, like the front of a kilometre stone, from height `from` to `h`. */
export function arch(w, h, from = 0) {
  const r = w * 0.42,
    s = new Shape()
  s.moveTo(-w / 2, from)
  s.lineTo(-w / 2, h - r)
  s.quadraticCurveTo(-w / 2, h, 0, h)
  s.quadraticCurveTo(w / 2, h, w / 2, h - r)
  s.lineTo(w / 2, from)
  return s
}
export const slab = (shape, depth) =>
  new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -depth)
/** A soft patch of shade on the ground, a little to the right of whatever casts it. */
export const apron = () =>
  new CircleGeometry(0.36, 14)
    .rotateX(-Math.PI / 2)
    .scale(1.3, 1, 0.5)
    .translate(0.12, 0.01, 0)

const box = (w, h, d, x, y, z) => new BoxGeometry(w, h, d).translate(x, y, z)
const wheel = (x, z, r = 0.15, w = 0.1) => new CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2).translate(x, r, z)

/** Vehicles are about one unit wide. The rickshaw shows its back, everything else its front. */
export function rickshaw() {
  const hood = new Shape()
  hood.moveTo(-0.42, 0.5)
  hood.lineTo(-0.4, 0.86)
  hood.quadraticCurveTo(-0.38, 1.08, 0, 1.1)
  hood.quadraticCurveTo(0.38, 1.08, 0.4, 0.86)
  hood.lineTo(0.42, 0.5)
  return build([
    [wheel(-0.36, -0.2), '#101314'],
    [wheel(0.36, -0.2), '#101314'],
    [wheel(0, -1.2), '#101314'],
    [box(0.92, 0.34, 0.95, 0, 0.35, -0.5), '#1f8a55'],
    [box(0.6, 0.3, 0.4, 0, 0.35, -1.1), '#1f8a55'],
    [box(0.94, 0.05, 0.97, 0, 0.51, -0.5), '#0f5a36'],
    [slab(hood, 1.05), '#ffc20e'],
    [box(0.52, 0.2, 0.02, 0, 0.82, 0.01), '#1d2326'],
    // Two students in the back seat
    [new IcosahedronGeometry(0.065, 1).translate(-0.12, 0.78, 0.015), '#3a2a22'],
    [new IcosahedronGeometry(0.065, 1).translate(0.12, 0.79, 0.015), '#3a2a22'],
    [box(0.86, 0.035, 0.03, 0, 0.62, 0.005), '#d99b00'],
    [box(0.3, 0.11, 0.02, 0, 0.31, 0), '#ffffff'],
    [box(0.13, 0.1, 0.03, -0.37, 0.37, 0), '#f04a3e'],
    [box(0.13, 0.1, 0.03, 0.37, 0.37, 0), '#f04a3e'],
    [box(0.8, 0.05, 0.05, 0, 0.2, 0.02), '#2a3033'],
    [box(0.04, 0.05, 0.1, -0.5, 0.72, -0.9), '#1d2326'],
    [box(0.04, 0.05, 0.1, 0.5, 0.72, -0.9), '#1d2326'],
  ])
}
const wheels = (z) => [-0.4, 0.4].map((x) => [wheel(x, z, 0.17, 0.16), '#14181a'])
/** A painted goods lorry. */
export function lorry() {
  const paint = ['#1f8a55', '#d7263d', '#ffffff', '#2f7fb5', '#ffc20e', '#d7263d', '#1f8a55']
  return build([
    ...wheels(-0.3),
    ...wheels(-1.5),
    ...wheels(-1.95),
    [box(0.9, 0.16, 2.3, 0, 0.28, -1.15), '#262c2f'],
    [box(0.98, 0.6, 0.56, 0, 0.66, -0.3), '#f2711c'],
    [box(0.38, 0.27, 0.02, -0.21, 0.8, -0.01), '#243640'],
    [box(0.38, 0.27, 0.02, 0.21, 0.8, -0.01), '#243640'],
    [box(1.04, 0.17, 0.5, 0, 1.06, -0.27), '#ffc20e'],
    ...paint.map((c, i) => [box(0.1, 0.1, 0.02, (i - 3) * 0.135, 1.06, -0.01), c]),
    [box(0.62, 0.12, 0.02, 0, 0.55, -0.01), '#ffc20e'],
    [box(1.02, 0.13, 0.08, 0, 0.3, 0.01), '#f4f4ef'],
    ...[-0.36, -0.12, 0.12, 0.36].map((x) => [box(0.1, 0.135, 0.085, x, 0.3, 0.01), '#d7263d']),
    [box(0.13, 0.12, 0.03, -0.38, 0.46, 0), '#fff6cc'],
    [box(0.13, 0.12, 0.03, 0.38, 0.46, 0), '#fff6cc'],
    [box(0.05, 0.16, 0.06, -0.56, 0.84, -0.1), '#1d2326'],
    [box(0.05, 0.16, 0.06, 0.56, 0.84, -0.1), '#1d2326'],
    [box(1.1, 0.74, 1.72, 0, 0.78, -1.5), '#b5382a'],
    [box(1.12, 0.07, 1.74, 0, 0.6, -1.5), '#ffc20e'],
    [box(1.12, 0.07, 1.74, 0, 0.95, -1.5), '#ffc20e'],
    [
      new CylinderGeometry(0.5, 0.5, 1.6, 10)
        .rotateX(Math.PI / 2)
        .scale(1, 0.55, 1)
        .translate(0, 1.16, -1.5),
      '#caa66a',
    ],
  ])
}
export const bus = () =>
  build([
    ...wheels(-0.5),
    ...wheels(-2),
    [box(1.04, 0.5, 2.6, 0, 0.45, -1.3), '#c8202f'],
    [box(1.04, 0.62, 2.6, 0, 0.98, -1.3), '#f3e7c9'],
    [box(1.05, 0.06, 2.61, 0, 0.71, -1.3), '#ffc20e'],
    [box(0.92, 0.38, 0.02, 0, 0.93, 0.005), '#243640'],
    [box(0.03, 0.38, 0.03, 0, 0.93, 0.006), '#f3e7c9'],
    [box(0.66, 0.1, 0.02, 0, 1.19, 0.005), '#1d2326'],
    [box(0.5, 0.045, 0.025, 0, 1.19, 0.006), '#ffd75e'],
    [box(1.06, 0.12, 0.07, 0, 0.26, 0.01), '#2a3033'],
    [box(0.15, 0.12, 0.03, -0.39, 0.45, 0.005), '#fff6cc'],
    [box(0.15, 0.12, 0.03, 0.39, 0.45, 0.005), '#fff6cc'],
    [box(0.8, 0.16, 1.5, 0, 1.36, -1.4), '#8a6a45'],
  ])
export const hatchback = () =>
  build([
    ...[-0.36, 0.36].flatMap((x) => [
      [wheel(x, -0.25, 0.13, 0.12), '#14181a'],
      [wheel(x, -1.15, 0.13, 0.12), '#14181a'],
    ]),
    [box(0.88, 0.26, 1.5, 0, 0.3, -0.75), '#eef1f0'],
    [box(0.7, 0.24, 0.8, 0, 0.54, -0.8), '#22343d'],
    [box(0.72, 0.04, 0.72, 0, 0.67, -0.84), '#eef1f0'],
    [box(0.4, 0.08, 0.02, 0, 0.28, 0.005), '#2a3033'],
    [box(0.16, 0.08, 0.03, -0.33, 0.33, 0.005), '#fff6cc'],
    [box(0.16, 0.08, 0.03, 0.33, 0.33, 0.005), '#fff6cc'],
  ])

/** Everything beside the road stands one unit tall, or fills one unit if it is small. */
export function plants(ground, cap, dark, mix) {
  const leaf = (k, c = '#7fc85a') => mix(mix(ground, dark ? '#000000' : '#04160f', k), c, dark ? 0.05 : 0.2),
    trunk = dark ? '#2a241d' : '#6a4d32',
    ball = (r, x, y, z) => new IcosahedronGeometry(r, 1).translate(x, y, z)
  const fronds = Array.from({ length: 8 }, (_, i) =>
    new ConeGeometry(0.055, 0.46, 3)
      .translate(0, 0.23, 0)
      .rotateZ(-1.95)
      .rotateY((i / 8) * Math.PI * 2)
      .translate(0.06, 0.88, 0),
  )
  const blades = (n, tall, wide) =>
    Array.from({ length: n }, (_, i) =>
      new ConeGeometry(wide, tall * (0.7 + (i % 3) * 0.2), 3)
        .translate(0, tall / 2, 0)
        .rotateZ((i / (n - 1) - 0.5) * 1.1)
        .rotateY(i * 1.9),
    )
  return {
    tree: build([
      [new CylinderGeometry(0.03, 0.05, 0.4, 6).translate(0, 0.2, 0), trunk],
      [ball(0.27, 0, 0.6, 0), leaf(0.34)],
      [ball(0.2, 0.18, 0.5, 0.08), leaf(0.2)],
      [ball(0.2, -0.17, 0.53, 0.04), leaf(0.42)],
      [ball(0.19, 0.03, 0.82, 0), leaf(0.12)],
    ]),
    palm: build([
      [new CylinderGeometry(0.02, 0.04, 0.5, 6).rotateZ(-0.05).translate(0.01, 0.25, 0), trunk],
      [new CylinderGeometry(0.018, 0.022, 0.45, 6).rotateZ(-0.12).translate(0.04, 0.67, 0), trunk],
      ...fronds.map((g, i) => [g, leaf(i % 2 ? 0.14 : 0.34)]),
      [ball(0.035, 0.03, 0.85, 0.05), '#b9762c'],
      [ball(0.035, 0.1, 0.84, 0.03), '#b9762c'],
    ]),
    pole: build([
      [new CylinderGeometry(0.012, 0.02, 1, 6).translate(0, 0.5, 0), '#9aa3a0'],
      [new BoxGeometry(0.2, 0.02, 0.02).translate(0.09, 0.95, 0), '#9aa3a0'],
      [new BoxGeometry(0.09, 0.03, 0.05).translate(0.17, 0.935, 0), dark ? '#ffe9b0' : '#e8ecea'],
    ]),
    bush: build([
      [ball(0.42, 0, 0.32, 0), leaf(0.2)],
      [ball(0.32, 0.36, 0.24, 0.05), leaf(0.08)],
      [ball(0.3, -0.36, 0.22, 0.05), leaf(0.32)],
    ]),
    grass: build(blades(7, 0.95, 0.09).map((g, i) => [g, leaf(i % 2 ? 0 : 0.2, '#b6e06f')])),
    flower: build([
      ...blades(5, 0.7, 0.07).map((g) => [g, leaf(0.05)]),
      ...[
        [0, 0.95, 0],
        [0.3, 0.75, 0.1],
        [-0.3, 0.8, 0.06],
        [0.12, 0.66, 0.24],
      ].map(([x, y, z], i) => [ball(0.15, x, y, z), dark ? mix(cap, '#000000', 0.35) : i % 2 ? '#ff9a14' : cap]),
    ]),
    rock: build([
      [new IcosahedronGeometry(0.5, 0).scale(1.2, 0.7, 0.9).translate(0, 0.25, 0), dark ? '#4a5254' : '#a9aea6'],
      [new IcosahedronGeometry(0.28, 0).translate(0.55, 0.14, 0.15), dark ? '#3c4345' : '#979c94'],
    ]),
  }
}
