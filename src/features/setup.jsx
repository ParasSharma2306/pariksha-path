import { useState } from 'react'
import { PACKS, officialExam } from '../app/data'
import { go } from '../app/nav'
import { installed, isApple } from '../app/install'
import { nice } from '../engine/dates'
import { update } from '../storage/store'
import { Seg } from '../ui/kit'
import { ImportBackup } from './backup'

export const STREAMS = {
  pcm: { name: 'Science with Maths', codes: ['042', '043', '041', '301'] },
  pcb: { name: 'Science with Biology', codes: ['042', '043', '044', '301'] },
  commerce: { name: 'Commerce', codes: ['055', '054', '030', '301'] },
  humanities: { name: 'Humanities', codes: ['027', '028', '029', '301'] },
}
const CORE = {
  9: ['9-041', '9-086', '9-087', '9-english', '9-hindi'],
  10: ['10-041', '10-086', '10-087', '10-184', '10-002'],
}
/** Only one of each pair can be taken. */
const EITHER = [
  ['10-041', '10-241'],
  ['10-002', '10-085'],
  ['11-041', '11-241'],
  ['12-041', '12-241'],
]
export const toggleSubject = (list, id) =>
  list.includes(id)
    ? list.filter((x) => x !== id)
    : [...list.filter((x) => !EITHER.some((p) => p.includes(id) && p.includes(x))), id]

export function SubjectPicker({ cls, value, onChange }) {
  return (
    <div className="picks">
      {PACKS.filter((p) => p.class === cls).map((p) => {
        const e = officialExam(p.class, p.code)
        return (
          <label key={p.id}>
            <input
              type="checkbox"
              checked={value.includes(p.id)}
              onChange={() => onChange(toggleSubject(value, p.id))}
            />
            <span>
              <b>{p.name}</b>
              <small>{e ? nice(e.date) : p.code ? `Code ${p.code}` : 'School exam'}</small>
            </span>
          </label>
        )
      })}
    </div>
  )
}

export function Setup() {
  const [step, setStep] = useState(0),
    [cls, setCls] = useState(10),
    [stream, setStream] = useState(''),
    [subjects, setSubjects] = useState(CORE[10]),
    [mins, setMins] = useState('120')
  const pickClass = (c) => {
    setCls(c)
    setStream(c > 10 ? 'pcm' : '')
    setSubjects(CORE[c] ?? STREAMS.pcm.codes.map((x) => `${c}-${x}`))
  }
  const pickStream = (s) => {
    setStream(s)
    setSubjects(STREAMS[s].codes.map((x) => `${cls}-${x}`))
  }
  const done = (skip = false) => {
    const profile = {
      ready: true,
      class: cls,
      stream,
      subjects: skip ? (CORE[cls] ?? subjects) : subjects,
      dailyMinutes: Number(mins),
    }
    update((s) => ({ ...s, profile }))
    void navigator.storage?.persist?.().catch(() => undefined)
    go('today')
  }
  return (
    <section>
      <img src="/icon.svg" width="52" height="52" alt="" />
      <h1>See where your next marks are</h1>
      <p className="lead">
        Pariksha Path tracks your CBSE syllabus by the marks each part carries. Free, no account, works offline.
      </p>
      {step === 0 && isApple() && !installed() && (
        <p className="notice">
          <b>On iPhone or iPad:</b> add this site to your Home Screen first (Share, then Add to Home Screen) and set it
          up there. The Home Screen app keeps its own data, and Safari may clear a website’s data after about a week
          without a visit.
        </p>
      )}
      {step === 0 ? (
        <>
          <h2>Which class are you in?</h2>
          <div className="big-picks">
            {[9, 10, 11, 12].map((c) => (
              <button key={c} aria-pressed={cls === c} onClick={() => pickClass(c)}>
                Class {c}
              </button>
            ))}
          </div>
          {cls > 10 && (
            <>
              <h2>Your stream</h2>
              <p>This only fills in a starting list. You can mix any subjects next.</p>
              <div className="big-picks two">
                {Object.entries(STREAMS).map(([id, s]) => (
                  <button key={id} aria-pressed={stream === id} onClick={() => pickStream(id)}>
                    {s.name}
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="row go">
            <button className="main" onClick={() => setStep(1)}>
              Choose subjects
            </button>
            <button onClick={() => done(true)}>Skip setup</button>
          </div>
          <details>
            <summary>I have a backup file</summary>
            <ImportBackup />
          </details>
        </>
      ) : (
        <>
          <h2>Your subjects</h2>
          <p>Missing one? You can add any other subject later in Syllabus.</p>
          <SubjectPicker cls={cls} value={subjects} onChange={setSubjects} />
          <h2>Study time on a normal day</h2>
          <Seg
            label="Study time"
            value={mins}
            onChange={setMins}
            options={[
              ['60', '1 h'],
              ['120', '2 h'],
              ['180', '3 h'],
              ['300', '5 h'],
            ]}
          />
          <div className="row go">
            <button className="main" disabled={!subjects.length} onClick={() => done()}>
              Start
            </button>
            <button onClick={() => setStep(0)}>Back</button>
          </div>
        </>
      )}
      <p className="fine">
        Unofficial. Not affiliated with CBSE or NCERT.{' '}
        <button className="link" onClick={() => go('about')}>
          About and privacy
        </button>
      </p>
    </section>
  )
}
