import { memo, useEffect, useRef, useState } from 'react'
import { Icon } from './kit'
import { useFonts, useWidth } from './measure'
import { bigText, isWide, PHONE, planRoad, PLANTS, WIDE } from './road-plan'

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

/** You, seen from behind. Drawn in a 40 by 44 box standing on its bottom edge. */
export const Auto = () => (
  <>
    <ellipse cx="20" cy="43" rx="19" ry="2.500" fill="#000" opacity="0.3" />
    <path d="M4 33h6v10H4zM30 33h6v10h-6z" fill="#0c0f10" />
    <path d="M3 20h34v15q0 3-3 3H6q-3 0-3-3z" fill="#1f8a55" />
    <path d="M5 21V11Q5 2 20 2T35 11V21z" fill="#ffc20e" />
    <path d="M10 9.500h20V17H10z" fill="#1d2326" />
    <path d="M3 21h34v2H3z" fill="#0f5a36" />
    <path d="M14 28h12v5H14z" fill="#fff" />
    <path d="M5 26h5v4H5zM30 26h5v4h-5z" fill="#f04a3e" />
  </>
)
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

const BLANK = { id: '', name: '', note: '', days: 0, value: 0 }

/** Rolls the road while it is on screen, at about 30 frames a second. */
function useDriving(on, svg, W, count) {
  useEffect(() => {
    if (!on) return
    const { s, clearOf } = planRoad(W, Array(count).fill(BLANK)),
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
  }, [on, svg, W, count])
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
 */
export function Road({ stops, near, moving, rich, onToggle }) {
  const box = useRef(null),
    W = useWidth(box),
    calm = useCalm(),
    [solid, setSolid] = useState(false)
  useFonts()
  return (
    <section
      className="road"
      data-solid={solid}
      aria-label="Your road to the exams"
      ref={box}
      style={{ height: (isWide(W || innerWidth) ? WIDE : PHONE).H }}
    >
      {W > 0 && <Scene W={W} stops={stops} near={near} moving={moving && !calm && !solid} />}
      {W > 0 && rich && !calm && <Solid W={W} stops={stops} near={near} moving={moving} onShow={setSolid} />}
      <ol className="sr" aria-label="Papers ahead">
        {stops.map((s) => (
          <li key={s.id}>{s.text}</li>
        ))}
      </ol>
      {onToggle && !calm && (
        <button
          className="icon"
          aria-label={moving ? 'Stop the moving road' : 'Start the moving road'}
          onClick={onToggle}
        >
          <Icon name={moving ? 'pause' : 'play'} size={18} />
        </button>
      )}
    </section>
  )
}
/** Small phones, data savers and browsers without WebGL keep the drawing, and never fetch the 3D code. */
const canSolid = () => {
  if (navigator.connection?.saveData || navigator.deviceMemory <= 2) return false
  const gl = document.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
}
/** The same road in 3D. It loads after the page is usable and takes over from the drawing. */
function Solid({ W, stops, near, moving, onShow }) {
  const box = useRef(null),
    road = useRef(null),
    latest = useRef(null)
  latest.current = { W, stops, near, moving }
  useEffect(() => {
    let live = true
    const start = async () => {
      try {
        if (!canSolid()) return
        const [{ createRoad }] = await Promise.all([import('./road3d'), document.fonts?.ready])
        if (!live) return
        road.current = createRoad(box.current, latest.current, {
          onShow: () => live && onShow(true),
          onFail: () => {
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
  const key = JSON.stringify([W, stops, near])
  useEffect(() => road.current?.update(latest.current), [key])
  useEffect(() => road.current?.drive(moving), [moving])
  return <div className="solid" ref={box} aria-hidden="true" />
}
const Backdrop = memo(function Backdrop({ W, count }) {
  const { s, clearOf } = planRoad(W, Array(count).fill(BLANK)),
    { H, top, sun, mid, strip } = s
  return (
    <>
      <path d={`M0 0H${W}V${top + 1}H0Z`} fill="var(--sky)" />
      <g className="stars" fill="#fff">
        {Array.from({ length: Math.round(W / 22) }, (_, i) => (
          <circle key={i} cx={(i * 97.3) % W} cy={4 + ((i * 41.7) % (top * 0.6))} r={i % 3 ? 0.7 : 1.2} />
        ))}
      </g>
      <circle cx={mid(top) + sun * 0.4} cy={top - sun * 0.25} r={sun} className="sun" />
      <path d={hills(W, top + 1, s.wide ? 40 : 24, 1.4)} className="far" />
      <path d={hills(W, top + 1, s.wide ? 24 : 14, 4)} className="mid" />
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
function Scene({ W, stops, near, moving }) {
  const svg = useRef(null),
    { s, parts, at, carSize, carX, big, stones } = planRoad(W, stops),
    { H, span, strip } = s,
    z = carSize / 40
  useDriving(moving, svg, W, stops.length)
  return (
    <svg ref={svg} width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <Backdrop W={W} count={stops.length} />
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
    </svg>
  )
}
