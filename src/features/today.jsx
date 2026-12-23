import { useEffect, useMemo, useState } from 'react'
import { addTask, patch, revisedToday } from '../app/actions'
import { useData } from '../app/data'
import { note, setNote } from '../app/device'
import { saveFile } from '../app/file'
import { install, installed, isApple, useInstall } from '../app/install'
import { go, openChapter, setNav, still, useNav, useSeg } from '../app/nav'
import { calendar } from '../engine/calendar'
import { dueCards, ownCards } from '../engine/cards'
import { addDays, daysBetween, inDays, isWeekend, mins, nice, timeRange } from '../engine/dates'
import { streak } from '../engine/planner'
import { chapterDue, lastTouch } from '../engine/revision'
import { suggestions, topThree } from '../engine/score'
import { examined, subjectProgress } from '../engine/subject'
import { store, useAppState } from '../storage/store'
import { Empty, Icon, Odo, Seg, Trip, useWide } from '../ui/kit'
import { Rest } from '../ui/rest'
import { Milestone, Road } from '../ui/road'
import { stonesShown } from '../ui/road-plan'
import { downloadBackup } from './backup'
import { checksOf } from './checks'
import { Planner, TaskDialog, TaskRow, usePlan } from './planner'
import { ReviewList } from './reviews'
import { toast } from '../ui/toast'
import { drive, FocusTimer } from './timer'

function Reviews() {
  const { reviews } = useAppState(),
    { day } = useData()
  const due = reviews.filter((r) => r.due <= day),
    later = reviews.filter((r) => r.due > day).sort((a, b) => (a.due < b.due ? -1 : 1))[0]
  if (!reviews.length) return null
  return (
    <section className="card" aria-label="Questions to try again">
      <h2>Try again{due.length ? ` (${due.length})` : ''}</h2>
      {due.length === 0 && later && <p>Nothing due. The next one returns {inDays(daysBetween(day, later.due))}.</p>}
      <ReviewList list={due.slice(0, 8)} />
    </section>
  )
}
/** Chapters studied a while ago, and cards that are due. */
function Again() {
  const state = useAppState(),
    { subjects, day, exam, examDays } = useData(),
    [all, setAll] = useState(false)
  const list = subjects
      .filter((s) => !(examDays(s.id) < 0))
      .flatMap((s) =>
        examined(s.chapters).map((c) => {
          const st = state.chapters[c.id]
          return { c, s, due: chapterDue(st, exam(s.id)?.date ?? null), last: lastTouch(st) }
        }),
      )
      .filter((x) => x.due && x.due <= day)
      .sort((a, b) => (a.due < b.due ? -1 : 1)),
    cards = dueCards(
      ownCards(
        subjects.flatMap((s) => s.cards),
        state,
      ),
      state.learn,
      day,
    ).length
  if (!list.length && !cards) return null
  return (
    <section className="card" aria-label="Time to revise">
      {cards > 0 && (
        <div className="row between cards-due">
          <h2>
            {cards} {cards === 1 ? 'card' : 'cards'} due
          </h2>
          <button className="soft" onClick={() => setNav({ dialog: 'study', study: null })}>
            Study cards
          </button>
        </div>
      )}
      {list.length > 0 && (
        <>
          <h2>Time to revise</h2>
          <ul className="lines">
            {list.slice(0, all ? 40 : 3).map(({ c, s, last }) => (
              <li key={c.id}>
                <div>
                  <button className="chapter-name" onClick={() => openChapter(c.id)}>
                    {c.name}
                  </button>
                  <small>
                    {s.name}, last done {inDays(-daysBetween(last, day))}
                  </small>
                </div>
                <button
                  onClick={() => {
                    revisedToday(c.id)
                    toast('Marked as revised today.')
                  }}
                >
                  Revised<span className="sr">: {c.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {list.length > 3 && !all && (
            <button className="ghost" onClick={() => setAll(true)}>
              Show {list.length - 3} more
            </button>
          )}
        </>
      )}
    </section>
  )
}
function Reminders() {
  const s = useAppState(),
    { day } = useData(),
    prompt = useInstall(),
    [hide, setHide] = useState(() => note('later') > day)
  const work = Object.keys(s.activity).length,
    // What would be lost: everything done since the last backup.
    since = Object.entries(s.activity).filter(([d]) => !s.lastBackup || d > s.lastBackup),
    done = since.reduce((a, [, n]) => a + n, 0),
    old = (since.length >= 3 || done >= 15) && (!s.lastBackup || daysBetween(s.lastBackup, day) >= 7)
  if (hide || (!old && !(prompt && work >= 2) && !(isApple() && !installed() && work >= 2))) return null
  return (
    <section className="notice">
      {old ? (
        <p>
          <b>Keep a copy of your progress.</b> {done} {done === 1 ? 'thing' : 'things'} you did{' '}
          {s.lastBackup ? 'since your last backup' : 'so far'} are only on this device, and{' '}
          {isApple() ? 'Safari' : 'a browser'} can clear them.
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
        <button
          onClick={() => {
            setNote('later', addDays(day, 3))
            setHide(true)
          }}
        >
          Not now
        </button>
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
    [edit, setEdit] = useState(null)
  const ideas = useMemo(() => topThree(suggestions(subjects, state, examDays, day)), [subjects, state, day])
  const papers = subjects
    .map((s) => ({ s, e: exam(s.id) }))
    .filter((x) => x.e && x.e.date >= day)
    .sort((a, b) => (a.e.date < b.e.date ? -1 : 1))
  const progress = subjects.length ? subjects.reduce((a, s) => a + subjectProgress(s, state), 0) / subjects.length : 0
  const run = streak(state.activity, day)
  const tasks = state.tasks.filter((t) => t.date === day)
  const due = subjects
    .flatMap((s) =>
      checksOf(s, state)
        .filter((c) => c.due && !c.done)
        .map((c) => ({ ...c, s })),
    )
    .sort((a, b) => (a.due < b.due ? -1 : 1))[0]
  const wide = useWide()
  useEffect(() => {
    if (nav.seg.today === 'focus') {
      setNav({ seg: { ...nav.seg, today: 'day' } })
      document.getElementById('focus')?.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' })
    }
  }, [nav.seg.today])
  const tabs = <Seg views label="Today views" value={seg === 'focus' ? 'day' : seg} onChange={setSeg} options={VIEWS} />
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
  const over = !papers.length && subjects.some((s) => exam(s.id)),
    next = papers[0],
    left = next && examDays(next.s.id),
    // Classes 9 and 11: the school sets the dates, so nothing is known yet.
    undated = ready && !papers.length && !over && subjects.length > 0,
    short = (d) => nice(d, { day: 'numeric', month: 'short' })
  const more = Math.max(0, papers.length - stonesShown(innerWidth))
  const near = next
    ? {
        big: left ? String(left) : 'Now',
        lead: left ? `${left === 1 ? 'day' : 'days'} to` : 'exam day for',
        name: next.s.name,
        note: `${short(next.e.date)}, ${timeRange(next.e.start, next.e.minutes).split(' to ')[0]}`,
      }
    : over
      ? { big: '0', lead: 'papers left', name: 'All done', note: 'Well travelled' }
      : { big: '?', lead: 'days to your', name: 'First exam', note: 'No date yet' }
  const stops = papers.length
    ? papers.map(({ s, e }) => {
        const value = subjectProgress(s, state),
          days = examDays(s.id),
          pct = Math.round(value * 100)
        return {
          id: s.id,
          name: s.name,
          days,
          value,
          date: short(e.date),
          note: wide ? `${short(e.date)}, ${pct}% covered` : short(e.date),
          text: `${s.name}: ${inDays(days)}, ${nice(e.date)}, ${timeRange(e.start, e.minutes)}. ${pct}% of the syllabus covered.`,
        }
      })
    : [
        {
          id: 'none',
          value: progress,
          text: over ? 'All your papers are over.' : 'No exam dates yet. Add your school’s dates under Exams.',
        },
      ]
  const todo = (
    <section className="card" aria-label="Today's tasks">
      <div className="row between">
        <h2>Today’s plan</h2>
        <button className="soft" onClick={() => setEdit({})}>
          <Icon name="plus" size={18} />
          Add
        </button>
      </div>
      {tasks.length > 0 && (
        <Trip
          value={tasks.filter((t) => t.done).length / tasks.length}
          label={`${tasks.filter((t) => t.done).length} of ${tasks.length} tasks done`}
        />
      )}
      {tasks.length ? (
        <ul className="tasks">
          {tasks.map((t) => (
            <TaskRow key={t.id} task={t} onEdit={(x) => setEdit({ task: x })} />
          ))}
        </ul>
      ) : (
        <Rest>No tasks yet. Add one, or use “Plan my day”.</Rest>
      )}
    </section>
  )
  return (
    <>
      {tabs}
      <div className="cols">
        <div className="col">
          <Road
            stops={stops}
            near={near}
            onPick={(id) => go('syllabus', 'map', { subject: id })}
            rich={!state.prefs.lowPower}
            moving={state.prefs.motion && !state.prefs.lowPower}
            onToggle={
              state.prefs.lowPower
                ? undefined
                : () => patch({ prefs: { ...store.state.prefs, motion: !store.state.prefs.motion } })
            }
          />
          <p className="road-key">
            <span>
              <i className="swatch" aria-hidden="true" />
              Syllabus covered,{' '}
              <b>
                <Odo>{Math.round(progress * 100)}</Odo>%
              </b>
            </span>
            {undated ? (
              <button className="line" onClick={() => setSeg('exams')}>
                Add exam dates
              </button>
            ) : more > 0 ? (
              <button className="ghost" onClick={() => setSeg('exams')}>
                {more} more {more === 1 ? 'paper' : 'papers'}
              </button>
            ) : (
              run > 0 && (
                <span className="streak">
                  <Icon name="flame" size={17} />
                  <b>
                    <Odo>{run}</Odo>
                  </b>{' '}
                  day streak
                </span>
              )
            )}
          </p>
          {next && left <= 2 && (
            <section className="notice">
              <p>
                <b>
                  {next.s.name} is {inDays(left)}.
                </b>{' '}
                Weak chapters, mistakes and due questions are in one list.
              </p>
              <button className="main" onClick={() => openEve(next.s.id)}>
                Open the list
              </button>
            </section>
          )}
          <section className="block" aria-label="Suggested next">
            <h2>Your next marks</h2>
            {!ideas.length && ready && (
              <Empty>Nothing to suggest. Add a subject in Syllabus, or enjoy the break.</Empty>
            )}
            <ol className="ideas">
              {ideas.map((i) => {
                const has = tasks.some((t) => t.chapterId === i.chapterId)
                return (
                  <li key={i.chapterId}>
                    <Milestone n={i.marks} />
                    <div>
                      <button className="idea" onClick={() => openChapter(i.chapterId)}>
                        {i.action} {i.name}
                      </button>
                      <p>
                        {i.subject.name}. {i.why}
                      </p>
                    </div>
                    <button
                      className="line"
                      disabled={has}
                      aria-label={
                        has ? `${i.name} is in today’s plan` : `Add ${i.name} to today’s plan, ${i.minutes} min`
                      }
                      onClick={() => {
                        addTask({
                          date: day,
                          title: `${i.action} ${i.name}`,
                          subjectId: i.subject.id,
                          chapterId: i.chapterId,
                          step: i.step,
                          minutes: i.minutes,
                        })
                        toast(`Added to today’s plan, ${i.minutes} min.`)
                      }}
                    >
                      {has && <Icon name="check" size={18} />}
                      <span>{has ? 'Added' : 'Add'}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
          <div className="quick">
            {!wide && (
              <button className="main" onClick={() => drive(25)}>
                <Icon name="play" size={18} />
                25 min focus
              </button>
            )}
            <button
              onClick={() => {
                const n = plan([day])
                toast(
                  n
                    ? `Added ${n} ${n === 1 ? 'task' : 'tasks'} for today.`
                    : state.profile.weekendMinutes === 0 && isWeekend(day)
                      ? 'Today is a rest day. You can change that under Week.'
                      : 'Today is already full.',
                )
              }}
            >
              Plan my day
            </button>
            <button onClick={() => go('practice')}>Practice test</button>
            <button className="ghost share-it" onClick={() => setNav({ dialog: 'share' })}>
              Share my progress
            </button>
          </div>
          {!wide && todo}
          {wide && <Again />}
          {wide && <Reviews />}
        </div>
        <div className="col rail">
          <FocusTimer />
          {wide && todo}
          {!wide && <Again />}
          {!wide && <Reviews />}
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
const openEve = (id) => setNav({ dialog: 'eve', eve: id })
const VIEWS = [
  ['day', 'Today'],
  ['week', 'Week'],
  ['exams', 'Exams'],
]

function Timetable() {
  const { subjects, exam, examDays } = useData(),
    state = useAppState()
  const rows = [...subjects].sort((a, b) => ((exam(a.id)?.date ?? '9') < (exam(b.id)?.date ?? '9') ? -1 : 1))
  const ahead = rows
    .filter((s) => examDays(s.id) >= 0 && exam(s.id))
    .map((s) => ({ id: s.id, name: s.name, ...exam(s.id) }))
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
      <p className="prose">
        Class 10 and 12 dates come from the official CBSE date sheet for 2027. Class 9 and 11 dates are set by your
        school, so add them here.
      </p>
      {ahead.length > 0 && (
        <button
          className="cal"
          onClick={() => {
            saveFile('exam-dates.ics', calendar({ exams: ahead, now: new Date() }), 'text/calendar')
            toast('Calendar file saved. Open it to add your exams.')
          }}
        >
          Add my exams to a calendar
        </button>
      )}
      {ahead.length > 0 && (
        <button className="cal" onClick={() => print()}>
          Print my timetable
        </button>
      )}
      <ul className="plain exams">
        {rows.map((s, i) => {
          const e = exam(s.id),
            d = examDays(s.id),
            // The free days before a paper decide how much can wait until then.
            before = e && d >= 0 && i > 0 ? { s: rows[i - 1], e: exam(rows[i - 1].id) } : null,
            free = before?.e ? daysBetween(before.e.date, e.date) - 1 : null
          return (
            <li key={s.id}>
              <Milestone n={d !== null && d >= 0 ? d : null} />
              <div>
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
                {free !== null && (
                  <p className="gap-days">
                    {free < 0
                      ? `Same day as ${before.s.name}. Check with your school.`
                      : free === 0
                        ? `The day after ${before.s.name}`
                        : `${free} free ${free === 1 ? 'day' : 'days'} after ${before.s.name}`}
                  </p>
                )}
                {(d === null || d >= 0) && (
                  <button className="link" onClick={() => openEve(s.id)}>
                    Night-before list<span className="sr"> for {s.name}</span>
                  </button>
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
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
