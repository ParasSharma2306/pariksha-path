import {
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  RepeatWrapping,
  Scene,
  Shape,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import gsap from 'gsap'
import { BODY, bigText, HEAD, planRoad, PLANTS } from './road-plan'

/** Height of the camera. Everything is worked back from the flat plan, so both versions line up. */
const EYE = 8
let arrived = false

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim()
const mix = (a, b, k) => new Color(a).lerp(new Color(b), k)

/** Joins coloured parts into one faceted shape, so each object is a single draw. */
function build(parts) {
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
function arch(w, h, from = 0) {
  const r = w * 0.42,
    s = new Shape()
  s.moveTo(-w / 2, from)
  s.lineTo(-w / 2, h - r)
  s.quadraticCurveTo(-w / 2, h, 0, h)
  s.quadraticCurveTo(w / 2, h, w / 2, h - r)
  s.lineTo(w / 2, from)
  return s
}
const slab = (shape, depth) =>
  new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -depth)

function autoRickshaw() {
  const box = (w, h, d, x, y, z) => new BoxGeometry(w, h, d).translate(x, y, z)
  const wheel = (x, z) => new CylinderGeometry(0.15, 0.15, 0.1, 14).rotateZ(Math.PI / 2).translate(x, 0.15, z)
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
    [box(0.3, 0.11, 0.02, 0, 0.31, 0), '#ffffff'],
    [box(0.13, 0.1, 0.03, -0.37, 0.37, 0), '#f04a3e'],
    [box(0.13, 0.1, 0.03, 0.37, 0.37, 0), '#f04a3e'],
    [box(0.04, 0.05, 0.1, -0.5, 0.72, -0.9), '#1d2326'],
    [box(0.04, 0.05, 0.1, 0.5, 0.72, -0.9), '#1d2326'],
  ])
}
/** Trees and poles stand one unit tall. */
function plants(ground, dark) {
  const leaf = (k) => mix(ground, dark ? '#000000' : '#04160f', k),
    trunk = dark ? '#2a241d' : '#54402b',
    ball = (r, x, y, z) => new IcosahedronGeometry(r, 0).translate(x, y, z)
  const fronds = Array.from({ length: 7 }, (_, i) =>
    new ConeGeometry(0.06, 0.44, 3)
      .translate(0, 0.22, 0)
      .rotateZ(-1.95)
      .rotateY((i / 7) * Math.PI * 2)
      .translate(0.06, 0.88, 0),
  )
  return {
    tree: build([
      [new CylinderGeometry(0.03, 0.05, 0.4, 5).translate(0, 0.2, 0), trunk],
      [ball(0.27, 0, 0.6, 0), leaf(0.42)],
      [ball(0.2, 0.17, 0.5, 0.08), leaf(0.3)],
      [ball(0.2, -0.16, 0.52, 0.04), leaf(0.52)],
      [ball(0.18, 0.03, 0.82, 0), leaf(0.24)],
    ]),
    palm: build([
      [new CylinderGeometry(0.02, 0.04, 0.5, 5).rotateZ(-0.05).translate(0.01, 0.25, 0), trunk],
      [new CylinderGeometry(0.018, 0.022, 0.45, 5).rotateZ(-0.12).translate(0.04, 0.67, 0), trunk],
      ...fronds.map((g, i) => [g, leaf(i % 2 ? 0.28 : 0.44)]),
    ]),
    pole: build([
      [new CylinderGeometry(0.012, 0.018, 1, 6).translate(0, 0.5, 0), '#8b9491'],
      [new BoxGeometry(0.34, 0.025, 0.025).translate(0, 0.9, 0), '#8b9491'],
      [new BoxGeometry(0.24, 0.025, 0.025).translate(0, 0.8, 0), '#8b9491'],
    ]),
  }
}
/** The whole road surface as one repeating strip of paint: kerbs, edge lines and centre dashes. */
function roadPaint(asphalt, dark) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const x = c.getContext('2d'),
    at = (share) => ((share + 0.545) / 1.09) * 512,
    bar = (l, r, y, h, fill) => {
      x.fillStyle = fill
      x.fillRect(at(l), y, at(r) - at(l), h)
    }
  bar(-0.545, 0.545, 0, 256, asphalt)
  // A little grain, so the surface is not flat.
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = i % 2 ? 'rgb(255 255 255 / 0.05)' : 'rgb(0 0 0 / 0.09)'
    x.fillRect((i * 197.3) % 512, (i * 89.7) % 256, 2, 3)
  }
  const white = dark ? '#c3c8c2' : '#f7f7f2'
  for (const [l, r] of [
    [-0.545, -0.5],
    [0.5, 0.545],
  ]) {
    bar(l, r, 0, 256, '#1b2022')
    bar(l, r, 0, 64, white)
    bar(l, r, 128, 64, white)
  }
  bar(-0.465, -0.44, 0, 256, white)
  bar(0.44, 0.465, 0, 256, white)
  bar(-0.016, 0.016, 0, 128, white)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapT = RepeatWrapping
  t.anisotropy = 8
  return t
}
/** Text drawn to a texture at the exact size it appears on screen, so it stays sharp. */
function textPlane(w, h, draw) {
  const k = Math.min(3, devicePixelRatio * 1.5),
    c = document.createElement('canvas')
  c.width = Math.ceil(w * k)
  c.height = Math.ceil(h * k)
  const x = c.getContext('2d')
  x.scale(k, k)
  draw(x)
  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return new Mesh(
    new PlaneGeometry(w, h).translate(0, h / 2, 0),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
}
const write = (x, t, px, py, size, weight, font, fill, align) => {
  x.font = `${weight} ${size}px ${font}`
  x.fillStyle = fill
  x.textAlign = align
  x.fillText(t, px, py)
}
function clear(group) {
  group.traverse((o) => {
    o.geometry?.dispose()
    for (const m of [o.material ?? []].flat()) {
      m.map?.dispose()
      m.dispose()
    }
  })
  group.clear()
}

export function createRoad(box, first, { onShow, onFail }) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  box.append(renderer.domElement)
  const scene = new Scene(),
    camera = new PerspectiveCamera(),
    world = new Group()
  scene.add(world)
  let now = first,
    moving = first.moving,
    seen = true,
    t = 0,
    parts = null,
    dirty = true
  const car = { y: 0 },
    sway = { x: 0 }

  function make({ W, stops, near }, intro) {
    const oldAt = parts?.at
    clear(world)
    const plan = planRoad(W, stops),
      { s } = plan,
      { H, top, zero, span, mid } = s,
      f = Math.max(420, W * 0.95),
      dark = document.documentElement.hasAttribute('data-theme-dark'),
      ground = css('ground'),
      sky = css('sky'),
      cap = css('cap')
    renderer.setSize(W, H)
    // The horizon sits where the plan's road would shrink to nothing. The view is shifted, not tilted,
    // so stones stay upright and their faces stay square to the reader.
    const n = 0.5
    camera.near = n
    camera.projectionMatrix.makePerspective(
      (-W / 2 / f) * n,
      (W / 2 / f) * n,
      (zero / f) * n,
      ((zero - H) / f) * n,
      n,
      5000,
    )
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    scene.background = new Color(sky)
    const depth = (y) => (f * EYE) / (y - zero)
    /** Puts something at a point on the plan. One unit inside it is then one px on screen. */
    const place = (o, x, y, size = 1) => {
      const z = depth(y)
      o.position.set(((x - W / 2) * z) / f, 0, -z)
      o.scale.setScalar((size * z) / f)
      return o
    }
    const lambert = (o) => new MeshLambertMaterial({ vertexColors: true, ...o })
    const ribbon = (from, to, l, r, lift, material, steps = 60) => {
      const pos = [],
        uv = [],
        index = []
      for (let i = 0; i <= steps; i++) {
        const y = from + ((to - from) * i) / steps,
          z = depth(y),
          v = Math.log((y - zero) / (H - zero)) / Math.log(0.8)
        for (const [e, u] of [
          [l, 0],
          [r, 1],
        ]) {
          pos.push(((mid(y) + e * span(y) - W / 2) * z) / f, lift, -z)
          uv.push(u, v)
        }
        if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2)
      }
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
      g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
      g.setIndex(index)
      const m = new Mesh(g, material)
      world.add(m)
      return m
    }
    const flat = (color, o) => new MeshBasicMaterial({ color, ...o })
    const shade = (x, y, w, k = 0.3) => {
      const m = place(
        new Mesh(
          new CircleGeometry(0.5, 20).rotateX(-Math.PI / 2),
          flat('#000', { transparent: true, opacity: k, depthWrite: false }),
        ),
        x,
        y,
        w,
      )
      m.scale.z *= 0.8
      m.position.y = 0.012
      m.renderOrder = 1
      world.add(m)
      return m
    }

    // Light
    world.add(new HemisphereLight(dark ? '#f0f0ea' : '#ffffff', dark ? '#1b2a2a' : '#b9c7ae', dark ? 2.3 : 2))
    world.add(new AmbientLight('#fff', dark ? 0.9 : 0.25))
    const sunlight = new DirectionalLight(dark ? '#f1f3ff' : '#fff6e6', dark ? 1.5 : 2)
    sunlight.position.set(-3, 5, 6)
    world.add(sunlight)

    // Sky, sun or moon, stars, hills
    const far = depth(top)
    const disc = new Mesh(new CircleGeometry(s.sun, 40), flat(dark ? '#f3ecd2' : cap))
    disc.scale.setScalar((far * 1.6) / f)
    disc.position.set(
      ((mid(top) + s.sun * 0.4 - W / 2) * far * 1.6) / f,
      EYE - ((top - s.sun * 0.35 - zero) * far * 1.6) / f,
      -far * 1.6,
    )
    world.add(disc)
    if (dark) {
      const stars = new BufferGeometry(),
        z = far * 1.8,
        list = Array.from({ length: Math.round(W / 14) }, (_, i) => [
          ((((i * 97.3) % W) - W / 2) * z) / f,
          EYE + ((zero - 3 - ((i * 41.7) % (top * 0.7))) * z) / f,
          -z,
        ]).flat()
      stars.setAttribute('position', new BufferAttribute(new Float32Array(list), 3))
      world.add(new Points(stars, new PointsMaterial({ color: '#fff', size: 1.6, sizeAttenuation: false })))
    }
    const ridge = (tall, seed, z, colour) => {
      const pos = [],
        step = W / 16,
        at = (px, up) => [((px - W / 2) * z) / f, EYE - ((top + 1 - up - zero) * z) / f]
      const peak = (i) => tall * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + seed)))
      for (let i = -3; i < 19; i++) {
        const [a, b, m] = [i * step, (i + 1) * step, (i + 0.5) * step],
          low = [m, peak(i) * 0.25]
        const tri = (...p) => p.forEach(([px, up, near2]) => pos.push(...at(px, up), -z + (near2 ? z * 0.04 : 0)))
        tri([a, 0, 1], [...low, 1], [a, peak(i)])
        tri([a, 0, 1], [b, 0, 1], [...low, 1])
        tri([b, 0, 1], [b, peak(i + 1)], [...low, 1])
        tri([a, peak(i)], [...low, 1], [b, peak(i + 1)])
      }
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
      g.computeVertexNormals()
      world.add(new Mesh(g, new MeshLambertMaterial({ color: colour })))
    }
    ridge(s.wide ? 46 : 27, 1.4, far * 1.3, mix(ground, sky, 0.6))
    ridge(s.wide ? 26 : 15, 4.2, far * 1.12, mix(ground, sky, 0.26))

    // Land and road
    const land = new Mesh(new PlaneGeometry(far * 8, far * 1.13).rotateX(-Math.PI / 2), flat(ground))
    land.position.set(0, -0.03, (-far * 1.13) / 2 + 0.01)
    world.add(land)
    const field = flat(mix(ground, '#ffffff', 0.09))
    ribbon(H + 30, top, -2.6, -1.75, -0.015, field)
    ribbon(H + 30, top, 1.6, 2.3, -0.015, field)
    const paint = roadPaint(css('asphalt'), dark)
    ribbon(H + 30, top, -0.545, 0.545, 0, flat('#fff', { map: paint }), 90)

    // Yellow for what is covered
    const marks = plan.parts.map((p) => {
      if (plan.parts.length > 1)
        ribbon(
          p.b + span(p.b) * 0.012,
          p.b - span(p.b) * 0.012,
          -0.44,
          0.44,
          0.006,
          flat('#fff', { transparent: true, opacity: 0.5 }),
          2,
        )
      const base = ribbon(p.a, p.b, -0.07, 0.07, 0.008, flat(css('asphalt'))),
        line = ribbon(p.a, p.b, -0.045, 0.045, 0.012, flat(cap)),
        set = (v) => {
          for (const m of [base, line]) m.geometry.setDrawRange(0, Math.round(v * 60) * 6)
        }
      set(intro ? 0 : p.value)
      return { set, value: p.value }
    })

    // Verge
    const shapes = plants(ground, dark),
      leafy = lambert()
    const verge = PLANTS.map((p) => {
      const m = new Mesh(shapes[p.kind], leafy)
      m.rotation.y = p.kind === 'pole' ? 0 : p.n * 2.3
      world.add(m)
      return { m, p, k: 0 }
    })
    const dress = (time) => {
      paint.offset.y = -(time % 1)
      for (const v of verge) {
        const { m, p } = v
        const y = s.step(p.n - (time % 8))
        const x = mid(y) + p.off * span(y),
          tall = span(y) * (p.kind === 'pole' ? 0.66 : 0.6),
          show = y > top + 3 && y < H + 130 && plan.clearOf(x, y, tall)
        // Shrinks away before reaching a stone, instead of blinking out.
        v.k = time === v.t ? (show ? 1 : 0) : v.k + ((show ? 1 : 0) - v.k) * 0.14
        v.t = time
        m.visible = v.k > 0.03 && y > top + 1
        if (m.visible) place(m, x, y, tall * v.k)
      }
    }

    // Stones
    const rise = []
    const stone = ({ x, y, w, h }, words) => {
      const g = place(new Group(), x + w / 2, y),
        white = css('stone')
      g.add(
        new Mesh(
          build([
            [slab(arch(w, h), w * 0.34), white],
            [slab(arch(w * 1.03, h * 1.012, h * 0.7), w * 0.36).translate(0, 0, w * 0.01), cap],
          ]),
          lambert(),
        ),
      )
      const face = textPlane(w, h, words)
      face.position.z = w * 0.03
      g.add(face)
      world.add(g)
      rise.push(g)
      shade(x + w * 0.62, y - 1, w * 1.35)
    }
    const ink = css('stone-ink')
    for (const p of [...plan.stones].reverse()) {
      stone(p, (c) => write(c, p.days, p.w / 2, p.h * 0.85, p.kmSize, 800, HEAD, ink, 'center'))
      const wide = 230,
        label = textPlane(wide, 60, (c) => {
          const px = p.right ? 0 : wide,
            align = p.right ? 'left' : 'right'
          p.lines.forEach((l, i) =>
            write(c, l, px, 38 - (p.lines.length - 1 - i) * p.fs * 1.05, p.fs, 700, HEAD, '#fff', align),
          )
          write(c, p.note, px, 53, p.small, 400, BODY, '#fff', align)
        })
      // The label floats beside its stone, level with the number.
      const g = place(new Group(), p.tx + (p.right ? wide / 2 : -wide / 2), p.y)
      label.position.y = p.y - p.ty - 22
      label.material.depthTest = false
      label.renderOrder = 5
      g.add(label)
      world.add(g)
      rise.push(label)
    }
    stone(plan.big, (c) => {
      for (const l of bigText(near, plan.big.w, s.wide))
        write(c, l.t, plan.big.w / 2, plan.big.h - l.y, l.size, l.weight, l.font, ink, 'center')
    })

    // You
    const auto = new Group(),
      body = new Mesh(autoRickshaw(), lambert())
    auto.add(body)
    world.add(auto)
    const shadow = shade(0, plan.at, 1, 0.38)
    let beam = null
    if (dark) {
      beam = new Mesh(
        new CylinderGeometry(0.28, 1.5, 5, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0.35, -3.9),
        flat('#fff0b8', { transparent: true, opacity: 0.06, depthWrite: false }),
      )
      auto.add(beam)
    }
    const park = (y, time) => {
      const x = plan.carX(y),
        w = Math.max(12, span(y) * 0.3),
        a = depth(y),
        b = depth(y - 6)
      place(auto, x, y, w)
      // Face along the road.
      const ahead = ((plan.carX(y - 6) - W / 2) * b) / f
      auto.rotation.y = gsap.utils.clamp(-0.6, 0.6, Math.atan2(-(ahead - auto.position.x), b - a))
      place(shadow, x + w * 0.06, y - w * 0.16, w * 1.25)
      shadow.position.y = 0.014
      body.position.y = Math.abs(Math.sin(time * 9)) * 0.018
      body.rotation.z = Math.sin(time * 4.3) * 0.012
    }
    parts = { at: plan.at, H, dress, park, marks, rise }
    gsap.killTweensOf([car, sway])
    car.y = intro ? H + 70 : (oldAt ?? plan.at)
    if (car.y !== plan.at)
      gsap.to(car, { y: plan.at, duration: intro ? 2.1 : 1, delay: intro ? 0.35 : 0, ease: 'power3.out' })
    dirty = true
  }

  function arrive() {
    arrived = true
    const { rise, marks } = parts
    gsap.from(camera.position, { y: EYE * 1.9, z: 16, duration: 1.5, ease: 'power3.out' })
    rise.forEach((o, i) => {
      if (o.isMesh) gsap.from(o.material, { opacity: 0, duration: 0.4, delay: 0.5 + i * 0.07 })
      else gsap.from(o.scale, { y: 0.001, duration: 0.7, delay: 0.25 + i * 0.07, ease: 'back.out(1.6)' })
    })
    marks.forEach((m, i) => {
      const v = { v: 0 }
      gsap.to(v, { v: m.value, duration: 1.1, delay: 0.7 + i * 0.2, ease: 'power2.inOut', onUpdate: () => m.set(v.v) })
    })
  }

  // Drawing. Nothing is drawn while the road is off screen, or standing still with nothing changing.
  let shown = false,
    slow = 0
  const frame = (_, delta) => {
    if (!seen || document.hidden) return
    if (moving) t += Math.min(delta, 100) / 1500
    if (!moving && !dirty && !gsap.isTweening(car) && !gsap.isTweening(sway) && !gsap.isTweening(camera.position))
      return
    dirty = false
    parts.dress(t)
    parts.park(car.y, t)
    camera.position.x = sway.x
    renderer.render(scene, camera)
    if (!shown) {
      shown = true
      onShow()
    }
    // A device that cannot keep up first gets fewer pixels, then goes back to the drawing.
    if (moving) slow = delta > 45 ? slow + 1 : Math.max(0, slow - 1)
    if (slow > 45) {
      slow = 0
      if (renderer.getPixelRatio() > 1) renderer.setPixelRatio(1)
      else onFail()
    }
  }
  camera.position.set(0, EYE, 0)
  make(first, moving && !arrived)
  if (moving && !arrived) arrive()
  gsap.ticker.add(frame)

  const watch = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting
    dirty = true
  })
  watch.observe(box)
  // A theme change repaints the whole world.
  const repaint = new MutationObserver(() => make(now, false))
  repaint.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
  const lean = gsap.quickTo(sway, 'x', { duration: 0.8, ease: 'power2.out' }),
    host = box.parentElement
  const point = (e) => {
    if (e.pointerType === 'mouse' && moving) lean((e.offsetX / host.clientWidth - 0.5) * 1.1)
  }
  const rest = () => lean(0)
  host.addEventListener('pointermove', point)
  host.addEventListener('pointerleave', rest)
  renderer.domElement.addEventListener('webglcontextlost', onFail)

  return {
    update(next) {
      now = next
      make(next, false)
    },
    drive(on) {
      moving = on
      dirty = true
    },
    destroy() {
      gsap.ticker.remove(frame)
      gsap.killTweensOf([car, sway, camera.position])
      watch.disconnect()
      repaint.disconnect()
      host.removeEventListener('pointermove', point)
      host.removeEventListener('pointerleave', rest)
      renderer.domElement.removeEventListener('webglcontextlost', onFail)
      clear(world)
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
