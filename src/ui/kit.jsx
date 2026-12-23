import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { head, still, useBack } from '../app/nav'
import { AutoSide } from './auto'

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
  flame: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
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

/** A sheet on phones, a window on PCs. Back, Escape, a tap outside and a downward swipe all close it. */
export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef(null),
    drag = useRef(null)
  const close = async (from = 0) => {
    const d = ref.current
    if (!d || still()) return onClose()
    if (d.dataset.leaving) return
    d.dataset.leaving = '1'
    const down = innerWidth < 640
    await d
      .animate(
        down
          ? [{ transform: `translateY(${from}px)` }, { transform: 'translateY(100%)' }]
          : [
              { transform: 'none', opacity: 1 },
              { transform: 'scale(0.96)', opacity: 0 },
            ],
        { duration: down ? 210 : 140, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
      )
      .finished.catch(() => undefined)
    onClose()
  }
  useBack(true, () => void close())
  useEffect(() => {
    const d = ref.current
    if (!d.open) d.showModal()
    d.querySelector('[data-autofocus]')?.focus()
    return () => d.close()
  }, [])
  const swipe = {
    onPointerDown: (e) => {
      if (e.pointerType !== 'touch' || innerWidth >= 640 || e.target.closest('button')) return
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { y: e.clientY, by: 0 }
    },
    onPointerMove: (e) => {
      if (!drag.current) return
      drag.current.by = Math.max(0, e.clientY - drag.current.y)
      ref.current.style.transform = `translateY(${drag.current.by}px)`
    },
    onPointerUp: () => {
      const by = drag.current?.by ?? 0
      drag.current = null
      if (by > 90) return void close(by)
      ref.current.style.transform = ''
    },
    onPointerCancel: () => {
      drag.current = null
      ref.current.style.transform = ''
    },
  }
  return (
    <dialog
      ref={ref}
      className={wide === 'full' ? 'wide full' : wide ? 'wide' : ''}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        void close()
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current) void close()
      }}
    >
      <div className="dialog-body">
        <header className="row between" {...swipe}>
          <h2>{title}</h2>
          <button className="icon" onClick={() => void close()} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
/** Where the chosen button is, so one marker can glide between buttons. Null until measured. */
export function useMarker(chosen) {
  const ref = useRef(null),
    [at, set] = useState(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const look = () => {
      const b = el.querySelector('[aria-pressed="true"], [aria-current]')
      const next = b && { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }
      set((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next))
    }
    look()
    const r = new ResizeObserver(look)
    r.observe(el)
    for (const b of el.children) r.observe(b)
    return () => r.disconnect()
  }, [chosen])
  const style = at && { '--x': `${at.x}px`, '--y': `${at.y}px`, '--w': `${at.w}px`, '--h': `${at.h}px` }
  return [ref, style]
}
/** `views` is the page's own set of tabs. Without it, this is a small choice inside a page. */
export function Seg({ value, onChange, options, label, views }) {
  const [ref, at] = useMarker(value + options.length),
    place = (id) => options.findIndex(([x]) => x === id)
  return (
    <div className={views ? 'seg views' : 'seg'} role="group" aria-label={label} ref={ref}>
      {at && <i className="marker" style={at} />}
      {options.map(([id, text, off]) => (
        <button
          key={id}
          type="button"
          disabled={off}
          aria-pressed={value === id}
          onClick={(e) => {
            if (views) {
              head(place(value), place(id))
              e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' })
            }
            onChange(id)
          }}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
export const Bar = ({ value, label }) => (
  <div className="bar" role="img" aria-label={`${label}: ${Math.round(value * 100)}%`}>
    <i style={{ width: `${Math.round(value * 100)}%` }} />
  </div>
)
/** The same road with you on it. For something you are part of the way through. */
export const Trip = ({ value, label }) => (
  <div className="trip" style={{ '--v': Math.min(1, value) }}>
    <Bar value={value} label={label} />
    <AutoSide size={34} />
  </div>
)
/** A number that rolls to its new value like the distance meter in a car. Screen readers get the plain number. */
export function Odo({ children }) {
  const text = String(children)
  return (
    <span className="odo">
      <span className="sr">{text}</span>
      {[...text].map((c, i) =>
        /\d/.test(c) ? (
          // Counted from the right, so tens stay tens when a digit is added.
          <i key={text.length - i} style={{ '--d': c }} aria-hidden="true" />
        ) : (
          <i key={text.length - i} data-c={c} aria-hidden="true" />
        ),
      )}
    </span>
  )
}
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

/** Subject heading that is also the way to change subject. */
export const SubjectSelect = ({ subjects, value, onChange }) => (
  <select className="subject" aria-label="Subject" value={value} onChange={(e) => onChange(e.target.value)}>
    {subjects.map((s) => (
      <option key={s.id} value={s.id}>
        {s.name}
      </option>
    ))}
  </select>
)
