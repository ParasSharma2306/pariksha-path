import { useEffect, useRef, useState } from 'react'

const PATHS = {
  today: 'M6 21c0-6 12-4 12-10S8 8 8 4M8 2.500v.010M6 21v.010',
  syllabus: 'M4 4h9v9H4zM16 4h4v5h-4zM16 12h4v8h-4zM4 16h9v4H4z',
  practice: 'M4 20l1-4L16 5l3 3L8 19zM13.500 7.500l3 3',
  progress: 'M4 19l5-6 4 3 7-10M15 6h5v5',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5',
  play: 'M7 4l13 8-13 8z',
  pause: 'M8 5v14M16 5v14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.500l4.500 4.500L19 7',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  skip: 'M5 5l9 7-9 7zM18 5v14',
  reset: 'M4 12a8 8 0 1 0 3-6M4 4v4h4',
}
export const Icon = ({ name, size = 22 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={name === 'more' ? 3 : 1.9}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={PATHS[name]} />
  </svg>
)

export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d.open) d.showModal()
    d.querySelector('[data-autofocus]')?.focus()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="dialog-body">
        <header className="row between">
          <h2>{title}</h2>
          <button className="icon" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
export const Seg = ({ value, onChange, options, label }) => (
  <div className="seg" role="group" aria-label={label}>
    {options.map(([id, text]) => (
      <button key={id} aria-pressed={value === id} onClick={() => onChange(id)}>
        {text}
      </button>
    ))}
  </div>
)
export const Bar = ({ value, label }) => (
  <div className="bar" role="img" aria-label={`${label}: ${Math.round(value * 100)}%`}>
    <i style={{ width: `${Math.round(value * 100)}%` }} />
  </div>
)
export const Empty = ({ children }) => <p className="empty">{children}</p>
export const Field = ({ label, children, hint }) => (
  <label className="field">
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
)
export const Switch = ({ label, on, set, hint }) => (
  <label className="switch">
    <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} />
    <span>
      {label}
      {hint && <small>{hint}</small>}
    </span>
  </label>
)
/** The road ahead: a drawn path with one stop per paper. Each stop fills as that subject gets done. */
export function Route({ stops, label }) {
  const n = stops.length,
    x = (i) => ((i + 0.5) / n) * 100,
    y = (i) => (i % 2 ? 64 : 40)
  let d = `M0 50`
  let px = 0,
    py = 50
  for (let i = 0; i < n; i++) {
    const mid = (px + x(i)) / 2
    d += ` C${mid} ${py} ${mid} ${y(i)} ${x(i)} ${y(i)}`
    px = x(i)
    py = y(i)
  }
  d += ` C${(px + 100) / 2} ${py} ${(px + 100) / 2} 50 100 50`
  return (
    <div className="route">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={d} className="road" />
        <path d={d} className="dashes" />
      </svg>
      <ol aria-label={label}>
        {stops.map((s, i) => (
          <li
            key={s.id}
            data-low={i % 2 === 1}
            style={{
              left: `${x(i)}%`,
              top: `${y(i)}%`,
              width: `${Math.min((i === 0 || i === n - 1 ? 100 : 170) / n, 60)}%`,
              '--v': s.value,
            }}
          >
            <i aria-hidden="true" />
            <span>
              <b>{s.name}</b>
              <small>{s.note}</small>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
export function useWide() {
  const [wide, set] = useState(() => matchMedia('(min-width: 1100px)').matches)
  useEffect(() => {
    const m = matchMedia('(min-width: 1100px)'),
      f = () => set(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return wide
}
export const NumberInput = ({ value, onChange, min = 0, max = 999, label, step = 1 }) => (
  <input
    type="number"
    inputMode="decimal"
    aria-label={label}
    min={min}
    max={max}
    step={step}
    value={value ?? ''}
    onChange={(e) => {
      const v = e.target.value
      if (v === '') return onChange(null)
      const n = Number(v)
      if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)))
    }}
  />
)
