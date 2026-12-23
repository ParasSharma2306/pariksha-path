import { useState } from 'react'
import { addSession, remove } from '../app/actions'
import { useData } from '../app/data'
import { setNav } from '../app/nav'
import { mins, nice } from '../engine/dates'
import { useAppState } from '../storage/store'
import { Dialog, Field, Icon, NumberInput } from '../ui/kit'
import { toast } from '../ui/toast'
import './sheets.css'

/** Study time without the timer, and a way to take out a session that was left running. */
export default function TimeLog() {
  const { subjects, subject, chapterName, day } = useData(),
    { sessions } = useAppState()
  const [f, setF] = useState({ date: day, minutes: 30, subjectId: subjects[0]?.id ?? '', chapterId: '' }),
    s = subject(f.subjectId)
  const list = sessions
    .map((x, i) => ({ ...x, i }))
    .sort((a, b) => (a.date === b.date ? b.i - a.i : a.date < b.date ? 1 : -1))
    .slice(0, 12)
  return (
    <Dialog title="Study time" onClose={() => setNav({ dialog: null })} wide>
      <div className="stack">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (!f.minutes || !f.date || f.date > day) return
            addSession({ ...f, subjectId: f.subjectId || undefined, chapterId: f.chapterId || undefined })
            toast(`${mins(f.minutes)} added.`)
          }}
        >
          <p>Studied without the timer? Add it here, so your week and your streak are right.</p>
          <div className="grid2">
            <Field label="Subject">
              <select value={f.subjectId} onChange={(e) => setF({ ...f, subjectId: e.target.value, chapterId: '' })}>
                <option value="">Not linked</option>
                {subjects.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Chapter">
              <select disabled={!s} value={f.chapterId} onChange={(e) => setF({ ...f, chapterId: e.target.value })}>
                <option value="">Any chapter</option>
                {s?.chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Day">
              <input
                type="date"
                required
                max={day}
                value={f.date}
                onChange={(e) => setF({ ...f, date: e.target.value })}
              />
            </Field>
            <Field label="Minutes">
              <NumberInput
                label="Minutes"
                min={1}
                max={720}
                value={f.minutes}
                onChange={(minutes) => setF({ ...f, minutes })}
              />
            </Field>
          </div>
          <button className="main" disabled={!f.minutes}>
            Add time
          </button>
        </form>
        {list.length > 0 && (
          <section>
            <h3>Latest</h3>
            <ul className="lines">
              {list.map((x) => (
                <li key={x.id}>
                  <div>
                    <b>{chapterName(x.chapterId) ?? subject(x.subjectId)?.name ?? 'Not linked'}</b>
                    <small>
                      {nice(x.date)}, {mins(x.minutes)}
                      {x.byHand && ', added by hand'}
                    </small>
                  </div>
                  <button
                    className="icon"
                    aria-label={`Delete ${mins(x.minutes)} on ${nice(x.date)}`}
                    onClick={() => remove('sessions', x.id, 'Session')}
                  >
                    <Icon name="close" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Dialog>
  )
}
