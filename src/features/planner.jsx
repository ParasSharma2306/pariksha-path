import { saveFile } from '../app/file'
import { calendar } from '../engine/calendar'
import { useState } from 'react'
import { addTask, editTask, remove, toggleTask } from '../app/actions'
import { useData } from '../app/data'
import { addDays, mins, nice, weekOf } from '../engine/dates'
import { generatePlan, mockAverage, weekStats } from '../engine/planner'
import { suggestions } from '../engine/score'
import { store, update, useAppState } from '../storage/store'
import { Bar, Dialog, Field, Icon, NumberInput, Odo } from '../ui/kit'
import { toast } from '../ui/toast'
import { drive } from './timer'

export function usePlan() {
  const { subjects, day, exam, examDays } = useData()
  return (days) => {
    const s = store.state
    const made = generatePlan({
      days: days.filter((d) => d >= day),
      dailyMinutes: s.profile.dailyMinutes,
      weekendMinutes: s.profile.weekendMinutes,
      existing: s.tasks,
      ideas: suggestions(subjects, s, examDays, day),
      averages: Object.fromEntries(subjects.map((x) => [x.id, mockAverage(s, x.id)])),
      examDates: Object.fromEntries(subjects.map((x) => [x.id, exam(x.id)?.date ?? null])),
    })
    update((x) => ({ ...x, tasks: [...x.tasks, ...made] }))
    return made.length
  }
}
const start = (t) => drive(null, { subjectId: t.subjectId, chapterId: t.chapterId, taskId: t.id })

const STEP = { study: 'Study', pyq: 'PYQs', rev: 'Revision' }
export function TaskRow({ task, days, onEdit }) {
  const { subject, chapterName } = useData()
  return (
    <li
      className="task"
      data-done={task.done}
      draggable={!!days}
      onDragStart={(e) => e.dataTransfer.setData('text/plain', task.id)}
    >
      <label className="tick">
        <input
          type="checkbox"
          checked={task.done}
          onChange={() => {
            const step = toggleTask(task.id)
            if (step) toast(`${STEP[step]} is ticked for ${chapterName(task.chapterId) ?? 'the chapter'} too.`)
          }}
          aria-label={`Done: ${task.title}`}
        />
      </label>
      <button className="task-text" onClick={() => onEdit(task)}>
        <b>{task.title}</b>
        <small>
          {[
            subject(task.subjectId)?.name,
            mins(task.minutes),
            task.carriedFrom && `carried over from ${nice(task.carriedFrom)}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </small>
      </button>
      {days && (
        <select
          className="move"
          aria-label={`Move ${task.title} to another day`}
          value={task.date}
          onChange={(e) => editTask(task.id, { date: e.target.value, carriedFrom: undefined })}
        >
          {[...new Set([task.date, ...days])].sort().map((d) => (
            <option key={d} value={d}>
              {nice(d, { weekday: 'short', day: 'numeric' })}
            </option>
          ))}
        </select>
      )}
      {!task.done && (
        <button className="icon" aria-label={`Start the timer for ${task.title}`} onClick={() => start(task)}>
          <Icon name="play" />
        </button>
      )}
    </li>
  )
}
export function TaskDialog({ task, date, onClose }) {
  const { subjects } = useData()
  const [t, set] = useState({
    title: task?.title ?? '',
    date: task?.date ?? date,
    minutes: task?.minutes ?? 30,
    subjectId: task?.subjectId ?? '',
    chapterId: task?.chapterId ?? '',
  })
  const s = subjects.find((x) => x.id === t.subjectId),
    chapter = s?.chapters.find((c) => c.id === t.chapterId)
  const title = t.title.trim() || (chapter ? `Study ${chapter.name}` : '')
  const save = () => {
    const v = { ...t, title, subjectId: t.subjectId || undefined, chapterId: t.chapterId || undefined }
    // The step belongs to the chapter it was planned for. A new task without its own words means "study this".
    if (task ? task.chapterId !== v.chapterId : v.chapterId && !t.title.trim()) v.step = task ? undefined : 'study'
    if (task) editTask(task.id, v)
    else addTask(v)
    onClose()
  }
  return (
    <Dialog title={task ? 'Edit task' : 'New task'} onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (title && t.date) save()
        }}
      >
        <Field label="What will you do?">
          <input
            value={t.title}
            placeholder={chapter ? title : ''}
            onChange={(e) => set({ ...t, title: e.target.value })}
          />
        </Field>
        <div className="grid2">
          <Field label="Subject">
            <select value={t.subjectId} onChange={(e) => set({ ...t, subjectId: e.target.value, chapterId: '' })}>
              <option value="">None</option>
              {subjects.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Chapter">
            <select disabled={!s} value={t.chapterId} onChange={(e) => set({ ...t, chapterId: e.target.value })}>
              <option value="">None</option>
              {s?.chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Day">
            <input type="date" required value={t.date} onChange={(e) => set({ ...t, date: e.target.value })} />
          </Field>
          <Field label="Minutes">
            <NumberInput
              label="Minutes"
              min={5}
              max={600}
              value={t.minutes}
              onChange={(v) => set({ ...t, minutes: v ?? 30 })}
            />
          </Field>
        </div>
        <div className="row">
          <button className="main" disabled={!title}>
            Save
          </button>
          {task && (
            <button
              type="button"
              onClick={() => {
                remove('tasks', task.id, 'Task')
                onClose()
              }}
            >
              Delete task
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}

const HOURS = [60, 90, 120, 180, 240, 300, 360, 480]
const hours = (m) => `${m / 60} ${m === 60 ? 'hour' : 'hours'}`
const profile = (x) => update((s) => ({ ...s, profile: { ...s.profile, ...x } }))

export function Planner() {
  const state = useAppState(),
    { day, subject } = useData(),
    plan = usePlan()
  const [at, setAt] = useState(day),
    [open, setOpen] = useState(null),
    [over, setOver] = useState('')
  const week = weekOf(at),
    st = weekStats(state.tasks, state.sessions, at),
    next = [...week, ...weekOf(addDays(at, 7))].filter((d) => d >= day)
  const ahead = state.tasks.filter((t) => !t.done && t.date >= day && week.includes(t.date))
  const top = Math.max(1, ...st.bySubject.map((x) => x.minutes))
  const say = (n) =>
    toast(
      n
        ? `Added ${n} ${n === 1 ? 'task' : 'tasks'}.`
        : 'Nothing to add. These days are already full, or every chapter is planned.',
    )
  return (
    <>
      <section className="planner" aria-label="Week planner">
        <div className="row between">
          <button className="icon" aria-label="Previous week" onClick={() => setAt(addDays(at, -7))}>
            <Icon name="left" />
          </button>
          <h2>
            {nice(week[0], { day: 'numeric', month: 'short' })} to {nice(week[6], { day: 'numeric', month: 'short' })}
          </h2>
          <button className="icon" aria-label="Next week" onClick={() => setAt(addDays(at, 7))}>
            <Icon name="right" />
          </button>
        </div>
        <div className="targets">
          <Field label="Daily study target">
            <select
              value={state.profile.dailyMinutes}
              onChange={(e) => profile({ dailyMinutes: Number(e.target.value) })}
            >
              {HOURS.map((m) => (
                <option key={m} value={m}>
                  {hours(m)} a day
                </option>
              ))}
            </select>
          </Field>
          <Field label="Saturday and Sunday">
            <select
              value={state.profile.weekendMinutes ?? ''}
              onChange={(e) => profile({ weekendMinutes: e.target.value === '' ? null : Number(e.target.value) })}
            >
              <option value="">The same</option>
              <option value={0}>Rest</option>
              {HOURS.map((m) => (
                <option key={m} value={m}>
                  {hours(m)} a day
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="row">
          <button className="main" disabled={week[6] < day} onClick={() => say(plan(week))}>
            Plan this week for me
          </button>
          {!week.includes(day) && <button onClick={() => setAt(day)}>Back to this week</button>}
          {ahead.length > 0 && (
            <button
              onClick={() => {
                saveFile('week-plan.ics', calendar({ tasks: ahead, now: new Date() }), 'text/calendar')
                toast('Calendar file saved. Open it to add your week.')
              }}
            >
              Add this week to a calendar
            </button>
          )}
          {ahead.length > 0 && <button onClick={() => print()}>Print</button>}
        </div>
        <p className="fine">
          Fills each day up to your target. Subjects with lower mock marks get more time. Unfinished tasks move to the
          next day.
        </p>
        <div className="week">
          {week.map((d) => {
            const list = state.tasks.filter((t) => t.date === d)
            return (
              <section
                key={d}
                data-today={d === day}
                data-over={over === d}
                aria-label={nice(d)}
                onDragOver={(e) => {
                  e.preventDefault()
                  setOver(d)
                }}
                onDragLeave={() => setOver('')}
                onDrop={(e) => {
                  e.preventDefault()
                  setOver('')
                  const id = e.dataTransfer.getData('text/plain')
                  if (state.tasks.some((t) => t.id === id)) editTask(id, { date: d, carriedFrom: undefined })
                }}
              >
                <div className="row between">
                  <h3 aria-current={d === day ? 'date' : undefined}>
                    {nice(d)}
                    {d === day && <i> (today)</i>}
                  </h3>
                  <small>{mins(list.reduce((a, t) => a + t.minutes, 0))}</small>
                  <button className="icon" aria-label={`Add a task on ${nice(d)}`} onClick={() => setOpen({ date: d })}>
                    <Icon name="plus" />
                  </button>
                </div>
                {list.length > 0 && (
                  <ul className="tasks">
                    {list.map((t) => (
                      <TaskRow key={t.id} task={t} days={next} onEdit={(x) => setOpen({ task: x, date: d })} />
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      </section>
      <section className="card" aria-label="This week in numbers">
        <h2>Week in numbers</h2>
        <dl className="stats">
          <div>
            <dt>Assigned</dt>
            <dd>
              <Odo>{st.assigned}</Odo>
            </dd>
          </div>
          <div>
            <dt>Completed</dt>
            <dd>
              <Odo>{st.completed}</Odo>
            </dd>
          </div>
          <div>
            <dt>Remaining</dt>
            <dd>
              <Odo>{st.remaining}</Odo>
            </dd>
          </div>
          <div>
            <dt>Estimated time</dt>
            <dd>{mins(st.estimated)}</dd>
          </div>
          <div>
            <dt>Focus time</dt>
            <dd>{mins(st.focus)}</dd>
          </div>
          <div>
            <dt>Days studied</dt>
            <dd>{st.activeDays} of 7</dd>
          </div>
        </dl>
        {st.best ? (
          <>
            <p>
              Most time went to <b>{subject(st.best)?.name ?? 'a removed subject'}</b>.
            </p>
            <ul className="bars">
              {st.bySubject.map((x) => {
                const name = subject(x.id)?.name ?? 'Removed subject'
                return (
                  <li key={x.id}>
                    <span>{name}</span>
                    <span>{mins(x.minutes)}</span>
                    <Bar value={x.minutes / top} label={name} />
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <p className="empty">Link the timer to a subject to see where your time goes.</p>
        )}
      </section>
      {open && <TaskDialog {...open} onClose={() => setOpen(null)} />}
    </>
  )
}
