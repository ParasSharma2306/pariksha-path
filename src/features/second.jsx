import { patch } from '../app/actions'
import { useData } from '../app/data'
import { mockAverage } from '../engine/planner'
import { subjectProgress } from '../engine/subject'
import { store, useAppState } from '../storage/store'
import { Field } from '../ui/kit'

export function SecondExam() {
  const state = useAppState(),
    { subjects, exam } = useData(),
    { picks, date } = state.second
  const set = (x) => patch({ second: { ...store.state.second, ...x } })
  const open = subjects
    .filter((s) => s.class === 10)
    .map((s) => ({ s, avg: mockAverage(state, s.id), done: subjectProgress(s, state) }))
    .sort((a, b) => (a.avg ?? a.done) - (b.avg ?? b.done))
  const use = () => {
    const exams = { ...store.state.exams }
    for (const id of picks)
      exams[id] = { date: date, start: exam(id)?.start ?? '10:30', minutes: exam(id)?.minutes ?? 180 }
    patch({ exams })
  }
  return (
    <>
      <section className="card">
        <h2>Second board exam</h2>
        <p className="notice">
          <b>Not confirmed for 2027.</b> CBSE has not published the 2027 dates. These rules are from the 2026
          notification and may change.
        </p>
        <ul>
          <li>The first exam is compulsory for everyone.</li>
          <li>
            If you pass, you may improve up to three subjects out of Science, Maths, Social Science and languages.
          </li>
          <li>If you miss three or more subjects in the first exam, you cannot take the second one.</li>
        </ul>
        <a
          href="https://www.cbse.gov.in/cbsenew/documents/Notification_Two_Board_Examinations_Class_X_14022026.pdf"
          target="_blank"
          rel="noreferrer"
        >
          CBSE notification, 14 February 2026
        </a>
      </section>
      <section className="card stack">
        <h2>Which would you improve?</h2>
        <p>Lowest first, by mock average or syllabus done. Choose up to three.</p>
        <div className="picks">
          {open.map(({ s, avg, done }) => {
            const on = picks.includes(s.id)
            return (
              <label key={s.id}>
                <input
                  type="checkbox"
                  checked={on}
                  disabled={!on && picks.length >= 3}
                  onChange={() => set({ picks: on ? picks.filter((x) => x !== s.id) : [...picks, s.id] })}
                />
                <span>
                  <b>{s.name}</b>
                  <small>
                    {avg !== null
                      ? `Mock average ${Math.round(avg * 100)}%`
                      : `No mocks yet, ${Math.round(done * 100)}% of syllabus done`}
                  </small>
                </span>
              </label>
            )
          })}
        </div>
        <Field label="Date, once CBSE announces it">
          <input type="date" value={date ?? ''} onChange={(e) => set({ date: e.target.value || null })} />
        </Field>
        <button className="main" disabled={!picks.length || !date} onClick={use}>
          Use this date in my countdown
        </button>
        <p className="fine">Do this after your first exam. It replaces the exam date of the subjects you picked.</p>
      </section>
    </>
  )
}
