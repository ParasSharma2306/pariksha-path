import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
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
import gsap from 'gsap'
import { apron, build, bus, hatchback, lorry, plants, rickshaw, slab, arch } from './road-models'
import { BODY, FIELD_STEPS, HEAD, PLANTS, bigText, planRoad, slide } from './road-plan'
import { goalSpot } from './road-goal'

/** Height of the camera. Everything is worked back from the flat plan, so both versions line up. */
const EYE = 8
let arrived = false

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim()
const mix = (a, b, k) => new Color(a).lerp(new Color(b), k)
/** A fixed scatter of numbers from 0 to 1, so the scene is the same every time. */
const dice = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'))
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}
const glowTexture = () =>
  canvasTexture(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgb(255 255 255 / 1)')
    g.addColorStop(0.25, 'rgb(255 255 255 / 0.5)')
    g.addColorStop(0.55, 'rgb(255 255 255 / 0.14)')
    g.addColorStop(1, 'rgb(255 255 255 / 0)')
    x.fillStyle = g
    x.fillRect(0, 0, 128, 128)
  })

/** The whole road surface as one repeating strip of paint: kerbs, edge lines and centre dashes. */
function roadPaint(asphalt, dark) {
  const at = (share) => ((share + 0.545) / 1.09) * 512
  const t = canvasTexture(512, 512, (x) => {
    const bar = (l, r, y, h, fill) => {
      x.fillStyle = fill
      x.fillRect(at(l), y, at(r) - at(l), h)
    }
    bar(-0.545, 0.545, 0, 512, asphalt)
    // Four wheel tracks, polished a little darker.
    for (const c of [-0.33, -0.14, 0.14, 0.33]) bar(c - 0.035, c + 0.035, 0, 512, 'rgb(0 0 0 / 0.13)')
    for (let i = 0; i < 5200; i++) {
      x.fillStyle = i % 2 ? 'rgb(255 255 255 / 0.055)' : 'rgb(0 0 0 / 0.1)'
      x.fillRect(dice(i) * 512, dice(i + 0.5) * 512, 2, 3)
    }
    const white = dark ? '#c3c8c2' : '#f7f7f2'
    for (const [l, r] of [
      [-0.545, -0.5],
      [0.5, 0.545],
    ]) {
      bar(l, r, 0, 512, '#1b2022')
      bar(l, r, 0, 128, white)
      bar(l, r, 256, 128, white)
    }
    bar(-0.465, -0.44, 0, 512, white)
    bar(0.44, 0.465, 0, 512, white)
    bar(-0.016, 0.016, 0, 256, white)
  })
  t.wrapT = RepeatWrapping
  t.anisotropy = 8
  return t
}
/** Farmland beside the road, seen from above. Left is the edge of the road. It repeats every four steps. */
function fieldPaint(ground, cap, strength) {
  const tint = (c, k) => mix(ground, c, k * strength).getStyle(),
    S = 1024
  const crops = [
    [tint('#ffffff', 0.1), tint('#ffffff', 0.17)],
    [tint(cap, 0.42), tint(cap, 0.24)],
    [tint('#000000', 0.16), tint('#000000', 0.05)],
    [tint('#9ad86c', 0.34), tint('#9ad86c', 0.2)],
    [tint('#c79a5c', 0.34), tint('#c79a5c', 0.22)],
  ]
  const t = canvasTexture(S, S, (x) => {
    x.fillStyle = new Color(ground).getStyle()
    x.fillRect(0, 0, S, S)
    const cols = [0.1, 0.36, 0.66, 0.97]
    cols.slice(1).forEach((r, c) => {
      const l = cols[c],
        cuts = [0, 0.24 + dice(c) * 0.08, 0.5 + dice(c + 5) * 0.06, 0.74 + dice(c + 9) * 0.08, 1]
      cuts.slice(1).forEach((b, n) => {
        const [fill, row] = crops[(c * 2 + n * 3) % crops.length],
          box = [l * S + 7, cuts[n] * S + 7, (r - l) * S - 14, (b - cuts[n]) * S - 14]
        x.save()
        x.beginPath()
        x.rect(...box)
        x.clip()
        x.fillStyle = fill
        x.fillRect(...box)
        x.fillStyle = row
        const across = (c + n) % 2
        for (let k = 0; k < 90; k++)
          if (across) x.fillRect(box[0], box[1] + k * 15, box[2], 6)
          else x.fillRect(box[0] + k * 13, box[1], 5, box[3])
        x.restore()
      })
    })
    // A dusty shoulder with a ragged edge, then grass.
    for (let y = 0; y < S; y += 6) {
      x.fillStyle = tint('#d9b581', 0.4 + dice(y) * 0.1)
      x.fillRect(0, y, 34 + dice(y + 3) * 26, 6)
    }
    for (let i = 0; i < 6000; i++) {
      x.fillStyle = i % 3 ? 'rgb(0 0 0 / 0.07)' : 'rgb(255 255 255 / 0.06)'
      x.fillRect(dice(i + 0.2) * S, dice(i + 0.7) * S, 4, 7)
    }
  })
  t.wrapT = RepeatWrapping
  t.repeat.y = 1 / FIELD_STEPS
  t.anisotropy = 8
  return t
}
/** Text drawn to a texture at the exact size it appears on screen, so it stays sharp. */
function textPlane(w, h, draw) {
  const k = Math.min(3, devicePixelRatio * 1.5)
  const map = canvasTexture(Math.ceil(w * k), Math.ceil(h * k), (x) => {
    x.scale(k, k)
    draw(x)
  })
  map.anisotropy = 4
  return new Mesh(
    new PlaneGeometry(w, h).translate(0, h / 2, 0),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }),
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
    if (o.isInstancedMesh) o.dispose()
    for (const m of [o.material ?? []].flat()) {
      m.map?.dispose()
      m.dispose()
    }
  })
  group.clear()
}
/** Small growth for the 3D road only: grass and flowers by the kerb, bushes and rocks further out. */
const SMALL = Array.from({ length: 230 }, (_, i) => {
  const kind = ['grass', 'flower', 'grass', 'bush', 'grass', 'rock', 'flower'][i % 7],
    side = i % 2 ? 1 : -1,
    out = kind === 'bush' ? 0.9 + dice(i) * 3.4 : kind === 'rock' ? 0.68 + dice(i) * 1.6 : 0.62 + dice(i) ** 2 * 1.9
  return { n: -8 + (i / 230) * 32, off: side * out, kind, size: 0.75 + dice(i + 40) * 0.6 }
})
const TALL = { tree: 0.62, palm: 0.68, pole: 0.7, bush: 0.17, grass: 0.075, flower: 0.085, rock: 0.07 }

export function createRoad(box, first, { onShow, onFail }) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  box.append(renderer.domElement)
  const scene = new Scene(),
    camera = new PerspectiveCamera(),
    world = new Group(),
    hand = new Object3D()
  scene.add(world)
  let now = first,
    moving = first.moving,
    seen = true,
    t = 0,
    parts = null,
    dirty = true
  const car = { y: 0 },
    sway = { x: 0 },
    goal = { v: first.goal ?? 0 }

  function make({ W, stops, near, view }, intro) {
    const oldAt = parts?.at
    clear(world)
    const plan = planRoad(W, stops, view),
      { s } = plan,
      { H, top, zero, span, mid } = s,
      f = Math.max(420, W * 0.95),
      dark = document.documentElement.hasAttribute('data-theme-dark'),
      weather = document.documentElement.dataset.weather,
      plain = weather === 'none',
      ground = css('ground'),
      sky = css('sky'),
      high = css('high'),
      cap = css('cap'),
      glow = glowTexture()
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
      9000,
    )
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    const depth = (y) => (f * EYE) / (y - zero),
      far = depth(top),
      haze = mix(sky, ground, plain ? 1 : 0.32)
    scene.background = new Color(sky)
    scene.fog = plain ? null : new Fog(haze, far * 0.16, far * 1.35)
    /** Puts something at a point on the plan. One unit inside it is then one px on screen. */
    const place = (o, x, y, size = 1) => {
      const z = depth(y)
      o.position.set(((x - W / 2) * z) / f, 0, -z)
      o.scale.setScalar((size * z) / f)
      return o
    }
    /** The same for things in the air, which are given a distance instead. */
    const hang = (o, x, y, z, size = 1) => {
      o.position.set(((x - W / 2) * z) / f, EYE - ((y - zero) * z) / f, -z)
      o.scale.setScalar((size * z) / f)
      return o
    }
    const lambert = (o) => new MeshLambertMaterial({ vertexColors: true, ...o }),
      flat = (color, o) => new MeshBasicMaterial({ color, ...o }),
      halo = (color, opacity, add = dark) =>
        flat(color, {
          map: glow,
          transparent: true,
          opacity,
          depthWrite: false,
          fog: false,
          ...(add && { blending: AdditiveBlending }),
        })
    const ribbon = (from, to, l, r, lift, material, steps = 60, cols = 1) => {
      const pos = [],
        uv = [],
        index = []
      for (let i = 0; i <= steps; i++) {
        const y = from + ((to - from) * i) / steps,
          z = depth(y),
          v = Math.log((y - zero) / (H - zero)) / Math.log(0.8)
        for (let c = 0; c <= cols; c++) {
          const e = l + ((r - l) * c) / cols
          pos.push(((mid(y) + e * span(y) - W / 2) * z) / f, lift, -z)
          uv.push(c / cols, v)
          if (i && c) {
            const p = i * (cols + 1) + c,
              q = p - cols - 1
            index.push(q - 1, q, p - 1, q, p, p - 1)
          }
        }
      }
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
      g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
      if (r < l) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]]
      g.setIndex(index)
      const m = new Mesh(g, material)
      world.add(m)
      return m
    }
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
    world.add(new HemisphereLight(dark ? '#f0f0ea' : '#ffffff', dark ? '#1b2a2a' : '#b9c7ae', dark ? 2.1 : 2))
    world.add(new AmbientLight('#fff', dark ? 0.8 : 0.3))
    const sunlight = new DirectionalLight(dark ? '#dfe7ff' : '#fff2d8', dark ? 1.5 : 2.2)
    sunlight.position.set(-3, 5, 6)
    world.add(sunlight)

    // Sky: deep at the top, light at the horizon
    const dome = new BufferGeometry(),
      rows = [
        [-H * 3, high],
        [0, high],
        [top * 0.55, mix(high, sky, 0.6)],
        [top + 1, sky],
        [H * 2, sky],
      ],
      z0 = far * 2.4
    const pts = [],
      tints = []
    rows.slice(1).forEach(([y, c], i) => {
      const [y1, c1] = rows[i],
        at = (px, py) => [((px - W / 2) * z0) / f, EYE - ((py - zero) * z0) / f, -z0]
      for (const [px, py, col] of [
        [-W, y1, c1],
        [-W, y, c],
        [W * 2, y1, c1],
        [W * 2, y1, c1],
        [-W, y, c],
        [W * 2, y, c],
      ]) {
        pts.push(...at(px, py))
        tints.push(...new Color(col).toArray())
      }
    })
    dome.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3))
    dome.setAttribute('color', new BufferAttribute(new Float32Array(tints), 3))
    world.add(new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, fog: false })))

    // Sun or moon, sitting on the far hills
    const sx = mid(top) + s.sun * 0.4,
      sy = top - s.sun * (view ? 0.9 : 0.35)
    if (!plain) {
      const aura = new Mesh(new PlaneGeometry(1, 1), halo(dark ? '#bfd3e6' : '#fff3cf', dark ? 0.5 : 0.95))
      world.add(hang(aura, sx, sy, far * 1.7, s.sun * 7))
    }
    const disc = new Mesh(
      new CircleGeometry(1, 48),
      flat(weather === 'fireflies' ? '#ffb36b' : dark ? '#f3ecd2' : cap, { fog: false }),
    )
    world.add(hang(disc, sx, sy, far * 1.65, s.sun))

    // Hills, paler with distance
    const ridge = (tall, seed, z, k) => {
      const pos = [],
        col = [],
        step = W / 26,
        // High contrast has a black sky, so its hills are grey to stay visible.
        base = plain ? mix('#000000', '#ffffff', 0.34 - k * 0.3) : mix(ground, sky, k),
        tip = plain ? base : mix(ground, sky, Math.max(0, k - 0.16))
      const crest = (i) => {
        const x = i * step * (360 / W) * (s.wide ? 2.2 : 1)
        return (
          tall * (0.52 + 0.3 * Math.sin(x / 47 + seed) + 0.18 * Math.sin(x / 17 + seed * 3) + dice(i + seed) * 0.12)
        )
      }
      const at = (i, r) => {
        const up = crest(i) * [0, 0.5, 1][r],
          px = (i + (r === 1 ? 0.5 : 0)) * step,
          d = z * (1 - [0.07, 0.04, 0][r])
        return [[((px - W / 2) * d) / f, EYE - ((top + 1 - up - zero) * d) / f, -d], up / tall]
      }
      const tri = (...list) => {
        for (const [p, h] of list) {
          pos.push(...p)
          col.push(...base.clone().lerp(tip, h).toArray())
        }
      }
      for (let i = -8; i < 34; i++)
        for (const r of [0, 1]) {
          tri(at(i, r), at(i + 1, r), at(i, r + 1))
          tri(at(i + 1, r), at(i + 1, r + 1), at(i, r + 1))
        }
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
      g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
      g.computeVertexNormals()
      world.add(new Mesh(g, lambert({ fog: false })))
    }
    const rise0 = Math.min(1.7, top / (s.wide ? 74 : 44))
    ridge((s.wide ? 50 : 30) * rise0, 1.4, far * 1.5, 0.74)
    ridge((s.wide ? 34 : 20) * rise0, 3.1, far * 1.3, 0.54)
    ridge((s.wide ? 19 : 11) * rise0, 4.6, far * 1.14, 0.34)

    // Land and road
    const land = new Mesh(new PlaneGeometry(far * 9, far * 1.15).rotateX(-Math.PI / 2), flat(ground))
    land.position.set(0, -0.05, (-far * 1.15) / 2 + 0.01)
    world.add(land)
    const fields = fieldPaint(ground, cap, plain ? 0.2 : dark ? 0.62 : 1),
      soil = flat('#fff', { map: fields })
    for (const side of [-1, 1]) ribbon(H + 60, top, 0.5 * side, 5.2 * side, -0.02, soil, 70, 6)
    const paint = roadPaint(css('asphalt'), dark)
    ribbon(H + 60, top, -0.545, 0.545, 0, flat('#fff', { map: paint }), 90, 2)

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
        line = ribbon(p.a, p.b, -0.045, 0.045, 0.012, flat(cap, { fog: false })),
        set = (v) => {
          for (const m of [base, line]) m.geometry.setDrawRange(0, Math.round(v * 60) * 6)
        }
      set(intro ? 0 : p.value)
      return { set, value: p.value }
    })

    // Everything that grows or stands beside the road, one draw for each kind
    const shapes = plants(ground, cap, dark, mix),
      leafy = lambert(),
      crowd = [...PLANTS.map((p, i) => ({ ...p, size: 0.86 + dice(i) * 0.3 })), ...(plain ? [] : SMALL)]
    const beds = Object.keys(shapes).map((kind) => {
      const list = crowd.filter((p) => p.kind === kind).map((p, i) => ({ p, k: 0, turn: dice(i) * 6.3 }))
      const add = (geo, mat, order = 0) => {
        const m = new InstancedMesh(geo, mat, list.length)
        m.frustumCulled = false
        m.renderOrder = order
        world.add(m)
        return m
      }
      const meshes = [add(shapes[kind], leafy)]
      if (['tree', 'palm', 'bush'].includes(kind) && !plain)
        meshes.push(add(apron(), flat('#000', { transparent: true, opacity: 0.2, depthWrite: false }), 1))
      // At night the poles are street lights.
      if (kind === 'pole' && dark && !plain) {
        const lamp = halo('#ffd98a', 0.9)
        lamp.side = DoubleSide
        meshes.push(add(new PlaneGeometry(0.8, 0.8).translate(0.17, 0.92, 0), lamp, 3))
      }
      return { kind, list, meshes }
    })
    const none = new Object3D()
    none.scale.setScalar(0)
    none.updateMatrix()
    const grow = (time) => {
      for (const { kind, list, meshes } of beds) {
        list.forEach((v, i) => {
          const { p } = v,
            y = s.step(p.n - (time % 8)),
            x = mid(y) + p.off * span(y),
            tall = span(y) * TALL[kind] * p.size,
            show = y > top + 3 && y < H + 160 && plan.clearOf(x, y, tall)
          // Shrinks away before reaching a stone, instead of blinking out.
          v.k = time === v.t || v.t === undefined ? (show ? 1 : 0) : v.k + ((show ? 1 : 0) - v.k) * 0.14
          v.t = time
          const m = v.k > 0.03 && y > top + 1 ? hand : none
          if (m === hand) {
            place(hand, x, y, tall * v.k)
            hand.rotation.set(0, kind === 'pole' ? (p.off > 0 ? Math.PI : 0) : v.turn, 0)
            // Leaves lean with the wind.
            if (kind !== 'pole' && kind !== 'rock') hand.rotation.z = Math.sin(time * 2.2 + v.turn) * 0.035
            hand.updateMatrix()
          }
          for (const mesh of meshes) mesh.setMatrixAt(i, m.matrix)
        })
        for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
      }
    }

    // Lorries, buses and cars coming the other way
    const traffic = plain
      ? []
      : [lorry(), bus(), hatchback()].map((geo, i) => {
          const g = new Group()
          g.add(new Mesh(geo, lambert()))
          const under = new Mesh(apron(), flat('#000', { transparent: true, opacity: 0.32, depthWrite: false }))
          under.scale.set(1.5, 1, 2.6)
          under.position.set(0.1, 0.012, -0.8)
          under.renderOrder = 1
          g.add(under)
          if (dark)
            for (const e of [-0.34, 0.34]) {
              const lamp = new Mesh(new PlaneGeometry(0.8, 0.8), halo('#fff0c0', 0.9))
              lamp.position.set(e, 0.44, 0.08)
              g.add(lamp)
            }
          g.visible = false
          world.add(g)
          return { g, n: 12, wait: [900, 8200, 4600][i], pace: [1.5, 1.7, 2.2][i], size: [0.38, 0.38, 0.33][i] }
        })
    const flow = (ms) => {
      for (const v of traffic) {
        if (v.wait > 0) {
          v.wait -= ms
          continue
        }
        v.n -= (ms / 1500) * v.pace
        const y = s.step(v.n)
        v.g.visible = y > top + 3
        if (v.g.visible) {
          const x = mid(y) + span(y) * 0.235,
            b = y - 6
          place(v.g, x, y, span(y) * v.size)
          const ax = ((mid(b) + span(b) * 0.235 - W / 2) * depth(b)) / f
          v.g.rotation.y = gsap.utils.clamp(-0.7, 0.7, Math.atan2(-(ax - v.g.position.x), depth(b) - depth(y)))
        }
        if (v.n < -4) {
          v.n = 13
          v.wait = 5000 + dice(t * 7 + v.pace) * 9000
          v.g.visible = false
        }
      }
    }

    // Stones and their signs
    const rise = [],
      post = flat(dark ? '#8f9896' : '#c9d0cd', { fog: false }),
      signs = mix(ground, '#000000', 0.18).getStyle()
    const pillar = (w, h) => {
      const g = new Group()
      g.add(
        new Mesh(
          build([
            [slab(arch(w, h), w * 0.34), css('stone')],
            [slab(arch(w * 1.03, h * 1.012, h * 0.7), w * 0.36).translate(0, 0, w * 0.01), cap],
          ]),
          lambert({ fog: false }),
        ),
      )
      return g
    }
    const stone = ({ x, y, w, h }, words) => {
      const g = place(pillar(w, h), x + w / 2, y),
        face = textPlane(w, h, words)
      face.position.z = w * 0.03
      g.add(face)
      world.add(g)
      rise.push(g)
      shade(x + w * 0.62, y - 1, w * 1.35)
    }
    const ink = css('stone-ink')
    for (const p of [...plan.stones].reverse()) {
      stone(p, (c) => write(c, p.days, p.w / 2, p.h * 0.85, p.kmSize, 800, HEAD, ink, 'center'))
      const { x, y, w, h } = p.plate,
        up = p.y - y - h,
        g = place(new Group(), x + w / 2, p.y)
      const legs = new Mesh(new BoxGeometry(2.2, up + h * 0.6, 2).translate(0, (up + h * 0.6) / 2, -2), post)
      const label = textPlane(w, h, (c) => {
        c.fillStyle = signs
        c.beginPath()
        c.roundRect(0, 0, w, h, 4)
        c.fill()
        c.strokeStyle = 'rgb(255 255 255 / 0.9)'
        c.lineWidth = 1.2
        c.beginPath()
        c.roundRect(1.6, 1.6, w - 3.2, h - 3.2, 2.8)
        c.stroke()
        const at = p.right ? 6 : w - 6,
          align = p.right ? 'left' : 'right'
        p.lines.forEach((l, i) =>
          write(c, l, at, p.ty - y - (p.lines.length - 1 - i) * p.fs * 1.05, p.fs, 700, HEAD, '#fff', align),
        )
        write(c, p.note, at, p.ty + 15 - y, p.small, 400, BODY, '#fff', align)
      })
      label.position.y = up
      label.material.depthTest = false
      label.renderOrder = 5
      g.add(legs, label)
      world.add(g)
      rise.push(g)
    }
    if (plan.big)
      stone(plan.big, (c) => {
        for (const l of bigText(near, plan.big.w, s.wide))
          write(c, l.t, plan.big.w / 2, plan.big.h - l.y, l.size, l.weight, l.font, ink, 'center')
      })
    // The stone at the end of a focus session
    let last = null
    if (now.goal !== undefined) {
      last = pillar(100, 116)
      const face = textPlane(100, 116, (c) => {
        write(c, view.words[0], 50, 84, 50, 800, HEAD, ink, 'center')
        write(c, view.words[1], 50, 104, 16, 700, HEAD, ink, 'center')
      })
      face.position.z = 3
      last.add(face)
      world.add(last)
    }

    // You
    const auto = new Group(),
      body = new Mesh(rickshaw(), lambert({ fog: false }))
    auto.add(body)
    world.add(auto)
    const shadow = shade(0, plan.at, 1, 0.38)
    if (dark && !plain) {
      // Headlight on the road, and tail lights
      const pool = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), halo('#ffeab0', 0.62))
      pool.scale.set(2.3, 1, 7)
      pool.position.set(0.1, 0.03, -4.4)
      pool.renderOrder = 2
      auto.add(pool)
      for (const e of [-0.37, 0.37]) {
        const lamp = new Mesh(new PlaneGeometry(0.5, 0.5), halo('#ff4a35', 0.8))
        lamp.position.set(e, 0.37, 0.06)
        body.add(lamp)
      }
    }
    const park = (y, time) => {
      // In the open view it wanders a little inside its lane.
      const lane = (at) => plan.carX(at) + (view ? Math.sin(time * 0.5) * span(at) * 0.03 : 0),
        x = lane(y),
        w = Math.max(12, span(y) * 0.3),
        a = depth(y),
        b = depth(y - 14)
      place(auto, x, y, w)
      // Face along the road.
      const ahead = ((lane(y - 14) - W / 2) * b) / f
      auto.rotation.y = gsap.utils.clamp(-0.6, 0.6, Math.atan2(-(ahead - auto.position.x), b - a))
      place(shadow, x + w * 0.06, y - w * 0.16, w * 1.25)
      shadow.position.y = 0.014
      body.position.y = Math.abs(Math.sin(time * 9)) * 0.018
      body.rotation.z = Math.sin(time * 4.3) * 0.012
      if (last) {
        const g = goalSpot(s, goal.v)
        place(last, g.x, g.y, g.w / 100)
      }
    }

    const air = sceneAir({
      weather,
      W,
      H,
      top,
      far,
      wide: s.wide,
      view,
      sky,
      high,
      world,
      hang,
      halo,
      lambert,
      f,
      zero,
    })
    parts = {
      ...{ at: plan.at, H, park, marks, rise },
      dress(time, ms) {
        const moved = slide(time)
        paint.offset.y = moved.paint
        fields.offset.y = moved.fields
        grow(time)
        flow(ms)
        air(time, ms)
      },
    }
    gsap.killTweensOf([car, sway])
    car.y = intro ? H + 70 : view ? plan.at : (oldAt ?? plan.at)
    if (car.y !== plan.at)
      gsap.to(car, { y: plan.at, duration: intro ? 2.1 : 1, delay: intro ? 0.35 : 0, ease: 'power3.out' })
    dirty = true
  }

  /** What is in the sky and the air. Each theme has its own weather. */
  function sceneAir({ weather, W, H, top, far, wide, view, sky, high, world, hang, halo, lambert, f, zero }) {
    const jobs = [],
      scale = Math.min(view ? 2.2 : 1.5, top / 80 + 0.25)
    if (['birds', 'rain', 'petals', 'fireflies'].includes(weather)) {
      const colour =
        { rain: mix(sky, '#73879a', 0.35), fireflies: mix(sky, high, 0.3) }[weather] ?? new Color('#ffffff')
      const puffs = [
        [0, 0, 15],
        [17, -3, 12],
        [-16, -4, 11],
        [6, 8, 11],
        [30, -5, 7],
        [-28, -6, 7],
      ]
      const geo = build(
        puffs.map(([x, y, r]) => [new IcosahedronGeometry(r, 1).scale(1.25, 0.72, 0.6).translate(x, y, 0), colour]),
      )
      const mat = lambert({ fog: false, transparent: true, opacity: weather === 'fireflies' ? 0.55 : 0.94 })
      const count = weather === 'rain' ? 9 : wide ? 6 : 4
      for (let i = 0; i < count; i++) {
        const m = new Mesh(geo, mat),
          size = scale * (0.55 + dice(i) * 0.75),
          y = top * (weather === 'rain' ? 0.04 + dice(i + 3) * 0.32 : 0.12 + dice(i + 3) * 0.42),
          pace = 2 + dice(i + 8) * 4
        world.add(m)
        let x = W * ((i + 0.3 + dice(i + 5) * 0.5) / count)
        jobs.push((_, ms) => {
          x += (ms / 1000) * pace
          if (x > W + 60 * size) x = -60 * size
          hang(m, x, y, far * 1.58, size)
        })
      }
    }
    if (['birds', 'petals'].includes(weather)) {
      // A loose flock that crosses the sky now and then
      const flock = [0, 1, 2, 3, 4, 5].map((i) => [i * -13 + dice(i) * 5, Math.abs(i - 2) * 5 + dice(i + 2) * 4, i])
      const g = new BufferGeometry(),
        pos = new Float32Array(flock.length * 18)
      g.setAttribute('position', new BufferAttribute(pos, 3))
      const m = new Mesh(g, new MeshBasicMaterial({ color: mix(high, '#101820', 0.75), side: 2, fog: false }))
      m.frustumCulled = false
      world.add(m)
      let x = W * 0.3
      jobs.push((time, ms) => {
        x += (ms / 1000) * 26 * scale
        if (x > W * 2.2) x = -30
        flock.forEach(([bx, by, i], k) => {
          const flap = Math.sin(time * 13 + i * 1.7) * 2.6
          pos.set(
            [
              ...[bx - 0.6, by, 0, bx + 1.6, by, 0, bx - 4.8, by + flap, 0],
              ...[bx - 0.6, by, 0, bx + 1.6, by, 0, bx + 4.6, by + flap, 0],
            ],
            k * 18,
          )
        })
        g.attributes.position.needsUpdate = true
        hang(m, x, top * (view ? 0.42 : 0.3) + Math.sin(time * 0.6) * 3, far * 1.52, scale * 0.75)
      })
    }
    if (weather === 'stars' || weather === 'fireflies') {
      for (const g of [0, 1, 2]) {
        const list = Array.from({ length: Math.round((W * top) / (g ? 2600 : 1500)) + 8 }, (_, i) => {
          const k = i * 3 + g + 0.5,
            z = far * 2.2
          return [
            ((dice(k) * W * 1.2 - W * 0.6) * z) / f,
            EYE - ((dice(k + 0.3) ** 1.4 * top * 0.8 - zero) * z) / f,
            -z,
          ]
        }).flat()
        const geo = new BufferGeometry()
        geo.setAttribute('position', new BufferAttribute(new Float32Array(list), 3))
        const mat = new PointsMaterial({
          ...{ color: '#fff', size: g ? 2.1 : 1.3, sizeAttenuation: false, transparent: true, fog: false },
        })
        world.add(new Points(geo, mat))
        jobs.push((time) => {
          mat.opacity = g ? 0.55 + 0.45 * Math.sin(time * 2.4 + g * 2.6) : 0.75
        })
      }
      // A shooting star, every so often
      const streak = new Mesh(new PlaneGeometry(46, 1.3).translate(-23, 0, 0), halo('#ffffff', 0))
      world.add(streak)
      let clock = 2.4
      jobs.push((_, ms) => {
        clock += ms / 1000
        const k = (clock % 11) / 0.7
        streak.material.opacity = k < 1 ? Math.sin(k * Math.PI) : 0
        const turn = Math.floor(clock / 11)
        hang(streak, W * (0.12 + dice(turn) * 0.4) + k * 120, top * (0.1 + dice(turn + 4) * 0.2) + k * 34, far * 2.1, 1)
        streak.rotation.z = -0.28
      })
    }
    if (weather === 'rain') {
      const drops = Array.from({ length: Math.round((W * H) / 900) }, (_, i) => ({
          x: dice(i) * W * 1.1,
          y: dice(i + 0.4) * H,
          z: 4 + dice(i + 0.8) ** 2 * 40,
        })),
        pos = new Float32Array(drops.length * 6),
        g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(pos, 3))
      const m = new LineSegments(
        g,
        new LineBasicMaterial({ color: '#eef5fa', transparent: true, opacity: 0.42, fog: false }),
      )
      m.frustumCulled = false
      m.renderOrder = 6
      world.add(m)
      const at = (x, y, z) => [((x - W / 2) * z) / f, EYE - ((y - zero) * z) / f, -z]
      jobs.push((_, ms) => {
        drops.forEach((d, i) => {
          const near = 1.2 - d.z / 60
          d.y += (ms / 1000) * 760 * near
          if (d.y > H + 20) d.y = -20 - dice(i + d.y) * 40
          const long = 15 * near,
            x = d.x - d.y * 0.08
          pos.set([...at(x, d.y, d.z), ...at(x + long * 0.08, d.y - long, d.z)], i * 6)
        })
        g.attributes.position.needsUpdate = true
      })
    }
    if (weather === 'fireflies') {
      const flies = Array.from({ length: Math.round(W / 14) }, (_, i) => i)
      const m = new InstancedMesh(new PlaneGeometry(1, 1), halo('#ffe58a', 1), flies.length)
      m.frustumCulled = false
      m.renderOrder = 4
      world.add(m)
      jobs.push((time) => {
        for (const i of flies) {
          const lit = Math.max(0, Math.sin(time * (1.1 + dice(i) * 1.4) + i * 2.1)),
            x = dice(i + 2) * W + Math.sin(time * 0.5 + i) * 22,
            y = top + (0.1 + dice(i + 6) * 0.85) * (H - top) + Math.cos(time * 0.7 + i * 2) * 12
          hang(hand, x, y, 12, 13 * lit + 0.01)
          hand.rotation.set(0, 0, 0)
          hand.updateMatrix()
          m.setMatrixAt(i, hand.matrix)
        }
        m.instanceMatrix.needsUpdate = true
      })
    }
    if (weather === 'petals') {
      const shape = new Shape()
      shape.moveTo(-0.5, 0)
      shape.quadraticCurveTo(0, 0.45, 0.5, 0)
      shape.quadraticCurveTo(0, -0.45, -0.5, 0)
      const list = Array.from({ length: Math.round(W / 16) }, (_, i) => ({ x: dice(i) * W, y: dice(i + 0.5) * H, i }))
      const m = new InstancedMesh(
        new ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: false, curveSegments: 6 }),
        new MeshBasicMaterial({ color: '#ff9a14', fog: false }),
        list.length,
      )
      m.frustumCulled = false
      m.renderOrder = 4
      list.forEach((_, i) => m.setColorAt(i, new Color(['#ff9a14', '#ffc53a', '#f47b0a'][i % 3])))
      m.material.color.set('#fff')
      world.add(m)
      jobs.push((time, ms) => {
        for (const p of list) {
          p.y += (ms / 1000) * (26 + dice(p.i) * 26)
          p.x += (ms / 1000) * (10 + Math.sin(time + p.i) * 22)
          if (p.y > H + 10) p.y = -10
          if (p.x > W + 10) p.x = -10
          hang(hand, p.x, p.y, 10 + (p.i % 5), 7 + dice(p.i + 3) * 5)
          hand.rotation.set(time * 1.7 + p.i, time * 1.3 + p.i * 2, time + p.i)
          hand.updateMatrix()
          m.setMatrixAt(p.i, hand.matrix)
        }
        m.instanceMatrix.needsUpdate = true
      })
    }
    return (time, ms) => {
      for (const j of jobs) j(time, ms)
    }
  }

  function arrive() {
    arrived = true
    const { rise, marks } = parts
    gsap.from(camera.position, { y: EYE * 2.6, z: 26, duration: 1.9, ease: 'power3.out' })
    rise.forEach((o, i) =>
      gsap.from(o.scale, { y: 0.001, duration: 0.75, delay: 0.25 + i * 0.07, ease: 'back.out(1.7)' }),
    )
    marks.forEach((m, i) => {
      const v = { v: 0 }
      gsap.to(v, { v: m.value, duration: 1.1, delay: 0.7 + i * 0.2, ease: 'power2.inOut', onUpdate: () => m.set(v.v) })
    })
  }

  // Drawing. Nothing is drawn while the road is off screen, or standing still with nothing changing.
  let shown = false,
    slow = 0,
    owed = 0
  const busy = () => [car, sway, goal, camera.position].some((x) => gsap.isTweening(x))
  // Measured here, because GSAP reports a very long frame as a short one.
  let last = 0,
    frames = 0,
    spent = -1500
  const keepsUp = () => {
    const at = performance.now(),
      ms = last && at - last
    last = at
    spent += ms
    // The first second and a half is start-up.
    if (spent <= 0) return
    frames++
    if (spent < 1500) return
    const each = spent / frames
    frames = spent = 0
    // Twice in a row, so one busy moment does not count. Far too slow is clear the first time.
    slow = each > 250 ? 2 : each > 40 ? slow + 1 : 0
    // A device that cannot keep up first gets fewer pixels, then goes back to the drawing.
    if (slow === 1) renderer.setPixelRatio(1)
    else if (slow > 1) onFail('slow')
  }
  const frame = (_, delta) => {
    if (!seen || document.hidden) {
      last = 0
      return
    }
    owed += Math.min(delta, 100)
    // Behind the focus timer half the frames are enough, and the battery lasts longer.
    if (now.view?.calm && owed < 30) return
    const ms = moving ? owed : 0
    owed = 0
    t += ms / 1500
    if (!moving && !dirty && !busy()) return
    dirty = false
    parts.dress(t, ms)
    parts.park(car.y, t)
    camera.position.x = sway.x + (now.view ? Math.sin(t * 0.3) * 0.45 : 0)
    renderer.render(scene, camera)
    if (!shown) {
      shown = true
      onShow()
    }
    if (moving) keepsUp()
    else last = 0
  }
  camera.position.set(0, EYE, 0)
  const intro = moving && !arrived && !first.view
  make(first, intro)
  if (intro) arrive()
  gsap.ticker.add(frame)

  // The time in a hidden tab is not a slow frame.
  const back = () => (last = 0)
  document.addEventListener('visibilitychange', back)
  const watch = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting
    dirty = true
  })
  watch.observe(box)
  // A theme change repaints the whole world.
  let theme = ''
  const look = () => ['ground', 'cap', 'sky', 'high', 'asphalt'].map(css).join()
  theme = look()
  const repaint = new MutationObserver(() => {
    if (look() === theme) return
    theme = look()
    make(now, false)
  })
  repaint.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
  const lean = gsap.quickTo(sway, 'x', { duration: 0.8, ease: 'power2.out' }),
    host = box.parentElement
  const point = (e) => {
    if (e.pointerType !== 'mouse' || !moving) return
    const r = host.getBoundingClientRect()
    lean(((e.clientX - r.left) / r.width - 0.5) * 1.3)
  }
  const rest = () => lean(0)
  host.addEventListener('pointermove', point)
  host.addEventListener('pointerleave', rest)
  const lost = () => onFail('lost')
  renderer.domElement.addEventListener('webglcontextlost', lost)

  return {
    update(next) {
      now = next
      make(next, false)
    },
    drive(on) {
      moving = on
      dirty = true
    },
    goal(v) {
      if (v !== undefined) gsap.to(goal, { v, duration: 1, ease: 'none', overwrite: true })
    },
    destroy() {
      gsap.ticker.remove(frame)
      gsap.killTweensOf([car, sway, goal, camera.position])
      document.removeEventListener('visibilitychange', back)
      watch.disconnect()
      repaint.disconnect()
      host.removeEventListener('pointermove', point)
      host.removeEventListener('pointerleave', rest)
      renderer.domElement.removeEventListener('webglcontextlost', lost)
      clear(world)
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
