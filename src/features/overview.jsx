import { useRef, useState } from 'react'
import { useData } from '../app/data'
import { go, setNav } from '../app/nav'
import { daysBetween, inDays, mins, nice } from '../engine/dates'
import { bestStreak, byWorry, firstDay, focusWeeks, heat, LOOK, pace, perWeek, studyDays } from '../engine/pace'
import { streak } from '../engine/planner'
import { subjectProgress } from '../engine/subject'
import { useAppState } from '../storage/store'
import { Bar, Empty, Icon, Odo } from '../ui/kit'
import { useWidth } from '../ui/measure'
import './overview.css'

const steps = (n) => `${n} ${n === 1 ? 'step' : 'steps'}`
const TAG = {
  late: 'Behind',
  still: 'Not moving',
  new: 'Starting',
  on: 'On track',
  undated: 'No date',
  done: 'Covered',
  over: 'Exam over',
}
/** One plain sentence about one subject. */
function say(p, day) {
  const short = (d) => nice(d, { day: 'numeric', month: 'short' }),
    need = p.need && `${perWeek(p.need)} a week`
  if (p.state === 'done')
    return p.days === null ? 'Every step is ticked.' : `Every step is ticked. Exam ${inDays(p.days)}.`
  if (p.state === 'over') return 'This paper is over.'
  if (p.state === 'undated') return `${steps(p.left)} left. Add the exam date under Exams to see your pace.`
  const left = `${steps(p.left)} left, exam ${inDays(p.days)}.`
  if (p.state === 'new' || p.state === 'still')
    return `${left} ${p.state === 'still' ? 'None done in two weeks. ' : ''}${need ? `${need} covers it.` : ''}`
  if (p.state === 'on') {
    const spare = p.days - daysBetween(day, p.finish)
    return `${left} At your pace you finish around ${short(p.finish)}${spare > 1 ? `, ${spare} days before` : ''}.`
  }
  return need ? `${left} You do ${Math.floor(p.have * 10) / 10} a week. ${need} covers it.` : left
}

function Pace() {
  const state = useAppState(),
    { subjects, exam, day } = useData()
  const since = firstDay(state.activity),
    rows = subjects
      .map((s) => ({ s, p: pace(s, state, day, exam(s.id)?.date ?? null, since) }))
      .filter((x) => x.p.state !== 'empty')
      .sort((a, b) => byWorry(a.p, b.p)),
    open = rows.filter((x) => x.p.need && x.p.left),
    need = open.reduce((a, x) => a + x.p.need, 0),
    have = rows.reduce((a, x) => a + x.p.have, 0)
  if (!rows.length) return <Empty>Add subjects in Syllabus to see your pace.</Empty>
  return (
    <section className="card" aria-label="Your pace">
      <h2>Are you on track?</h2>
      {need > 0 && (
        <p>
          All subjects together need <b>{perWeek(need)} steps a week</b>.
          {since &&
            daysBetween(since, day) >= 3 &&
            ` In the last two weeks you did ${Math.round(have * 10) / 10} a week.`}
        </p>
      )}
      <ul className="paces">
        {rows.map(({ s, p }) => (
          <li key={s.id}>
            <button className="pace" onClick={() => go('syllabus', 'chapters', { subject: s.id })}>
              <b>{s.name}</b>
              <span className="state" data-state={p.state}>
                {TAG[p.state]}
              </span>
              <Bar value={p.done / p.total} label={`${s.name}, steps done`} />
              <small>{say(p, day)}</small>
            </button>
          </li>
        ))}
      </ul>
      <p className="fine">
        Study, PYQs and Revision are one step each. Your pace is what you ticked in the last {LOOK} days. It is only a
        guide.
      </p>
    </section>
  )
}

const SMALL = 18,
  BIG = 24
/** One square for each day, a column for each week. Arrow keys move through the days. */
function Days() {
  const { activity, sessions } = useAppState(),
    { day } = useData(),
    box = useRef(null),
    w = useWidth(box),
    [at, setAt] = useState(null)
  // From the first day of use, but always wide enough to look like a calendar.
  const first = firstDay(activity) ?? day,
    fit = Math.min(26, Math.floor((w - 30) / SMALL)),
    weeks = w ? Math.max(6, Math.min(fit, Math.max(12, Math.ceil(daysBetween(first, day) / 7) + 1))) : 0,
    CELL = weeks ? Math.min(BIG, Math.floor((w - 30) / weeks)) : SMALL,
    list = weeks ? studyDays(activity, sessions, day, weeks) : [],
    past = list.filter((d) => d.n !== null),
    busy = past.filter((d) => d.n).length,
    of = past.filter((d) => d.date >= first).length,
    last = past.length - 1,
    on = list[at ?? last],
    best = bestStreak(activity)
  const move = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }
  const month = (i) => {
    const d = list[i * 7].date
    // The first week of a month carries its name.
    return i === 0 || d.slice(0, 7) !== list[(i - 1) * 7].date.slice(0, 7) ? nice(d, { month: 'short' }) : ''
  }
  return (
    <section className="card" aria-label="Days you studied">
      <h2>Days you studied</h2>
      <p>
        {busy
          ? `${busy} of the last ${of} days. Your longest streak is ${best} ${best === 1 ? 'day' : 'days'}.`
          : 'Tick a chapter, finish a task or run the timer, and the day fills in here.'}
      </p>
      <div
        ref={box}
        className="days"
        tabIndex={0}
        role="group"
        aria-label={`Study days, ${busy} of ${of}. Use the arrow keys to read each day.`}
        onBlur={() => setAt(null)}
        onPointerLeave={() => setAt(null)}
        onPointerOver={(e) => {
          const i = Number(e.target.dataset?.i ?? -1)
          if (i >= 0) setAt(i)
        }}
        onKeyDown={(e) => {
          const by = move[e.key]
          if (!by) return
          e.preventDefault()
          setAt((v) => Math.max(0, Math.min(last, (v ?? last) + by)))
        }}
      >
        {weeks > 0 && (
          <svg width={weeks * CELL + 30} height={7 * CELL + 20} aria-hidden="true">
            {['Mon', 'Wed', 'Fri'].map((d, i) => (
              <text key={d} x="0" y={18 + i * 2 * CELL + CELL / 2 + 2}>
                {d}
              </text>
            ))}
            {Array.from({ length: weeks }, (_, i) => {
              const m = month(i)
              // A name needs room, so the first is left out when the next month starts right after it.
              return m && !(i === 0 && (month(1) || month(2))) && i < weeks - 1 ? (
                <text key={i} x={30 + i * CELL} y="11">
                  {m}
                </text>
              ) : null
            })}
            {list.map(
              (d, i) =>
                d.n !== null && (
                  <rect
                    key={d.date}
                    data-i={i}
                    data-heat={heat(d.n)}
                    data-on={i === at || undefined}
                    x={30 + Math.floor(i / 7) * CELL}
                    y={18 + (i % 7) * CELL}
                    width={CELL - 3}
                    height={CELL - 3}
                    rx="4"
                  />
                ),
            )}
          </svg>
        )}
      </div>
      {on && (
        <div className="days-foot">
          <p aria-live="polite">
            <b>{on.date === day ? 'Today' : nice(on.date)}</b>:{' '}
            {on.n ? `${on.n} ${on.n === 1 ? 'thing' : 'things'} done` : 'nothing'}
            {on.minutes > 0 && `, ${mins(on.minutes)}`}
          </p>
          <span className="heat-key" aria-hidden="true">
            Less
            {[0, 1, 2, 3, 4].map((h) => (
              <i key={h} data-heat={h} />
            ))}
            More
          </span>
        </div>
      )}
    </section>
  )
}

const WEEKS = 8,
  TALL = 132
function Focus() {
  const { sessions } = useAppState(),
    { day } = useData(),
    [at, setAt] = useState(null)
  const list = focusWeeks(sessions, day, WEEKS),
    top = Math.max(60, ...list.map((x) => x.minutes)),
    any = list.some((x) => x.minutes),
    name = (x) =>
      `${nice(x.start, { day: 'numeric', month: 'short' })} to ${nice(x.end, { day: 'numeric', month: 'short' })}`,
    on = list[at ?? WEEKS - 1]
  return (
    <section className="card" aria-label="Focus time by week">
      <div className="row between">
        <h2>Focus time by week</h2>
        <button className="ghost" onClick={() => setNav({ dialog: 'time' })}>
          <Icon name="plus" size={18} />
          Add time
        </button>
      </div>
      {any ? (
        <>
          <p aria-live="polite">
            <b>{at === null ? 'This week' : name(on)}</b>: {on.minutes ? mins(on.minutes) : 'nothing timed'}
          </p>
          <div className="weeks" onPointerLeave={() => setAt(null)}>
            {list.map((x, i) => (
              <button
                key={x.start}
                aria-label={`${name(x)}: ${mins(x.minutes)}`}
                data-on={i === (at ?? WEEKS - 1)}
                onPointerEnter={() => setAt(i)}
                onFocus={() => setAt(i)}
                onBlur={() => setAt(null)}
                onClick={() => setAt(i)}
              >
                <i style={{ height: `${Math.max(x.minutes ? 4 : 0, (x.minutes / top) * TALL)}px` }} />
                <small>{nice(x.start, { day: 'numeric', month: 'short' })}</small>
              </button>
            ))}
          </div>
        </>
      ) : (
        <Empty>Run the focus timer on Today, or add time you spent without it.</Empty>
      )}
    </section>
  )
}

export function Overview() {
  const state = useAppState(),
    { subjects, day } = useData()
  const covered = subjects.length ? subjects.reduce((a, s) => a + subjectProgress(s, state), 0) / subjects.length : 0,
    week = focusWeeks(state.sessions, day, 1)[0].minutes,
    done = subjects
      .flatMap((s) => s.chapters)
      .map((c) => state.chapters[c.id])
      .filter((c) => c?.study && c.pyq && c.rev).length
  return (
    <>
      <dl className="stats overview-stats">
        <div>
          <dt>Syllabus covered</dt>
          <dd>
            <Odo>{Math.round(covered * 100)}</Odo>%
          </dd>
        </div>
        <div>
          <dt>Streak</dt>
          <dd>
            <Odo>{streak(state.activity, day)}</Odo> <small>days</small>
          </dd>
        </div>
        <div>
          <dt>Chapters finished</dt>
          <dd>
            <Odo>{done}</Odo>
          </dd>
        </div>
        <div>
          <dt>Focus this week</dt>
          <dd>{week ? mins(week) : '0 min'}</dd>
        </div>
      </dl>
      <Pace />
      <div className="col">
        <Days />
        <Focus />
      </div>
    </>
  )
}
