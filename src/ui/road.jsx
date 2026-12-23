import { memo, useEffect, useId, useRef, useState } from 'react'
import { Auto } from './auto'
import { note, setNote } from '../app/device'
import { Icon } from './kit'
import { useFonts, useSize } from './measure'
import { goalSpot } from './road-goal'
import { bigText, heroFrame, planRoad, PLANTS } from './road-plan'

/** A kilometre stone: straight sides, rounded top, painted cap. x and y are its bottom left corner. */
function Stone({ x, y, w, h }) {
  const r = w * 0.42,
    top = y - h,
    cap = top + h * 0.3
  const head = `V${top + r}Q${x} ${top} ${x + w / 2} ${top}T${x + w} ${top + r}V`
  return (
    <>
      <path d={`M${x} ${y}${head}${y}Z`} fill="var(--stone)" />
      <path d={`M${x} ${cap}${head}${cap}Z`} fill="var(--cap)" />
    </>
  )
}
export function Milestone({ n }) {
  const s = String(n ?? '–')
  return (
    <svg className="milestone" width="38" height="44" viewBox="0 0 38 44" aria-hidden="true">
      <Stone x={1} y={43} w={36} h={42} />
      <path d="M1 43V16.100Q1 1 19 1T37 16.100V43Z" fill="none" stroke="var(--mute)" />
      <text x="19" y="36" fontSize={s.length > 2 ? 15 : 18} textAnchor="middle">
        {s}
      </text>
    </svg>
  )
}

const Tree = ({ kind }) =>
  kind === 'palm' ? (
    <path d="M19 44q3-14 0-27-7-3-13 4 2-10 12-9-6-6-12-3 6-8 14 0 6-9 14-3-7 0-11 5 11-1 14 9-7-8-14-4 3 14 0 28z" />
  ) : kind === 'pole' ? (
    <path d="M19 44V8h-9V6h9V3h2v3h9v2h-9v36z" />
  ) : (
    <path d="M18 44V31Q6 31 6 21 6 13 13 11 15 2 23 4 32 6 31 14 37 18 34 25 31 31 22 31v13z" />
  )

const DASH = (s, t) => s.marks(t % 1, -0.016, 0.016)
const KERB = (s, t) => s.marks(t % 1, -0.545, -0.5, 2) + s.marks(t % 1, 0.5, 0.545, 2)
function plant(s, p, t, clearOf) {
  const y = s.step(p.n - (t % 8))
  if (y < s.top + 3 || y > s.H + 130) return 'scale(0)'
  if (!clearOf(s.mid(y) + p.off * s.span(y), y, s.span(y) * 0.6)) return 'scale(0)'
  const z = (s.span(y) * (p.kind === 'pole' ? 0.62 : 0.5)) / 44
  return `translate(${(s.mid(y) + p.off * s.span(y) - 20 * z).toFixed(1)} ${(y - 44 * z).toFixed(1)}) scale(${z.toFixed(3)})`
}
const hills = (W, base, tall, seed) => {
  let d = `M0 ${base}`
  for (let x = 0; x <= W + 12; x += 12)
    d += `L${x} ${(base - tall * (0.55 + 0.3 * Math.sin(x / 47 + seed) + 0.15 * Math.sin(x / 19 + seed * 3))).toFixed(1)}`
  return `${d}V${base}Z`
}

const plateBox = ({ x, y, w, h }) => ({ x, y, width: w, height: h, rx: 3 })
const BLANK = { id: '', name: '', note: '', days: 0, value: 0 }

/** Rolls the road while it is on screen, at about 30 frames a second. */
function useDriving(on, svg, W, count, view) {
  useEffect(() => {
    if (!on) return
    const { s, clearOf } = planRoad(W, Array(count).fill(BLANK), view),
      el = svg.current,
      dash = el.querySelector('.dash'),
      kerb = el.querySelector('.kerb'),
      plants = [...el.querySelectorAll('.plant')]
    let id = 0,
      last = 0,
      t = 0
    const frame = (now) => {
      id = requestAnimationFrame(frame)
      if (now - last < 30) return
      t += Math.min(now - last, 100) / 1500
      last = now
      dash.setAttribute('d', DASH(s, t))
      kerb.setAttribute('d', KERB(s, t))
      plants.forEach((x, i) => x.setAttribute('transform', plant(s, PLANTS[i], t, clearOf)))
    }
    const watch = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(id)
      if (e.isIntersecting) id = requestAnimationFrame(frame)
    })
    watch.observe(el)
    return () => {
      watch.disconnect()
      cancelAnimationFrame(id)
    }
  }, [on, svg, W, count, view?.H])
}
export function useCalm() {
  const q = '(prefers-reduced-motion: reduce)',
    [calm, set] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q),
      f = () => set(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return calm
}

/**
 * The road to the exam. Each stop is a milestone, nearest first: { id, name, days, note, value, text }.
 * The road leading up to a stone turns yellow as that paper's syllabus is covered.
 * With `view`, it is an empty road that fills its parent, and `goal` (0 to 1) brings one last stone closer.
 */
export function Road({ stops = [], near, moving, rich, onToggle, onPick, view, goal }) {
  const box = useRef(null),
    [W, high] = useSize(box),
    calm = useCalm(),
    [solid, setSolid] = useState(false)
  useFonts()
  const open = view && { ...view, H: high },
    ready = W > 0 && (!view || high > 0),
    plan = ready && !view ? planRoad(W, stops) : null,
    same = { W, stops, near, view: open, goal }
  // The part of the picture each paper takes up, so it can be tapped.
  const spot = (i) => {
    const b = i ? plan?.stones[i - 1] : plan?.big
    if (!b) return null
    const l = Math.min(b.x, b.plate?.x ?? b.x),
      r = Math.max(b.x + b.w, b.plate ? b.plate.x + b.plate.w : 0)
    return { left: l, width: r - l, top: b.y - b.h, height: b.h + 4 }
  }
  return (
    <section
      className={view ? 'road open' : 'road'}
      data-solid={solid}
      aria-label={view ? undefined : 'Your road to the exams'}
      aria-hidden={view ? true : undefined}
      ref={box}
      style={view ? undefined : { height: heroFrame(W || innerWidth).H }}
    >
      {ready && <Scene {...same} moving={moving && !calm && !solid} />}
      {ready && rich && !calm && <Solid {...same} moving={moving} onShow={setSolid} />}
      {!view && (
        <ol className="stops" aria-label="Papers ahead">
          {stops.map((s, i) => (
            <li key={s.id}>
              {onPick && s.name && spot(i) ? (
                <button style={spot(i)} onClick={() => onPick(s.id)}>
                  <span className="sr">{s.text} Open its syllabus.</span>
                </button>
              ) : (
                <span className="sr">{s.text}</span>
              )}
            </li>
          ))}
        </ol>
      )}
      {onToggle && !calm && (
        <button
          className={moving ? 'icon' : 'icon still'}
          aria-label={moving ? 'Stop the moving road' : 'Start the moving road'}
          onClick={onToggle}
        >
          <Icon name={moving ? 'pause' : 'play'} size={18} />
          {!moving && <span aria-hidden="true">Drive</span>}
        </button>
      )}
    </section>
  )
}
/** Small phones, data savers and browsers without WebGL keep the drawing, and never fetch the 3D code. */
const canSolid = () => {
  if (note('flat') || navigator.connection?.saveData || navigator.deviceMemory <= 2) return false
  const gl = document.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
}
/** The same road in 3D. It loads after the page is usable and takes over from the drawing. */
function Solid({ W, stops, near, view, goal, moving, onShow }) {
  const box = useRef(null),
    road = useRef(null),
    latest = useRef(null)
  latest.current = { W, stops, near, view, goal, moving }
  useEffect(() => {
    let live = true
    const start = async () => {
      try {
        if (!canSolid()) return
        const [{ createRoad }] = await Promise.all([import('./road3d'), document.fonts?.ready])
        if (!live) return
        road.current = createRoad(box.current, latest.current, {
          onShow: () => live && onShow(true),
          onFail: (why) => {
            // Remembered on this device, so the road does not stutter again tomorrow. Settings can undo it.
            if (why === 'slow') setNote('flat', true)
            road.current?.destroy()
            road.current = null
            if (live) onShow(false)
          },
        })
      } catch {
        /* The drawing stays. */
      }
    }
    const wait = setTimeout(() => void start(), 300)
    return () => {
      live = false
      clearTimeout(wait)
      road.current?.destroy()
      road.current = null
      onShow(false)
    }
  }, [onShow])
  const key = JSON.stringify([W, stops, near, view])
  useEffect(() => road.current?.update(latest.current), [key])
  useEffect(() => road.current?.drive(moving), [moving])
  useEffect(() => road.current?.goal(goal), [goal])
  return <div className="solid" ref={box} aria-hidden="true" />
}
const Backdrop = memo(function Backdrop({ W, count, H: tall, at, horizon, car, sun: size }) {
  const id = useId(),
    { s, clearOf } = planRoad(W, Array(count).fill(BLANK), tall && { H: tall, at, horizon, car, sun: size }),
    { H, top, sun, mid, strip } = s
  return (
    <>
      <linearGradient id={id} x2="0" y2="1">
        <stop style={{ stopColor: 'var(--high)' }} />
        <stop offset="1" style={{ stopColor: 'var(--sky)' }} />
      </linearGradient>
      <path d={`M0 0H${W}V${top + 1}H0Z`} fill={`url(#${id})`} />
      <g className="stars" fill="#fff">
        {Array.from({ length: Math.round(W / 22) }, (_, i) => (
          <circle key={i} cx={(i * 97.3) % W} cy={4 + ((i * 41.7) % (top * 0.6))} r={i % 3 ? 0.7 : 1.2} />
        ))}
      </g>
      <circle cx={mid(top) + sun * 0.4} cy={top - sun * 0.25} r={sun} className="sun" />
      <g className="clouds">
        {[0.12, 0.42, 0.9].map((x, i) => (
          <path
            key={x}
            transform={`translate(${W * x} ${top * (0.3 + 0.16 * i)}) scale(${(s.wide ? 1.3 : 0.8) - i * 0.15})`}
            d="M-34 6q-9 0-9-7t11-6q3-11 15-9 8-9 18-1 12-3 14 8 11 0 10 8t-10 7z"
          />
        ))}
      </g>
      <path d={hills(W, top + 1, Math.min(top * 0.55, s.wide ? 40 : 24), 1.4)} className="far" />
      <path d={hills(W, top + 1, Math.min(top * 0.35, s.wide ? 24 : 14), 4)} className="mid" />
      <path d={`M0 ${top}H${W}V${H}H0Z`} fill="var(--ground)" />
      <path d={strip(H, top, -2.6, -1.75) + strip(H, top, 1.6, 2.3)} className="field" />
      {PLANTS.map((p, i) => (
        <g key={i} className="plant" transform={plant(s, p, 0, clearOf)}>
          <Tree kind={p.kind} />
        </g>
      ))}
      <path d={strip(H, top, -0.545, 0.545)} className="kerb-base" />
      <path d={KERB(s, 0)} className="kerb" />
      <path d={strip(H, top, -0.5, 0.5)} fill="var(--asphalt)" />
      <path d={strip(H, top, -0.465, -0.44) + strip(H, top, 0.44, 0.465)} fill="#fff" opacity="0.85" />
      <path className="dash" d={DASH(s, 0)} fill="#fff" opacity="0.8" />
    </>
  )
})
function Scene({ W, stops, near, view, goal, moving }) {
  const svg = useRef(null),
    { s, parts, at, carSize, carX, big, stones } = planRoad(W, stops, view),
    { H, span, strip } = s,
    z = carSize / 40
  useDriving(moving, svg, W, stops.length, view)
  const last = goal === undefined ? null : goalSpot(s, goal)
  return (
    <svg ref={svg} width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <Backdrop W={W} count={stops.length} {...view} />
      {last && <Stone x={last.x - last.w / 2} y={last.y} w={last.w} h={last.w * 1.16} />}
      {parts.map(({ id, a, b, to, value }) => (
        <g key={id}>
          {parts.length > 1 && (
            <path d={strip(b + span(b) * 0.012, b - span(b) * 0.012, -0.44, 0.44, 2)} fill="#fff" opacity="0.5" />
          )}
          {value > 0 && (
            <>
              <path d={strip(a, to, -0.07, 0.07)} fill="var(--asphalt)" />
              <path d={strip(a, to, -0.045, 0.045)} fill="var(--cap)" />
            </>
          )}
        </g>
      ))}
      <path className="beam" d={strip(at - 30 * z, Math.max(s.top, at - 120 * z), -0.42, -0.03, 6)} />
      <g className="you" style={{ transform: `translate(${carX(at) - 20 * z}px, ${at - 44 * z}px) scale(${z})` }}>
        <g className={moving ? 'bump' : undefined}>
          <Auto />
        </g>
      </g>
      {[...stones].reverse().map((p) => (
        <g key={p.id}>
          <ellipse cx={p.x + p.w / 2} cy={p.y} rx={p.w * 0.62} ry={p.w * 0.07} opacity="0.28" />
          <Stone {...p} />
          <text className="km" x={p.x + p.w / 2} y={p.y - p.h * 0.15} fontSize={p.kmSize} textAnchor="middle">
            {p.days}
          </text>
          <rect {...plateBox(p.plate)} className="plate" />
          <g textAnchor={p.right ? 'start' : 'end'} className="sign">
            {p.lines.map((t, i) => (
              <text key={t} x={p.tx} y={p.ty - (p.lines.length - 1 - i) * p.fs * 1.05} fontSize={p.fs} fontWeight="700">
                {t}
              </text>
            ))}
            <text x={p.tx} y={p.ty + 15} fontSize={p.small} fontFamily="system-ui, sans-serif">
              {p.note}
            </text>
          </g>
        </g>
      ))}
      {big && (
        <>
          <ellipse cx={big.x + big.w / 2} cy={big.y} rx={big.w * 0.6} ry={big.w * 0.06} opacity="0.3" />
          <Stone {...big} />
          <g textAnchor="middle" fill="var(--stone-ink)">
            {bigText(near, big.w, s.wide).map((l, i) => (
              <text
                key={i}
                x={big.x + big.w / 2}
                y={big.y - l.y}
                fontSize={l.size}
                fontWeight={l.weight}
                fontFamily={l.font}
              >
                {l.t}
              </text>
            ))}
          </g>
        </>
      )}
    </svg>
  )
}
