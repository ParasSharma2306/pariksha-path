import { useEffect, useRef, useState } from 'react'
import { logMistakes, patch, remove } from '../app/actions'
import { useData } from '../app/data'
import { openChapter, setNav, useNav, useSeg } from '../app/nav'
import { fromMistake, fromQuestion } from '../ai/prompts'
import { nice } from '../engine/dates'
import { bestOf, percent, theoryNeeded } from '../engine/marks'
import { mockAverage, uid } from '../engine/planner'
import { REASONS } from '../engine/constants'
import { store, update, useAppState } from '../storage/store'
import { Speedometer, Trend } from '../ui/charts'
import { Bar, Empty, Field, Icon, NumberInput, Odo, Seg, useWide } from '../ui/kit'
import { toast } from '../ui/toast'
import { AIButtons } from './ai-buttons'
import { canSend, downloadBackup, ImportBackup, sendBackup } from './backup'
import { Overview } from './overview'
import { SecondExam } from './second'

export default function Progress() {
  const state = useAppState(),
    [seg, setSeg] = useSeg('progress', 'overview')
  const views = [
    ['overview', 'Overview'],
    ['mistakes', 'Mistakes'],
    ['mocks', 'Mocks'],
    ['marks', 'Marks'],
    ['backup', 'Backup'],
    // Last, because on a small phone the sixth tab is partly off the screen.
    ...(state.profile.class === 10 ? [['second', '2nd exam']] : []),
  ]
  return (
    <>
      <Seg views label="Progress views" value={seg} onChange={setSeg} options={views} />
      <div className={`grid-page ${seg}`}>
        {seg === 'overview' && <Overview />}
        {seg === 'mistakes' && <Mistakes />}
        {seg === 'mocks' && <Mocks />}
        {seg === 'marks' && <Calculator />}
        {seg === 'second' && <SecondExam />}
        {seg === 'backup' && <Backup />}
      </div>
    </>
  )
}
function Mistakes() {
  const state = useAppState(),
    { subjects, subject, chapterName, exam } = useData()
  // A chapter or a paper can send the student here with the first fields filled in.
  const { log } = useNav(),
    [f, setF] = useState({
      subjectId: subjects[0]?.id ?? '',
      chapterId: '',
      reason: 'silly',
      marks: 1,
      note: '',
    }),
    [filter, setFilter] = useState(''),
    [open, setOpen] = useState(false),
    wide = useWide(),
    form = useRef(null),
    none = !state.mistakes.length
  // The button that opens the form goes away, so move on to the first field.
  useEffect(() => {
    if (open) form.current?.querySelector('select')?.focus()
  }, [open])
  useEffect(() => {
    if (!log) return
    setF((old) => ({ ...old, subjectId: log.subjectId, chapterId: log.chapterId ?? '' }))
    setOpen(true)
    setNav({ log: null })
  }, [log])
  const list = state.mistakes.filter((m) => !filter || m.subjectId === filter),
    s = subject(f.subjectId)
  // A mistake from a paper made here knows its question. The question code loads only if one is listed.
  const [find, setFind] = useState(null),
    linked = list.some((m) => m.ref)
  useEffect(() => {
    if (linked) void import('../engine/paper').then((x) => setFind(() => x.fromRef)).catch(() => {})
  }, [linked])
  const nameOf = (m) => chapterName(m.chapterId) ?? subject(m.subjectId)?.name ?? 'Removed subject'
  const askOf = (m) => {
    const q = m.ref && find?.(m.ref)
    return q ? fromQuestion(q) : fromMistake(m, nameOf(m))
  }
  const leaks = REASONS.map((r) => ({
      ...r,
      n: list.filter((m) => m.reason === r.id).length,
      lost: list.filter((m) => m.reason === r.id).reduce((a, m) => a + m.marks, 0),
    }))
      .filter((r) => r.n)
      .sort((a, b) => b.lost - a.lost),
    top = Math.max(1, ...leaks.map((l) => l.lost))
  return (
    <>
      {none ? (
        <section className="lead-in">
          <h2 className="title">Find where your marks leak</h2>
          <ol className="steps">
            <li>
              <b>Log a mistake after a test.</b> It takes ten seconds.
            </li>
            <li>
              <b>See what costs you most.</b> Silly mistakes, time, or a chapter that needs work.
            </li>
            <li>
              <b>Get it right next time.</b> The question returns on Today after 1, 3, 7 and 21 days.
            </li>
          </ol>
          {!wide && !open && (
            <button className="main" onClick={() => setOpen(true)}>
              Log a mistake
            </button>
          )}
        </section>
      ) : (
        <div className="stack">
          <Field label="Show">
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">All subjects</option>
              {subjects.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </Field>
          <section className="card">
            <h2>Where marks leak</h2>
            {leaks.length ? (
              <>
                <p>
                  Most marks lost to: <b>{leaks[0].label.toLowerCase()}</b>.
                </p>
                <ul className="bars">
                  {leaks.map((l) => (
                    <li key={l.id}>
                      <span>{l.label}</span>
                      <span>
                        {l.lost} {l.lost === 1 ? 'mark' : 'marks'}, {l.n} {l.n === 1 ? 'time' : 'times'}
                      </span>
                      <Bar value={l.lost / top} label={l.label} />
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <Empty>No mistakes logged for this subject.</Empty>
            )}
          </section>
        </div>
      )}
      {(!none || wide || open) && (
        <form
          className="panel stack"
          ref={form}
          onSubmit={(e) => {
            e.preventDefault()
            if (!f.subjectId) return
            logMistakes(
              [
                {
                  subjectId: f.subjectId,
                  chapterId: f.chapterId || undefined,
                  reason: f.reason,
                  marks: f.marks ?? 0,
                  note: f.note.trim(),
                },
              ],
              (id) => exam(id)?.date ?? null,
            )
            setF({ ...f, note: '' })
            toast(f.chapterId ? 'Logged. It comes back on Today tomorrow.' : 'Mistake logged.')
          }}
        >
          <h2>Log a mistake</h2>
          <div className="grid2">
            <Field label="Subject">
              <select value={f.subjectId} onChange={(e) => setF({ ...f, subjectId: e.target.value, chapterId: '' })}>
                {subjects.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Chapter">
              <select value={f.chapterId} onChange={(e) => setF({ ...f, chapterId: e.target.value })}>
                <option value="">Not sure</option>
                {s?.chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Reason">
              <select value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>
                {REASONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Marks lost">
              <NumberInput
                label="Marks lost"
                min={0}
                max={20}
                step={0.5}
                value={f.marks}
                onChange={(marks) => setF({ ...f, marks })}
              />
            </Field>
          </div>
          <Field
            label="Which question?"
            hint="With a chapter chosen, it comes back on Today after 1, 3, 7 and 21 days, sooner when the exam is near."
          >
            <input
              value={f.note}
              onChange={(e) => setF({ ...f, note: e.target.value })}
              placeholder="Sample paper, Q23"
            />
          </Field>
          <button className="main">Log mistake</button>
        </form>
      )}
      {list.length > 0 && (
        <section className="card">
          <h2>Log</h2>
          <ul className="plain">
            {[...list]
              .reverse()
              .slice(0, 100)
              .map((m) => (
                <li key={m.id} className="row between">
                  <div>
                    {chapterName(m.chapterId) ? (
                      <button className="chapter-name" onClick={() => openChapter(m.chapterId)}>
                        {nameOf(m)}
                      </button>
                    ) : (
                      <b>{nameOf(m)}</b>
                    )}
                    <small>
                      {nice(m.date)}, {REASONS.find((r) => r.id === m.reason)?.label}, {m.marks} lost
                    </small>
                    {m.note && <small>{m.note}</small>}
                    <AIButtons about={`${nameOf(m)}, ${nice(m.date)}`} action="mistake" ask={() => askOf(m)} />
                  </div>
                  <button
                    className="icon"
                    aria-label="Delete this mistake"
                    onClick={() => remove('mistakes', m.id, 'Mistake')}
                  >
                    <Icon name="close" />
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}
    </>
  )
}
function Mocks() {
  const state = useAppState(),
    { subjects, subject, day } = useData()
  const [group, setGroup] = useState(''),
    [date, setDate] = useState(day),
    [rows, setRows] = useState({})
  const groups = [...new Set(state.mocks.map((m) => m.group))]
    .map((g) => {
      const m = state.mocks.filter((x) => x.group === g)
      return {
        g,
        m,
        avg: (m.reduce((a, x) => a + x.got, 0) / m.reduce((a, x) => a + x.max, 0)) * 100,
        last: m
          .map((x) => x.date)
          .sort()
          .at(-1),
      }
    })
    .sort((a, b) => (a.last < b.last ? 1 : -1))
  const trend = [...groups].reverse().map((x) => ({ name: x.g, date: x.last, value: x.avg }))
  const filled = Object.entries(rows).filter(([, r]) => r.got !== null && r.max && r.got <= r.max)
  const over = Object.values(rows).some((r) => r.got !== null && r.max !== null && r.got > r.max)
  return (
    <>
      <section className="card">
        {trend.length > 1 && (
          <>
            <h2>Mock scores over time</h2>
            <Trend points={trend} target={state.calc.target} />
          </>
        )}
        <h2>Average by subject</h2>
        {state.mocks.length ? (
          <ul className="bars">
            {subjects.map((s) => {
              const a = mockAverage(state, s.id)
              return (
                a !== null && (
                  <li key={s.id}>
                    <span>{s.name}</span>
                    <span>{Math.round(a * 100)}%</span>
                    <Bar value={a} label={s.name} />
                  </li>
                )
              )
            })}
          </ul>
        ) : (
          <Empty>Add a mock and your averages appear here. The planner gives weaker subjects more time.</Empty>
        )}
      </section>
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!filled.length) return
          const g = group.trim() || 'Mock tests',
            made = filled.map(([subjectId, r]) => ({ id: uid(), group: g, date, subjectId, got: r.got, max: r.max }))
          update((s) => ({ ...s, mocks: [...s.mocks, ...made] }))
          setRows({})
          toast('Marks saved.')
        }}
      >
        <h2>Add mock marks</h2>
        <div className="grid2">
          <Field label="Group name">
            <input list="groups" value={group} onChange={(e) => setGroup(e.target.value)} placeholder="Pre-board 1" />
          </Field>
          <datalist id="groups">
            {groups.map((g) => (
              <option key={g.g} value={g.g} />
            ))}
          </datalist>
          <Field label="Date">
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        {subjects.map((s) => {
          const r = rows[s.id] ?? { got: null, max: s.theoryMarks ?? 100 }
          return (
            <div key={s.id} className="score-row">
              <span>{s.name}</span>
              <NumberInput
                label={`${s.name} marks`}
                value={r.got}
                step={0.5}
                onChange={(got) => setRows({ ...rows, [s.id]: { ...r, got } })}
              />
              <span>of</span>
              <NumberInput
                label={`${s.name} maximum`}
                value={r.max}
                min={1}
                onChange={(max) => setRows({ ...rows, [s.id]: { ...r, max } })}
              />
            </div>
          )
        })}
        {over && <p role="alert">Marks cannot be more than the maximum.</p>}
        <button className="main" disabled={!filled.length || over}>
          Save marks
        </button>
      </form>
      {groups.map(({ g, m, avg }) => (
        <section key={g} className="card">
          <div className="row between">
            <h3>{g}</h3>
            <b>{avg.toFixed(1)}%</b>
          </div>
          <ul className="plain">
            {[...m]
              .sort((a, b) => (a.date < b.date ? 1 : -1))
              .map((x) => (
                <li key={x.id} className="row between">
                  <div>
                    <b>{subject(x.subjectId)?.name ?? 'Removed subject'}</b>
                    <small>{nice(x.date)}</small>
                  </div>
                  <span className="score">
                    {x.got} of {x.max}
                  </span>
                  <button
                    className="icon"
                    aria-label="Delete these marks"
                    onClick={() => remove('mocks', x.id, 'Marks')}
                  >
                    <Icon name="close" />
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  )
}
function Calculator() {
  const state = useAppState(),
    { subjects } = useData(),
    c = state.calc
  const set = (x) => patch({ calc: { ...store.state.calc, ...x } })
  // Scaled to this subject's paper, because a mock can be out of any number.
  const fromMocks = () => {
    const before = store.state.calc.rows,
      rows = { ...before }
    let n = 0
    for (const s of subjects) {
      const a = mockAverage(store.state, s.id)
      if (a === null) continue
      rows[s.id] = { internal: null, ...rows[s.id], theory: Math.round(a * (s.theoryMarks ?? 80)) }
      n++
    }
    set({ rows })
    toast(`Theory marks filled for ${n} ${n === 1 ? 'subject' : 'subjects'}.`, () => set({ rows: before }))
  }
  const rows = subjects
    .filter((s) => s.pack?.countsInAggregate !== false)
    .map((s) => ({
      id: s.id,
      theory: c.rows[s.id]?.theory ?? null,
      internal: c.rows[s.id]?.internal ?? null,
      theoryMax: s.theoryMarks ?? 80,
      internalMax: s.pack ? s.internalMarks : 20,
    }))
  const best = bestOf(rows, c.count, c.must),
    name = (id) => subjects.find((s) => s.id === id)?.name
  const put = (id, x) =>
    set({
      rows: { ...store.state.calc.rows, [id]: { theory: null, internal: null, ...store.state.calc.rows[id], ...x } },
    })
  return (
    <>
      <section className="card stack calc-head">
        <h2>Marks calculator</h2>
        <div className="grid2">
          <Field label="Best how many?">
            <NumberInput
              label="Best how many subjects"
              min={1}
              max={8}
              value={c.count}
              onChange={(v) => v && set({ count: Math.round(v) })}
            />
          </Field>
          <Field label="Must include">
            <select value={c.must ?? ''} onChange={(e) => set({ must: e.target.value || null })}>
              <option value="">No fixed subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Target %">
            <NumberInput
              label="Target percent"
              min={33}
              max={100}
              value={c.target}
              onChange={(v) => v && set({ target: v })}
            />
          </Field>
        </div>
        {subjects.some((s) => mockAverage(state, s.id) !== null) && (
          <button onClick={fromMocks}>Fill theory marks from my mock average</button>
        )}
        <Speedometer value={best.percent} target={c.target} />
        <p className="count" role="status">
          {best.percent === null ? (
            <span>Enter some marks below</span>
          ) : (
            <>
              <b>
                <Odo>{best.percent.toFixed(1)}</Odo>%
              </b>
              <span>
                best {best.ids.length}
                <small>
                  {best.ids.map(name).join(', ')}
                  {!best.enough && `. Add ${c.count - best.ids.length} more for your best ${c.count}.`}
                </small>
              </span>
            </>
          )}
        </p>
      </section>
      {rows.map((r) => {
        const p = percent(r),
          need = theoryNeeded(c.target, r),
          low = r.theory !== null && r.theory < r.theoryMax * 0.33
        return (
          <section key={r.id} className="card">
            <div className="row between">
              <h3>{name(r.id)}</h3>
              <b>{p === null ? '' : `${p.toFixed(0)}%`}</b>
            </div>
            <div className="grid2">
              <Field label={`Theory (of ${r.theoryMax})`}>
                <NumberInput
                  label={`${name(r.id)} theory marks`}
                  max={r.theoryMax}
                  value={r.theory}
                  onChange={(theory) => put(r.id, { theory })}
                />
              </Field>
              {r.internalMax > 0 && (
                <Field label={`Internal (of ${r.internalMax})`}>
                  <NumberInput
                    label={`${name(r.id)} internal marks`}
                    max={r.internalMax}
                    value={r.internal}
                    onChange={(internal) => put(r.id, { internal })}
                  />
                </Field>
              )}
            </div>
            <p>
              {r.internal === null && r.internalMax > 0
                ? 'Add your internal marks to see what you need in theory.'
                : need === null
                  ? `${c.target}% is out of reach with these internal marks.`
                  : `For ${c.target}%: ${need} of ${r.theoryMax} in theory.`}
              {low && ' This is below the 33% pass mark.'}
            </p>
          </section>
        )
      })}
      <p className="fine">
        CBSE does not award an overall percentage, division or aggregate. “Best of five” is a common way colleges and
        schools add marks, so check the rule where you apply and change the numbers above. Pass mark: 33%, from the{' '}
        <a
          href="https://www.cbse.gov.in/cbsenew/exambylaws_archive/scheme%20of%20examinations%20and%20pass%20criteria.pdf"
          target="_blank"
          rel="noreferrer"
        >
          CBSE examination bye-laws
        </a>
        .
      </p>
    </>
  )
}
function Backup() {
  const { lastBackup } = useAppState()
  return (
    <>
      <section className="card stack">
        <h2>Download a backup</h2>
        <p>
          Everything you add stays on this device. A backup file is the only copy, and the way to move to another phone.{' '}
          {lastBackup ? `Last backup: ${nice(lastBackup)}.` : 'You have not made one yet.'}
        </p>
        <div className="row">
          <button className="main" onClick={downloadBackup}>
            Download backup
          </button>
          {canSend() && <button onClick={sendBackup}>Send it to myself</button>}
        </div>
        {canSend() && (
          <p className="fine">Send it to your own chat, email or drive, so a lost phone does not lose your work.</p>
        )}
      </section>
      <section className="card">
        <h2>Restore a backup</h2>
        <ImportBackup />
      </section>
    </>
  )
}
