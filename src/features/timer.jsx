import { useEffect, useState } from 'react'
import { endPhase, newTimer, pauseTimer, setTimer, startTimer } from '../app/actions'
import { setNav } from '../app/nav'
import { useData } from '../app/data'
import { store, useAppState } from '../storage/store'
import { mins } from '../engine/dates'
import { Icon, NumberInput, Odo, Seg } from '../ui/kit'
import { AutoTop } from '../ui/auto'

const PRESETS = [
  [15, 3],
  [25, 5],
  [45, 10],
  [60, 10],
]
let audio = null
/** Phones allow sound only after a tap, so the start button wakes this up. */
export const wakeSound = () => {
  try {
    audio ??= new AudioContext()
    void audio.resume()
  } catch {
    /* no sound */
  }
}
export function beep() {
  navigator.vibrate?.([200, 100, 200])
  if (!audio) return
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime
  o.frequency.value = 660
  g.gain.setValueAtTime(0.2, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.8)
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t + 0.8)
}
/** Starts a session and opens the full-screen drive, so the running clock is always what you see. */
export function drive(minutes, link) {
  wakeSound()
  const old = store.state.timer
  startTimer(minutes ? newTimer(minutes, 5) : newTimer(old?.focus ?? 25, old?.rest ?? 5, link))
  setNav({ dialog: 'drive' })
}
export const leftOf = (t) => (t.endsAt ? Math.max(0, t.endsAt - Date.now()) : t.left)
export function Clock({ timer }) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!timer.endsAt) return
    const i = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(i)
  }, [timer.endsAt])
  const s = Math.ceil(leftOf(timer) / 1000)
  return (
    <span className="clock">
      <Odo>{`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`}</Odo>
    </span>
  )
}

/** How much of the current session has gone, 0 to 1. Updates once a second. */
export function useShare(t) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!t.endsAt) return
    const i = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(i)
  }, [t.endsAt])
  return Math.min(1, 1 - leftOf(t) / ((t.phase === 'focus' ? t.focus : t.rest) * 60_000))
}
/** A ring road round a small view: one lap is one session, and the sun crosses the sky as it passes. */
function Dial({ timer: t }) {
  const p = useShare(t),
    a = Math.PI * (0.985 - 0.97 * p)
  return (
    <div className="timer" data-on={!!t.endsAt}>
      <svg viewBox="0 0 220 220" aria-hidden="true">
        <linearGradient id="dial-sky" x2="0" y2="1">
          <stop style={{ stopColor: 'var(--high)' }} />
          <stop offset="0.8" style={{ stopColor: 'var(--sky)' }} />
        </linearGradient>
        <clipPath id="dial-view">
          <circle cx="110" cy="110" r="74" />
        </clipPath>
        <g clipPath="url(#dial-view)">
          <path d="M30 30h160v160H30z" fill="url(#dial-sky)" />
          <circle
            className="dial-sun"
            r="13"
            style={{ transform: `translate(${110 + 56 * Math.cos(a)}px, ${144 - 88 * Math.sin(a)}px)` }}
          />
          <path className="far" d="M30 150q22-26 44-12t38-10 34 8 44-10v70H30z" />
          <path className="mid" d="M30 162q26-20 52-8t50-6 58 2v50H30z" />
          <path d="M30 170h160v30H30z" fill="var(--ground)" />
          <path d="M106 170h8l20 24H86z" fill="var(--asphalt)" />
          <path d="M110 171v20" stroke="#fff" strokeWidth="1.600" strokeDasharray="3 3" />
        </g>
        <circle cx="110" cy="110" r="90" className="ring" />
        <circle cx="110" cy="110" r="90" className="ring-dash" pathLength="60" />
        <circle
          cx="110"
          cy="110"
          r="90"
          className="ring-done"
          pathLength="1"
          strokeDasharray={`${p} 2`}
          transform="rotate(-90 110 110)"
        />
        <g className="dial-you" style={{ transform: `rotate(${p * 360}deg)` }}>
          <g transform="translate(110 20) scale(1.500)">
            <AutoTop />
          </g>
        </g>
      </svg>
      <Clock timer={t} />
    </div>
  )
}

export function FocusTimer() {
  const state = useAppState(),
    { subjects, chapterName, day } = useData()
  const t = state.timer ?? newTimer(25, 5)
  const today = state.sessions.filter((x) => x.date === day).reduce((a, x) => a + x.minutes, 0)
  const preset = PRESETS.find(([f, r]) => f === t.focus && r === t.rest)
  const [custom, setCustom] = useState(!preset)
  const subject = subjects.find((s) => s.id === t.subjectId)
  const fresh = !t.endsAt && t.left === (t.phase === 'focus' ? t.focus : t.rest) * 60_000
  const link = { subjectId: t.subjectId, chapterId: t.chapterId, taskId: t.taskId }
  const task = state.tasks.find((x) => x.id === t.taskId)
  const len = (f, r) => setTimer(newTimer(f, r, link))
  return (
    <section className="card" id="focus" aria-label="Focus timer">
      <div className="row between">
        <h2>{t.phase === 'focus' ? 'Focus' : 'Break'}</h2>
        <button className="ghost time-log" onClick={() => setNav({ dialog: 'time' })}>
          {today ? `${mins(today)} done today` : 'Add study time'}
        </button>
      </div>
      <Dial timer={t} />
      <div className="row center">
        {t.endsAt ? (
          <button className="main" onClick={pauseTimer}>
            <Icon name="pause" />
            Pause
          </button>
        ) : (
          <button
            className="main"
            onClick={() => {
              wakeSound()
              startTimer(t)
            }}
          >
            <Icon name="play" />
            {fresh ? 'Start' : 'Resume'}
          </button>
        )}
        <button onClick={() => len(t.focus, t.rest)}>
          <Icon name="reset" size={19} />
          Reset
        </button>
        <button
          onClick={() => {
            if (state.timer) endPhase(t.id)
            else setTimer({ ...t, phase: 'break', left: t.rest * 60_000 })
          }}
        >
          <Icon name="skip" size={19} />
          Skip
        </button>
      </div>
      <button className="ghost full" onClick={() => setNav({ dialog: 'drive' })}>
        <Icon name="full" size={18} />
        Full-screen drive
      </button>
      <kbd>Space bar starts and pauses</kbd>
      {t.paper && (
        <button
          className="full"
          onClick={() => setNav({ dialog: 'sit', sit: { subjectId: t.subjectId, key: t.paper } })}
        >
          Mark my paper and save my marks
        </button>
      )}
      {fresh && t.phase === 'focus' && (
        <>
          <Seg
            label="Timer length in minutes"
            value={custom ? 'custom' : `${t.focus}/${t.rest}`}
            onChange={(v) => {
              setCustom(v === 'custom')
              if (v !== 'custom') {
                const [f, r] = v.split('/').map(Number)
                len(f, r)
              }
            }}
            options={[...PRESETS.map(([f, r]) => [`${f}/${r}`, `${f}/${r}`]), ['custom', 'Custom']]}
          />
          {custom && (
            <div className="row">
              <label className="field">
                <span>Focus minutes</span>
                <NumberInput
                  label="Focus minutes"
                  min={1}
                  max={180}
                  value={t.focus}
                  onChange={(v) => v && len(v, t.rest)}
                />
              </label>
              <label className="field">
                <span>Break minutes</span>
                <NumberInput
                  label="Break minutes"
                  min={1}
                  max={60}
                  value={t.rest}
                  onChange={(v) => v && len(t.focus, v)}
                />
              </label>
            </div>
          )}
        </>
      )}
      {task ? (
        <p>
          Working on: <b>{task.title}</b>
        </p>
      ) : (
        <div className="grid2">
          <label className="field">
            <span>Subject</span>
            <select
              value={t.subjectId ?? ''}
              onChange={(e) => setTimer({ ...t, subjectId: e.target.value || undefined, chapterId: undefined })}
            >
              <option value="">Not linked</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Chapter</span>
            <select
              disabled={!subject}
              value={t.chapterId ?? ''}
              onChange={(e) => setTimer({ ...t, chapterId: e.target.value || undefined })}
            >
              <option value="">Any chapter</option>
              {subject?.chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {chapterName(c.id)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </section>
  )
}
