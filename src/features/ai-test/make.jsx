import { useEffect, useMemo, useState } from 'react'
import { useData } from '../../app/data'
import { loadPack, PACKS } from '../../app/data'
import { DIFFICULTY_LABEL } from '../../engine/constants'
import { uid } from '../../engine/planner'
import { abilities } from '../../ai/abilities'
import { MOST, toMake } from '../../ai/estimate'
import { hold, start } from '../../ai/jobs'
import { useAI } from '../../ai/keys'
import { places } from '../../ai/make-test'
import { shelf } from '../../storage/tests'
import { useAppState } from '../../storage/store'
import { Empty, Field, Seg, Switch } from '../../ui/kit'
import { useSight } from '../see'
import { Cost, plural, setUpKey, using } from './kit'

const KINDS = [
  ['mcq', 'Multiple choice'],
  ['written', 'Written'],
  ['mixed', 'Mixed'],
]
const LEVELS = [...['easy', 'moderate', 'difficult'].map((d) => [d, DIFFICULTY_LABEL[d]]), ['mixed', 'Mixed']]
const COUNTS = [5, 10, 15, 20, 30]
const TIMES = [10, 15, 20, 30, 45, 60, 90, 120, 180]
/** Names from our syllabus data, not the student's own edits, so only real chapters can be asked for. */
export const chaptersOf = (pack) =>
  pack.units.flatMap((u) =>
    u.chapters
      .filter((c) => c.assessed !== 'none')
      .map((c) => ({ id: c.id, name: c.name, unit: u.name, ...(c.note && { note: c.note }) })),
  )
const COMPUTING = /Computer|Informatics|Information Tech|Artificial/

export function Which({ cls, id, onChange }) {
  return (
    <div className="grid2">
      <Field label="Class">
        <select
          value={cls}
          onChange={(e) => {
            const cls = Number(e.target.value)
            onChange({ cls, id: PACKS.find((x) => x.class === cls).id })
          }}
        >
          {[9, 10, 11, 12].map((c) => (
            <option key={c} value={c}>
              Class {c}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Subject">
        <select value={id} onChange={(e) => onChange({ id: e.target.value })}>
          {PACKS.filter((x) => x.class === cls).map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </Field>
    </div>
  )
}

/** What was chosen, kept while the student looks at something else. */
let last = null

export function Make({ onMade }) {
  const { subjects } = useData(),
    { profile } = useAppState(),
    ai = useAI(),
    p = using(ai)
  const mine = subjects.find((s) => s.pack),
    [f, setF] = useState(
      () =>
        last ?? {
          cls: mine?.class ?? profile.class,
          id: mine?.id ?? PACKS.find((x) => x.class === profile.class)?.id,
          picked: [],
          kind: 'mcq',
          level: 'moderate',
          count: 10,
          minutes: 0,
          diagrams: false,
          paper: false,
        },
    ),
    [pack, setPack] = useState(undefined)
  const set = (x) => setF((old) => (last = { ...old, ...x }))
  useEffect(() => {
    let live = true
    setPack(undefined)
    void loadPack(f.id).then((x) => live && setPack(x))
    return () => {
      live = false
    }
  }, [f.id])
  const list = useMemo(() => (pack ? chaptersOf(pack) : []), [pack]),
    chosen = list.filter((c) => f.picked.includes(c.id)),
    hindi = !!pack?.name.startsWith('Hindi'),
    sight = useSight(),
    paper = f.kind !== 'mcq' && f.paper && !sight.why,
    draw = paper,
    ask = { chapters: chosen, kind: f.kind, level: f.level, count: f.count },
    est = p && chosen.length ? toMake(p, places(ask, 1), hindi) : null

  const make = async () => {
    const slots = places(ask),
      id = uid()
    shelf.put({
      v: 1,
      id,
      at: Date.now(),
      stage: 'making',
      subjectId: pack.id,
      subject: pack.name,
      cls: pack.class,
      hindi,
      code: COMPUTING.test(pack.name),
      by: `${p.company}, ${p.model}`,
      chapters: chosen,
      kind: f.kind,
      level: f.level,
      minutes: f.minutes,
      diagrams: draw && f.diagrams,
      ...(paper && { onPaper: true }),
      wanted: f.count,
      most: toMake(p, slots, hindi).requests * MOST,
      slots,
      draft: null,
      questions: [],
      answers: {},
      review: {},
      pages: [],
      marks: {},
      used: { requests: 0, dollars: 0 },
    })
    await shelf.flush()
    await hold(id)
    onMade(id)
    void start(id, 'make', p.id)
  }
  return (
    <form
      className="builder"
      onSubmit={(e) => {
        e.preventDefault()
        if (est) void make()
      }}
    >
      <section className="stack">
        <Which cls={f.cls} id={f.id} onChange={(x) => set({ ...x, picked: [] })} />
        <div className="row between">
          <h2>Chapters</h2>
          {list.length > 0 && (
            <button
              type="button"
              className="ghost"
              onClick={() => set({ picked: chosen.length === list.length ? [] : list.map((c) => c.id) })}
            >
              {chosen.length === list.length ? 'Clear all' : 'Pick all'}
            </button>
          )}
        </div>
        {pack === undefined && <Empty>Loading the chapters</Empty>}
        {pack === null && (
          <Empty>These chapters are not on this device yet. Connect to the internet once to get them.</Empty>
        )}
        <div className="picks">
          {list.map((c) => (
            <label key={c.id}>
              <input
                type="checkbox"
                checked={f.picked.includes(c.id)}
                onChange={() =>
                  set({ picked: f.picked.includes(c.id) ? f.picked.filter((x) => x !== c.id) : [...f.picked, c.id] })
                }
              />
              <b>{c.name}</b>
              <small>{c.unit}</small>
            </label>
          ))}
        </div>
      </section>
      <section className="panel stack">
        <fieldset>
          <legend>Type of question</legend>
          <Seg label="Type of question" value={f.kind} onChange={(kind) => set({ kind })} options={KINDS} />
        </fieldset>
        <fieldset>
          <legend>Difficulty</legend>
          <Seg label="Difficulty" value={f.level} onChange={(level) => set({ level })} options={LEVELS} />
        </fieldset>
        <fieldset>
          <legend>Number of questions</legend>
          <Seg
            label="Number of questions"
            value={f.count}
            onChange={(count) => set({ count })}
            options={COUNTS.map((n) => [n, String(n)])}
          />
        </fieldset>
        <Field label="Time limit">
          <select value={f.minutes} onChange={(e) => set({ minutes: Number(e.target.value) })}>
            <option value={0}>No time limit</option>
            {TIMES.map((n) => (
              <option key={n} value={n}>
                {n} minutes
              </option>
            ))}
          </select>
        </Field>
        {f.kind !== 'mcq' && (
          <fieldset>
            <legend>How will you answer?</legend>
            <Seg
              label="How will you answer?"
              value={paper ? 'paper' : 'type'}
              onChange={(x) => set({ paper: x === 'paper' })}
              options={[
                ['type', 'Type answers'],
                ['paper', 'Write on paper', !!sight.why],
              ]}
            />
            {sight.why ? (
              <p className="why">
                <small>To write on paper: {sight.why}</small>{' '}
                {p && (
                  <button type="button" className="ghost" onClick={setUpKey}>
                    {sight.fix}
                  </button>
                )}
              </p>
            ) : (
              <small>
                {paper
                  ? 'You take photos of your pages, during the test or after it.'
                  : 'You can still add photos later.'}
              </small>
            )}
          </fieldset>
        )}
        {draw && (
          <Switch
            label="Include diagrams"
            hint="Some questions may ask you to draw. Drawings are marked from your photos."
            on={f.diagrams}
            set={(diagrams) => set({ diagrams })}
          />
        )}
        <small>
          {f.kind === 'mcq' ? 'Each question has 1 mark. ' : 'Written questions have 2, 3 or 5 marks. '}
          Chapters get equal turns. This is not CBSE’s pattern or weightage.
          {chosen.length > f.count &&
            ` You picked ${chosen.length} chapters for ${f.count} questions, so some chapters will have none.`}
        </small>
        {est && (
          <Cost p={p} est={est}>
            {est.minutes > 1 && (
              <p>
                {p.name}’s limits make this take about {est.minutes} minutes or more.
                {abilities(p).day && ` The free plan allows ${abilities(p).day} requests a day.`}
              </p>
            )}
            <small>
              This is an estimate. Each question is written, then solved again without its answer. If the two do not
              agree, it is replaced. Only the class, subject, chapter names and your choices here are sent.
            </small>
          </Cost>
        )}
        {p ? (
          <>
            <button className="main" disabled={!est}>
              Make the test
            </button>
            {!chosen.length && <small>Pick at least one chapter.</small>}
            <div className="row between">
              <small>
                Uses {p.name}, {p.model}
              </small>
              <button type="button" className="ghost" onClick={setUpKey}>
                Change
              </button>
            </div>
          </>
        ) : (
          <div className="notice">
            <p>To make a test you need your own API key from an AI company. It may cost money.</p>
            <button type="button" className="main" onClick={setUpKey}>
              Set up a key
            </button>
          </div>
        )}
        <span className="sr" role="status">
          {plural(chosen.length, 'chapter')} picked
        </span>
      </section>
    </form>
  )
}
