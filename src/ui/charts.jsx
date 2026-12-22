import { useId, useRef, useState } from 'react'
import { nice } from '../engine/dates'
import { useWidth } from './measure'

const polar = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180
  return [130 + r * Math.cos(a), 122 + r * Math.sin(a)]
}
/** From 0 at 120 degrees left of the top to 100 at 120 degrees right of it. */
const turn = (v) => -120 + (Math.max(0, Math.min(100, v)) / 100) * 240
const arc = (r, from, to) => {
  const [a, b] = [polar(r, turn(from)), polar(r, turn(to))]
  return `M${a.join(' ')}A${r} ${r} 0 ${turn(to) - turn(from) > 180 ? 1 : 0} 1 ${b.join(' ')}`
}
/** Best-five percentage on a speedometer, with a flag at the target. `value` may be null. */
export function Speedometer({ value, target }) {
  const v = value ?? 0,
    [fx, fy] = polar(104, turn(target)),
    [gx, gy] = polar(80, turn(target))
  return (
    <svg
      className="speedo"
      viewBox="0 0 260 184"
      role="img"
      aria-label={value === null ? `No marks yet. Target ${target}%` : `${value.toFixed(1)}%. Target ${target}%`}
    >
      <path d={`${arc(116, 0, 100)}Z`} className="speedo-face" />
      <path d={arc(92, 0, 100)} className="speedo-track" />
      <path d={arc(92, 0, 100)} className="speedo-fill" pathLength="100" style={{ strokeDasharray: `${v} 101` }} />
      {Array.from({ length: 21 }, (_, i) => {
        const big = i % 4 === 0,
          a = turn(i * 5),
          [x1, y1] = polar(82, a),
          [x2, y2] = polar(big ? 72 : 77, a),
          [tx, ty] = polar(59, a)
        return (
          <g key={i}>
            <path d={`M${x1} ${y1}L${x2} ${y2}`} className="speedo-tick" strokeWidth={big ? 2.4 : 1.2} />
            {big && (
              <text x={tx} y={ty + 4.5} textAnchor="middle">
                {i * 5}
              </text>
            )}
          </g>
        )
      })}
      <path d={`M${fx} ${fy}L${gx} ${gy}`} className="speedo-target" />
      <circle cx={fx} cy={fy} r="5" className="speedo-flag" />
      <g className="speedo-needle" style={{ transform: `rotate(${turn(v)}deg)` }}>
        <path d="M126.500 128L129 44h2l2.500 84z" />
      </g>
      <circle cx="130" cy="122" r="11" className="speedo-hub" />
      <circle cx="130" cy="122" r="4" className="speedo-pin" />
    </svg>
  )
}

const PAD = { l: 34, r: 46, t: 22, b: 26 },
  H = 190
/**
 * Mock scores over time. `points` are { name, date, value } with value from 0 to 100, oldest first.
 * The nearest point to the pointer, or the one chosen with the arrow keys, is read out in full.
 */
export function Trend({ points, target }) {
  const box = useRef(null),
    W = useWidth(box),
    id = useId(),
    [at, setAt] = useState(null)
  const days = points.map((p) => Date.parse(p.date) / 864e5),
    span = days.at(-1) - days[0],
    low = Math.max(0, Math.floor((Math.min(target, ...points.map((p) => p.value)) - 8) / 20) * 20),
    ticks = Array.from({ length: (100 - low) / 20 + 1 }, (_, i) => low + i * 20)
  // Tests on one day are spread evenly, because a time scale would stack them.
  const x = (i) =>
      PAD.l +
      (W - PAD.l - PAD.r) * (span ? (days[i] - days[0]) / span : points.length > 1 ? i / (points.length - 1) : 0),
    y = (v) => PAD.t + (H - PAD.t - PAD.b) * (1 - (v - low) / (100 - low))
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(''),
    last = points.length - 1,
    on = at === null ? null : points[at],
    short = (d) => nice(d, { day: 'numeric', month: 'short' })
  const find = (e) => {
    const px = e.clientX - box.current.getBoundingClientRect().left
    setAt(points.reduce((best, _, i) => (Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best), 0))
  }
  return (
    <div
      className="trend"
      ref={box}
      tabIndex={0}
      role="group"
      aria-label={`Mock scores over time, from ${Math.round(points[0].value)}% to ${Math.round(points[last].value)}%. Use the arrow keys to read each one.`}
      onPointerMove={find}
      onPointerDown={find}
      onPointerLeave={() => setAt(null)}
      onFocus={() => setAt((v) => v ?? last)}
      onBlur={() => setAt(null)}
      onKeyDown={(e) => {
        const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
        if (!by) return
        e.preventDefault()
        setAt((v) => Math.max(0, Math.min(last, (v ?? last) + by)))
      }}
    >
      {W > 0 && (
        <svg width={W} height={H} aria-hidden="true">
          <clipPath id={id}>
            <rect className="trend-wipe" width={W} height={H} />
          </clipPath>
          {ticks.map((v) => (
            <g key={v}>
              <path d={`M${PAD.l} ${y(v)}H${W - PAD.r}`} className="grid" />
              <text x={PAD.l - 7} y={y(v) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <path d={`M${PAD.l} ${y(target)}H${W - PAD.r}`} className="goal-line" />
          <text x={PAD.l + 4} y={y(target) - 6} className="goal-text">
            Target {target}%
          </text>
          <g clipPath={`url(#${id})`}>
            <path d={`${line}V${y(low)}H${x(0)}Z`} className="wash" />
            <path d={line} className="line" />
          </g>
          {on && <path d={`M${x(at)} ${PAD.t - 8}V${H - PAD.b}`} className="cross" />}
          {points.map((p, i) => (
            <circle key={i} cx={x(i)} cy={y(p.value)} r={i === at ? 6.5 : 4.5} className="dot" />
          ))}
          {!on && (
            <text x={x(last) + 9} y={y(points[last].value) + 5} className="end">
              {Math.round(points[last].value)}%
            </text>
          )}
          <text x={PAD.l} y={H - 7}>
            {short(points[0].date)}
          </text>
          {span > 0 && (
            <text x={W - PAD.r} y={H - 7} textAnchor="end">
              {short(points[last].date)}
            </text>
          )}
        </svg>
      )}
      {on && (
        <p
          className="tip"
          style={{
            left: Math.max(4, Math.min(W - 164, x(at) - 80)),
            top: y(on.value) > 86 ? y(on.value) - 74 : y(on.value) + 16,
          }}
        >
          <b>{on.value.toFixed(1)}%</b>
          <span>{on.name}</span>
          <small>{short(on.date)}</small>
        </p>
      )}
    </div>
  )
}
