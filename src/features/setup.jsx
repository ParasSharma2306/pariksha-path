import { useEffect, useState } from 'react'
import { loadPack, PACKS, officialExam } from '../app/data'
import { go, head, useBack } from '../app/nav'
import { installed, isApple } from '../app/install'
import { nice } from '../engine/dates'
import { buildSubject, examined } from '../engine/subject'
import { store, update, useAppState } from '../storage/store'
import { Odo, Seg } from '../ui/kit'
import { petals } from '../ui/petals'
import { Road } from '../ui/road'
import { ImportBackup } from './backup'
import { MapTiles } from './marksmap'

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
/**
 * CBSE lets a student take only one subject of each group.
 * Curriculum 2026-27, Secondary Part 1 page 23 (165, 402) and Secondary Part 2 page 9 (the rest).
 */
const EITHER = {
  9: [['165', '402']],
  10: [
    ['041', '241'],
    ['002', '085'],
    ['165', '402'],
  ],
  11: [
    ['041', '241'],
    ['065', '083', '802'],
  ],
}
EITHER[12] = EITHER[11]
const usual = (c) => CORE[c] ?? STREAMS.pcm.codes.map((x) => `${c}-${x}`)
const rivals = (id) => {
  const [cls, code] = id.split('-')
  const group = EITHER[cls]?.find((g) => g.includes(code)) ?? []
  return group.filter((c) => c !== code).map((c) => `${cls}-${c}`)
}
export const toggleSubject = (list, id) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list.filter((x) => !rivals(id).includes(x)), id]

export function SubjectPicker({ cls, value, onChange }) {
  const [swap, setSwap] = useState('')
  const name = (id) => PACKS.find((p) => p.id === id).name
  const pick = (id) => {
    const next = toggleSubject(value, id),
      out = value.filter((x) => x !== id && !next.includes(x))
    setSwap(out.length ? `${name(out[0])} was removed. CBSE does not allow it together with ${name(id)}.` : '')
    onChange(next)
  }
  return (
    <div className="picks">
      <p role="status" className={swap ? 'notice' : 'sr'}>
        {swap}
      </p>
      {PACKS.filter((p) => p.class === cls).map((p) => {
        const e = officialExam(p.class, p.code)
        return (
          <label key={p.id}>
            <input type="checkbox" checked={value.includes(p.id)} onChange={() => pick(p.id)} />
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

/** A working Marks Map of this class's maths paper, with CBSE's own marks. Nothing here is saved. */
function Preview({ cls }) {
  const id = `${cls}-041`,
    [pack, setPack] = useState(null),
    [done, setDone] = useState([])
  useEffect(() => {
    let live = true
    setDone([])
    void loadPack(id).then((p) => live && setPack(p))
    return () => {
      live = false
    }
  }, [id])
  const groups = pack
    ? buildSubject(pack.id, pack, store.state)
        .groups.filter((g) => examined(g.chapters).length)
        .sort((a, b) => b.marks - a.marks)
    : []
  const sum = (l) => l.reduce((a, g) => a + g.marks, 0)
  return (
    <section className="preview" aria-label="Try the Marks Map">
      {groups.length > 0 && groups.every((g) => g.marks !== null) && (
        <>
          <p role="status">
            {done.length ? (
              <>
                <b className="km">
                  <Odo>{sum(groups.filter((g) => done.includes(g.id)))}</Odo>
                </b>{' '}
                of {sum(groups)} marks covered
              </>
            ) : (
              <>Class {cls} Maths. Tap what you have finished.</>
            )}
          </p>
          <MapTiles
            groups={groups}
            shape={innerWidth < 1100 ? 0.62 : 0.74}
            of={(g) => (done.includes(g.id) ? 1 : 0)}
            here={groups.find((g) => !done.includes(g.id))?.id}
            onPick={(g, el) => {
              if (!done.includes(g.id)) petals(el, 26)
              setDone(done.includes(g.id) ? done.filter((x) => x !== g.id) : [...done, g.id])
            }}
          />
        </>
      )}
    </section>
  )
}

const HORIZON =
  innerWidth < 1100 ? { horizon: 0.6, at: 0.8, car: 0.73, sun: 0.7 } : { horizon: 0.6, at: 0.66, car: 0.75 }
const SKYLINE = { horizon: 0.74, at: 0.72, car: 0.98 }

export function Setup() {
  // The syllabus pages link here with the class, as in /#class-12.
  const [asked] = useState(() => Number(/^class-(9|1[0-2])$/.exec(window.__challenge)?.[1] ?? 10))
  const [step, setStep] = useState(0),
    [cls, setCls] = useState(asked),
    [stream, setStream] = useState(asked > 10 ? 'pcm' : ''),
    [subjects, setSubjects] = useState(() => usual(asked)),
    [mins, setMins] = useState('120')
  const { lowPower } = useAppState().prefs
  const turn = (to) => {
    head(step, to)
    setStep(to)
    scrollTo(0, 0)
  }
  useBack(step > 0, () => turn(0))
  // Fetched while the student looks at the list, so that Start opens a page with everything on it.
  useEffect(() => {
    if (step) for (const id of subjects) void loadPack(id)
  }, [step, subjects])
  const pickClass = (c) => {
    setCls(c)
    setStream(c > 10 ? 'pcm' : '')
    setSubjects(usual(c))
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
    <section className={step ? 'subjects' : 'welcome'}>
      <div className="pitch">
        <Road view={step ? SKYLINE : HORIZON} moving rich={!lowPower} />
        <p className="brand">
          <img src="/icon.svg" width="28" height="28" alt="" />
          Pariksha Path
        </p>
        <h1>{step ? 'Your subjects' : 'See where your next marks are'}</h1>
        {step === 0 && <p className="lead">Your CBSE syllabus, sized by marks. Free, no account, works offline.</p>}
        {step === 0 && (
          <div className="class-pick">
            <h2>Your class</h2>
            <div className="big-picks classes">
              {[9, 10, 11, 12].map((c) => (
                <button key={c} aria-pressed={cls === c} onClick={() => pickClass(c)}>
                  <span className="sr">Class </span>
                  <small aria-hidden="true">Class</small>
                  <b>{c}</b>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {step === 0 && <Preview cls={cls} />}
      <div className="choose">
        {step === 0 && isApple() && !installed() && (
          <p className="notice">
            <b>On iPhone or iPad:</b> add this site to your Home Screen first (Share, then Add to Home Screen) and set
            it up there. The Home Screen app keeps its own data, and Safari may clear a website’s data after about a
            week without a visit.
          </p>
        )}
        {step === 0 ? (
          <>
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
              <button className="main" onClick={() => turn(1)}>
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
              <button onClick={() => turn(0)}>Back</button>
            </div>
          </>
        )}
      </div>
      <p className="fine">
        Unofficial. Not affiliated with CBSE or NCERT.{' '}
        <button className="link" onClick={() => go('about')}>
          About and privacy
        </button>
      </p>
    </section>
  )
}
