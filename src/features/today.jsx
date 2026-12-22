import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { addTask, active, newTimer, patch, startTimer } from '../app/actions'
import { useData } from '../app/data'
import { install, installed, isApple, useInstall } from '../app/install'
import { go, useNav, useSeg } from '../app/nav'
import { daysBetween, inDays, mins, nice, timeRange } from '../engine/dates'
import { streak } from '../engine/planner'
import { answerReview } from '../engine/revision'
import { suggestions, topThree } from '../engine/score'
import { subjectProgress } from '../engine/subject'
import { store, update, useAppState } from '../storage/store'
import { Empty, Icon, Route, Seg, useWide } from '../ui/kit'
import { downloadBackup } from './backup'
import { checksOf } from './checks'
import { Planner, TaskDialog, TaskRow, usePlan } from './planner'
import { FocusTimer, wakeSound } from './timer'

const SavedQuestion = lazy(() => import('./saved-question'))

function Reviews() {
  const state = useAppState(),
    { day, exam, chapterName } = useData(),
    [open, setOpen] = useState('')
  const due = state.reviews.filter((r) => r.due <= day),
    later = state.reviews.filter((r) => r.due > day).sort((a, b) => (a.due < b.due ? -1 : 1))[0]
  if (!state.reviews.length) return null
  const answer = (r, right) => {
    const next = answerReview(r, right, day, exam(r.subjectId)?.date ?? null)
    update((s) => active({ ...s, reviews: s.reviews.flatMap((x) => (x.id !== r.id ? [x] : next ? [next] : [])) }, day))
  }
  return (
    <section className="card" aria-label="Questions to try again">
      <h2>Try again{due.length ? ` (${due.length})` : ''}</h2>
      {due.length === 0 && later && <p>Nothing due. The next one returns {inDays(daysBetween(day, later.due))}.</p>}
      <ul className="plain">
        {due.slice(0, 8).map((r) => (
          <li key={r.id} className="review">
            <b>{r.ref ? (chapterName(r.chapterId) ?? r.label) : r.label}</b>
            <small>
              {chapterName(r.chapterId)} · missed {inDays(daysBetween(day, r.missedOn))}
            </small>
            {r.ref &&
              (open === r.id ? (
                <Suspense fallback={null}>
                  <SavedQuestion refer={r.ref} />
                </Suspense>
              ) : (
                <button onClick={() => setOpen(r.id)}>Show the question</button>
              ))}
            <div className="row">
              <button onClick={() => answer(r, true)}>Got it right</button>
              <button onClick={() => answer(r, false)}>Missed it again</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
function Reminders() {
  const s = useAppState(),
    { day } = useData(),
    prompt = useInstall(),
    [hide, setHide] = useState(false)
  const work = Object.keys(s.activity).length
  const old = work >= 3 && (!s.lastBackup || daysBetween(s.lastBackup, day) >= 14)
  if (hide || (!old && !(prompt && work >= 2) && !(isApple() && !installed() && work >= 2))) return null
  return (
    <section className="notice">
      {old ? (
        <p>
          <b>Keep a copy of your progress.</b> It lives only on this device, and {isApple() ? 'Safari' : 'a browser'}{' '}
          can clear it.
        </p>
      ) : (
        <p>
          <b>Install Pariksha Path.</b>{' '}
          {prompt
            ? 'It opens from your Home Screen and its data is safer.'
            : 'Download a backup, tap Share, then Add to Home Screen, and restore the backup there. The installed app has its own storage.'}
        </p>
      )}
      <div className="row">
        {prompt && !old ? (
          <button className="main" onClick={install}>
            Install
          </button>
        ) : (
          <button className="main" onClick={downloadBackup}>
            Download backup
          </button>
        )}
        <button onClick={() => setHide(true)}>Not now</button>
      </div>
    </section>
  )
}

export function Today() {
  const state = useAppState(),
    { subjects, day, exam, examDays, ready } = useData(),
    plan = usePlan(),
    nav = useNav()
  const [seg, setSeg] = useSeg('today', 'day'),
    [edit, setEdit] = useState(null),
    [msg, setMsg] = useState('')
  const ideas = useMemo(() => topThree(suggestions(subjects, state, examDays, day)), [subjects, state, day])
  const papers = subjects
    .map((s) => ({ s, e: exam(s.id) }))
    .filter((x) => x.e && x.e.date >= day)
    .sort((a, b) => (a.e.date < b.e.date ? -1 : 1))
  const progress = subjects.length ? subjects.reduce((a, s) => a + subjectProgress(s, state), 0) / subjects.length : 0
  const focus = state.sessions.filter((x) => x.date === day).reduce((a, x) => a + x.minutes, 0),
    run = streak(state.activity, day)
  const tasks = state.tasks.filter((t) => t.date === day)
  const due = subjects
    .flatMap((s) =>
      checksOf(s, state)
        .filter((c) => c.due && !c.done)
        .map((c) => ({ ...c, s })),
    )
    .sort((a, b) => (a.due < b.due ? -1 : 1))[0]
  const hour = new Date().getHours(),
    wide = useWide()
  useEffect(() => {
    if (nav.seg.today === 'focus') {
      document.getElementById('focus')?.scrollIntoView({ block: 'center' })
      setSeg('day')
    }
  }, [nav.seg.today])
  const tabs = <Seg label="Today views" value={seg === 'focus' ? 'day' : seg} onChange={setSeg} options={VIEWS} />
  if (seg === 'week')
    return (
      <>
        {tabs}
        <Planner />
      </>
    )
  if (seg === 'exams')
    return (
      <>
        {tabs}
        <Timetable />
      </>
    )
  const next = papers[0],
    left = next && examDays(next.s.id)
  return (
    <>
      {tabs}
      <div className="cols">
        <div className="col">
          <section className="hero" aria-label="Your path">
            <p className="hello">{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}</p>
            {next ? (
              <p className="count">
                <b>{left}</b>
                <span>
                  {left === 1 ? 'day' : 'days'} to {next.s.name}
                  <small>
                    {nice(next.e.date)}, {timeRange(next.e.start, next.e.minutes)}
                  </small>
                </span>
              </p>
            ) : (
              <p className="count">
                <span>
                  No exam dates yet<small>Add your school’s dates under Exams.</small>
                </span>
              </p>
            )}
            {papers.length > 0 && (
              <Route
                label="Papers ahead"
                stops={papers.slice(0, wide ? 7 : 5).map(({ s, e }) => {
                  const v = subjectProgress(s, state)
                  return {
                    id: s.id,
                    name: s.name,
                    value: v,
                    note: `${nice(e.date, { day: 'numeric', month: 'short' })}${wide ? `, ${Math.round(v * 100)}% ready` : ''}`,
                  }
                })}
              />
            )}
            <dl className="stats">
              <div>
                <dt>Syllabus</dt>
                <dd>{Math.round(progress * 100)}%</dd>
              </div>
              <div>
                <dt>Focus</dt>
                <dd>{mins(focus)}</dd>
              </div>
              <div>
                <dt>Day streak</dt>
                <dd>{run}</dd>
              </div>
              <div>
                <dt>Papers left</dt>
                <dd>{papers.length}</dd>
              </div>
            </dl>
          </section>
          <div className="quick">
            <button
              className="main"
              onClick={() => {
                wakeSound()
                startTimer(newTimer(25, 5))
                go('today', 'focus')
              }}
            >
              <Icon name="play" size={18} />
              25 min focus
            </button>
            <button
              onClick={() => {
                const n = plan([day])
                setMsg(n ? `Added ${n} ${n === 1 ? 'task' : 'tasks'} for today.` : 'Today is already full.')
              }}
            >
              Plan my day
            </button>
            <button onClick={() => go('practice')}>Practice test</button>
          </div>
          {msg && <p role="status">{msg}</p>}
          <section className="block" aria-label="Suggested next">
            <h2>Your next marks</h2>
            {!ideas.length && ready && (
              <Empty>Nothing to suggest. Add a subject in Syllabus, or enjoy the break.</Empty>
            )}
            <ol className="ideas">
              {ideas.map((i) => {
                const has = tasks.some((t) => t.chapterId === i.chapterId)
                return (
                  <li key={i.chapterId} className="card">
                    <small>{i.subject.name}</small>
                    <h3>
                      {i.action} {i.name}
                    </h3>
                    <p>{i.why}</p>
                    <div className="row">
                      <button
                        className="soft"
                        disabled={has}
                        onClick={() =>
                          addTask({
                            date: day,
                            title: `${i.action} ${i.name}`,
                            subjectId: i.subject.id,
                            chapterId: i.chapterId,
                            minutes: i.minutes,
                          })
                        }
                      >
                        {has ? 'In today’s plan' : `Add, ${i.minutes} min`}
                      </button>
                      <button
                        className="ghost"
                        aria-label={`Open ${i.name}`}
                        onClick={() => go('syllabus', 'chapters', { subject: i.subject.id })}
                      >
                        Open
                      </button>
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>
          <section className="card" aria-label="Today's tasks">
            <div className="row between">
              <h2>Today’s plan</h2>
              <button className="soft" onClick={() => setEdit({})}>
                <Icon name="plus" size={18} />
                Add
              </button>
            </div>
            {tasks.length ? (
              <ul className="tasks">
                {tasks.map((t) => (
                  <TaskRow key={t.id} task={t} onEdit={(x) => setEdit({ task: x })} />
                ))}
              </ul>
            ) : (
              <Empty>No tasks yet. Add one, or use “Plan my day”.</Empty>
            )}
          </section>
        </div>
        <div className="col rail">
          <FocusTimer />
          <Reviews />
          {due && (
            <section className="card">
              <small>
                {due.s.name}, due {inDays(daysBetween(day, due.due))}
              </small>
              <h3>{due.text}</h3>
              <button className="soft" onClick={() => go('syllabus', 'projects', { subject: due.s.id })}>
                Open checklist
              </button>
            </section>
          )}
          <Reminders />
        </div>
      </div>
      {edit && <TaskDialog task={edit.task} date={day} onClose={() => setEdit(null)} />}
    </>
  )
}
const VIEWS = [
  ['day', 'Today'],
  ['week', 'Week'],
  ['exams', 'Exams'],
]

function Timetable() {
  const { subjects, exam, examDays } = useData(),
    state = useAppState()
  const rows = [...subjects].sort((a, b) => ((exam(a.id)?.date ?? '9') < (exam(b.id)?.date ?? '9') ? -1 : 1))
  const set = (id, x) => {
    const old = exam(id) ?? {
        date: '',
        start: '10:30',
        minutes: subjects.find((s) => s.id === id)?.pack?.theory.minutes ?? 180,
      },
      v = { ...old, ...x }
    patch({ exams: { ...store.state.exams, [id]: v.date ? v : null } })
  }
  return (
    <>
      <p>
        Class 10 and 12 dates come from the official CBSE date sheet for 2027. Class 9 and 11 dates are set by your
        school, so add them here.
      </p>
      <ul className="plain tiles">
        {rows.map((s) => {
          const e = exam(s.id),
            d = examDays(s.id)
          return (
            <li key={s.id} className="card">
              <div className="row between">
                <h3>
                  {s.name}
                  {s.code && <small> ({s.code})</small>}
                </h3>
                <b>
                  {d === null
                    ? 'No date'
                    : d < 0
                      ? 'Done'
                      : d === 0
                        ? 'Today'
                        : `${d} ${d === 1 ? 'day' : 'days'} left`}
                </b>
              </div>
              {e && (
                <p>
                  {nice(e.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })},{' '}
                  {timeRange(e.start, e.minutes)} ({mins(e.minutes)})
                </p>
              )}
              <details>
                <summary>Change date</summary>
                <div className="grid2">
                  <label className="field">
                    <span>Date</span>
                    <input type="date" value={e?.date ?? ''} onChange={(x) => set(s.id, { date: x.target.value })} />
                  </label>
                  <label className="field">
                    <span>Start</span>
                    <input
                      type="time"
                      value={e?.start ?? '10:30'}
                      disabled={!e}
                      onChange={(x) => x.target.value && set(s.id, { start: x.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Minutes</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={15}
                      max={300}
                      disabled={!e}
                      value={e?.minutes ?? 180}
                      onChange={(x) => {
                        const v = Number(x.target.value)
                        if (v > 0) set(s.id, { minutes: Math.min(300, v) })
                      }}
                    />
                  </label>
                </div>
                {state.exams[s.id] !== undefined && (
                  <button
                    onClick={() => {
                      const { [s.id]: _, ...rest } = store.state.exams
                      patch({ exams: rest })
                    }}
                  >
                    Use the official date
                  </button>
                )}
              </details>
            </li>
          )
        })}
      </ul>
    </>
  )
}
