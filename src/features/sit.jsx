import { useState } from 'react'
import { active, newTimer, patch, startTimer } from '../app/actions'
import { useData } from '../app/data'
import { go, setNav, useNav } from '../app/nav'
import { mins, nice } from '../engine/dates'
import { papersOf, triesOf } from '../engine/papers'
import { uid } from '../engine/planner'
import { store, update, useAppState } from '../storage/store'
import { Dialog, Field, NumberInput } from '../ui/kit'
import { wakeSound } from './timer'
import './sheets.css'

/** Sit an official paper against the clock, then save the marks. They count as a mock. */
export default function Sit() {
  const nav = useNav(),
    state = useAppState(),
    { subjects, day } = useData()
  const have = subjects.filter((s) => papersOf(s.pack).length),
    [subjectId, setSubject] = useState(nav.sit?.subjectId ?? nav.subject),
    s = have.find((x) => x.id === subjectId) ?? have[0],
    papers = papersOf(s?.pack),
    // The first paper not done yet is the useful one to offer.
    [picked, setPicked] = useState(nav.sit?.key ?? null),
    p = papers.find((x) => x.key === picked) ?? papers.find((x) => !triesOf(state, s.id, x.key).length) ?? papers[0],
    [got, setGot] = useState(null),
    [max, setMax] = useState(null),
    [date, setDate] = useState(day),
    [saved, setSaved] = useState(null)
  const close = () => setNav({ dialog: null })
  if (!s) return null
  const minutes = s.pack.theory.minutes,
    full = max ?? s.theoryMarks ?? 80,
    over = got !== null && got > full
  const save = (e) => {
    e.preventDefault()
    if (got === null || over || !date) return
    const row = { id: uid(), group: p.name, date, subjectId: s.id, got, max: full, paper: p.key }
    update((x) => active({ ...x, mocks: [...x.mocks, row] }, day))
    if (store.state.timer?.paper === p.key) patch({ timer: null })
    setSaved(row)
    setGot(null)
  }
  return (
    <Dialog title="Sit an official paper" onClose={close} wide>
      <div className="stack sit">
        <div className="grid2">
          <Field label="Subject">
            <select
              value={s.id}
              onChange={(e) => {
                setSubject(e.target.value)
                setPicked(null)
                setSaved(null)
                setMax(null)
              }}
            >
              {have.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Paper">
            <select
              value={p.key}
              onChange={(e) => {
                setPicked(e.target.value)
                setSaved(null)
              }}
            >
              {papers.map((x) => {
                const t = triesOf(state, s.id, x.key)[0]
                return (
                  <option key={x.key} value={x.key}>
                    {x.name}
                    {t && ` (done, ${t.got} of ${t.max})`}
                  </option>
                )
              })}
            </select>
          </Field>
        </div>
        <ol className="steps">
          <li>
            <b>Open the paper</b>
            <a href={p.paper} target="_blank" rel="noreferrer">
              {p.name}
            </a>{' '}
            on the CBSE site.{p.zip && ' It is a ZIP file with every set. Pick one set.'}
          </li>
          <li>
            <b>Start the clock</b>
            {minutes ? `The real paper gives you ${mins(minutes)}.` : 'CBSE’s syllabus does not say how long it is.'}
            {minutes && (
              <button
                className="main"
                onClick={() => {
                  wakeSound()
                  startTimer(newTimer(minutes, 10, { subjectId: s.id, paper: p.key }))
                  setNav({ dialog: 'drive' })
                }}
              >
                Start {mins(minutes)}
              </button>
            )}
          </li>
          <li>
            <b>Mark it yourself</b>
            {p.scheme ? (
              <>
                Use the{' '}
                <a href={p.scheme} target="_blank" rel="noreferrer">
                  official marking scheme
                </a>
                , step by step.
              </>
            ) : (
              'CBSE has no marking scheme for this paper on its site.'
            )}
          </li>
        </ol>
        {saved ? (
          <div className="notice" role="status">
            <p>
              <b>
                {saved.got} of {saved.max} saved.
              </b>{' '}
              Log what you missed while you remember it. Those questions come back on Today.
            </p>
            <div className="row">
              <button className="main" onClick={() => go('progress', 'mistakes', { log: { subjectId: s.id } })}>
                Log my mistakes
              </button>
              <button onClick={() => go('progress', 'mocks')}>See my scores</button>
            </div>
          </div>
        ) : (
          <form className="panel stack" onSubmit={save}>
            <h3>Save my marks</h3>
            <div className="grid2">
              <Field label="Marks">
                <NumberInput label="Marks" value={got} step={0.5} onChange={setGot} />
              </Field>
              <Field label="Out of">
                <NumberInput label="Out of" value={full} min={1} max={200} onChange={(v) => setMax(v)} />
              </Field>
              <Field label="Date">
                <input type="date" required value={date} max={day} onChange={(e) => setDate(e.target.value)} />
              </Field>
            </div>
            {over && <p role="alert">Marks cannot be more than the maximum.</p>}
            <button className="main" disabled={got === null || over}>
              Save marks
            </button>
          </form>
        )}
        <Tries s={s} papers={papers} />
      </div>
    </Dialog>
  )
}
function Tries({ s, papers }) {
  const state = useAppState(),
    done = papers.flatMap((p) => triesOf(state, s.id, p.key).map((t) => ({ ...t, name: p.name })))
  if (!done.length) return null
  return (
    <section>
      <h3>
        {s.name} papers done <small>{new Set(done.map((d) => d.paper)).size + ` of ${papers.length}`}</small>
      </h3>
      <ul className="lines">
        {done.map((d) => (
          <li key={d.id}>
            <div>
              <b>{d.name}</b>
              <small>{nice(d.date)}</small>
            </div>
            <span className="score">
              {d.got} of {d.max}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
