import { useEffect, useMemo, useState } from 'react'
import { loadPack, PACKS, useData } from '../../app/data'
import { uid } from '../../engine/planner'
import { toRead } from '../../ai/estimate'
import { hold } from '../../ai/jobs'
import { acceptQuestions, MOST, pagesOf, sheets, wrongWith } from '../../ai/own-paper'
import { toCheck } from '../../ai/read-pages'
import { shelf } from '../../storage/tests'
import { useAppState } from '../../storage/store'
import { Empty, NumberInput } from '../../ui/kit'
import { CannotSee, useSight } from '../see'
import { Cost, plural, titleOf, Used } from './kit'
import { chaptersOf, Which } from './make'
import { Add, Crops, PageList, readAll } from './photos'

const PARTS = [
  {
    role: 'question',
    title: '1. The question paper',
    text: 'Every page with a question you answered.',
    camera: 'Photo of the questions',
  },
  {
    role: 'answer',
    title: '2. Your answers',
    text: 'Write the question number next to each answer.',
    camera: 'Photo of my answers',
  },
  {
    role: 'scheme',
    title: '3. The marking scheme, if you have it',
    text: 'CBSE sample papers have one. Without it the marks are a rougher estimate.',
    camera: 'Photo of the scheme',
  },
]
/** The three places for pages. `ready` gives the id of the paper, which is made with its first page. */
function Places({ doc, ready }) {
  const sight = useSight()
  const parts = PARTS.map(({ role, title, text, camera }) => {
    const pages = doc ? pagesOf(doc, role) : [],
      kept = role === 'question' && !pages.length && doc?.asked?.length
    return (
      <section key={role} className="card stack" aria-label={title.slice(3)}>
        <h3>{title}</h3>
        <p>{kept ? `${plural(kept, 'question')} already read. Add pages only to replace them.` : text}</p>
        {sight.why ? (
          <div className="row">
            <button disabled>{camera}</button>
            <button disabled>Choose files</button>
          </div>
        ) : (
          <Add
            ready={ready}
            more={{ role }}
            most={MOST[role]}
            room={MOST[role] - sheets(pages)}
            pdf
            camera={camera}
            choose="Choose files"
            hidden={role === 'question' ? 'of the questions' : role === 'answer' ? 'of my answers' : 'of the scheme'}
          />
        )}
        {doc && <PageList doc={doc} pages={pages} label={`Pages: ${title.slice(3)}`} />}
      </section>
    )
  })
  return (
    <>
      {sight.why && <CannotSee sight={sight} label="Add photos or a PDF" />}
      {parts}
    </>
  )
}

/** Before the first page: which class and subject. Tests waiting for photos are offered first. */
export function NewSheet({ tests, onMade, onOpen }) {
  const { subjects } = useData(),
    { profile } = useAppState(),
    { p, why } = useSight(),
    mine = subjects.find((s) => s.pack),
    [f, setF] = useState({
      cls: mine?.class ?? profile.class,
      id: mine?.id ?? PACKS.find((x) => x.class === profile.class)?.id,
    }),
    [pack, setPack] = useState(undefined),
    waiting = tests.filter((d) => ['hand-in', 'gather'].includes(d.stage))
  useEffect(() => {
    let live = true
    setPack(undefined)
    void loadPack(f.id).then((x) => live && setPack(x))
    return () => {
      live = false
    }
  }, [f.id])
  const ready = async () => {
    const id = uid()
    shelf.put({
      v: 1,
      id,
      own: true,
      at: Date.now(),
      stage: 'gather',
      subjectId: pack.id,
      subject: pack.name,
      cls: pack.class,
      hindi: pack.name.startsWith('Hindi'),
      by: `${p.company}, ${p.model}`,
      chapters: chaptersOf(pack),
      slots: [],
      questions: [],
      answers: {},
      review: {},
      pages: [],
      marks: {},
      used: { requests: 0, dollars: 0 },
    })
    await hold(id)
    // The page being added is put in first, and then this screen gives way to the paper's own.
    queueMicrotask(() => onMade(id))
    return id
  }
  return (
    <>
      <p>
        Take photos of any test paper and what you wrote. You check what was read, then get marks for each step with a
        reason.
      </p>
      {waiting.length > 0 && (
        <section className="stack" aria-label="Waiting for photos">
          <h3>Waiting for your photos</h3>
          <div className="row">
            {waiting.map((d) => (
              <button key={d.id} onClick={() => onOpen(d.id)}>
                {titleOf(d)}
              </button>
            ))}
          </div>
          <h3>Or check another paper</h3>
        </section>
      )}
      <Which cls={f.cls} id={f.id} onChange={(x) => setF({ ...f, ...x })} />
      {pack === null ? (
        <Empty>These chapters are not on this device yet. Connect to the internet once to get them.</Empty>
      ) : (
        <>
          {!why && <Crops p={p} />}
          {pack && <Places ready={ready} />}
        </>
      )}
    </>
  )
}

/** Adding pages. Nothing is sent until the student presses the button under the cost. */
export function Gather({ doc }) {
  const { p, why } = useSight(),
    toDo = doc.pages.filter((x) => x.state !== 'done'),
    asked = pagesOf(doc, 'question').length || doc.asked?.length,
    answers = pagesOf(doc, 'answer').length,
    scheme = pagesOf(doc, 'scheme').length,
    n = sheets(toDo)
  return (
    <>
      {!why && <Crops p={p} />}
      {doc.pages.some((x) => x.pdf) && (
        <p className="notice">
          A PDF is sent as it is and cannot be cropped here. If it shows your name or school, use photos instead.
        </p>
      )}
      <Places doc={doc} ready={() => doc.id} />
      <section className="card stack">
        {!scheme && (
          <p className="notice">
            <b>No marking scheme.</b> The AI will decide what each mark is for, so the result is a rougher estimate.
          </p>
        )}
        {!why && toDo.length > 0 && (
          <Cost p={p} est={toRead(p, toDo)}>
            <small>
              This is to read {plural(n, 'page')}. Next you check the questions, their marks and your answers. The cost
              of marking is shown before it starts.
            </small>
          </Cost>
        )}
        <div className="row">
          <button className="main" disabled={!!why || !asked || !answers} onClick={() => readAll(doc, p)}>
            {toDo.length ? `Read ${plural(n, 'page')}` : 'Go on'}
          </button>
        </div>
        {(!asked || !answers) && (
          <small>
            Add {[!asked && 'the questions', !answers && 'your answers'].filter(Boolean).join(' and ')} first.
          </small>
        )}
        <small>Photos and PDFs are deleted after marking and are never in a backup.</small>
        <Used doc={doc} />
      </section>
    </>
  )
}

/** The questions as they were read. Nothing is marked until the student says that they and their marks are right. */
export function Confirm({ doc }) {
  const { asked } = doc,
    problem = wrongWith(asked),
    total = asked.reduce((a, q) => a + (q.marks ?? 0), 0),
    twice = asked.filter((q) => q.twice).map((q) => q.n),
    missed = doc.pages.filter((x) => x.role && x.role !== 'answer').reduce((a, x) => a + (x.missed?.length ?? 0), 0),
    without = asked.filter((q) => !q.points.length).length,
    scheme = pagesOf(doc, 'scheme').length > 0,
    [open, setOpen] = useState(null),
    names = useMemo(() => new Map(doc.chapters.map((c) => [c.id, c.name])), [doc.chapters])
  const change = (fn) => shelf.change(doc.id, (d) => (d.stage === 'confirm' ? { ...d, asked: fn(d.asked) } : d)),
    put = (i, x) => change((l) => l.map((q, k) => (k === i ? { ...q, ...x } : q)))
  const add = () => {
    let n = 1
    while (asked.some((q) => q.n === n)) n++
    change((l) => [...l, { n, label: '', question: '', marks: null, chapter: '', points: [] }])
    setOpen(asked.length)
  }
  const next = () => {
    shelf.change(doc.id, (d) => toCheck(acceptQuestions(d)))
    scrollTo(0, 0)
  }
  return (
    <>
      <section className="card stack">
        <p>
          <b>Are these the questions, and are the maximum marks right?</b> Your marks depend on it. Compare them with
          the paper, and fix what was read wrongly.
        </p>
        {twice.length > 0 && (
          <p className="notice">
            Some numbers appear twice on the paper. The second one became question {twice.join(', ')}. Remove any you
            did not answer.
          </p>
        )}
        {missed > 0 && (
          <p className="notice">{plural(missed, 'page')} of a PDF could not be read. Add missing questions by hand.</p>
        )}
        {scheme && without > 0 && (
          <p className="notice">
            {plural(without, 'question')} {without === 1 ? 'was' : 'were'} not found in the marking scheme. For{' '}
            {without === 1 ? 'it' : 'them'} the AI decides what each mark is for, which is rougher.
          </p>
        )}
        <div className="row">
          <button onClick={() => shelf.change(doc.id, (d) => ({ ...d, stage: 'gather' }))}>Back to my pages</button>
        </div>
      </section>
      <ol className="asked">
        {asked.map((q, i) => (
          <li key={i} className="stack" data-off={!(q.marks > 0)}>
            <div className="row between">
              <button className="ask" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                <b>{q.n}.</b> <span>{q.question || 'Write the question'}</span>
              </button>
              <label className="out-of">
                <span className="sr">Maximum marks for question {q.n}</span>
                <NumberInput
                  label={`Maximum marks for question ${q.n}`}
                  min={0.5}
                  max={100}
                  step={0.5}
                  value={q.marks}
                  onChange={(marks) => put(i, { marks })}
                />
                <span aria-hidden="true">marks</span>
              </label>
            </div>
            {open === i && (
              <div className="stack">
                <label className="field">
                  <span>Question {q.n}</span>
                  <textarea
                    rows={Math.min(12, 3 + q.question.split('\n').length)}
                    maxLength={4000}
                    value={q.question}
                    onChange={(e) => put(i, { question: e.target.value })}
                  />
                </label>
                <div className="grid2">
                  <label className="field">
                    <span>Number</span>
                    <NumberInput
                      label={`Number of question ${q.n}`}
                      min={1}
                      max={99}
                      value={q.n}
                      onChange={(n) => n && put(i, { n: Math.round(n) })}
                    />
                  </label>
                  <label className="field">
                    <span>Chapter</span>
                    <select value={q.chapter} onChange={(e) => put(i, { chapter: e.target.value })}>
                      <option value="">Not sure</option>
                      {doc.chapters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {q.points.length > 0 && (
                  <div>
                    <h4>From the marking scheme</h4>
                    <ul className="plain">
                      {q.points.map((x, k) => (
                        <li key={k}>
                          {x.text} {x.marks > 0 && <small>({x.marks})</small>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <button
                  className="ghost start"
                  onClick={() => {
                    setOpen(null)
                    change((l) => l.filter((_, k) => k !== i))
                  }}
                >
                  Remove question {q.n}
                </button>
              </div>
            )}
            {open !== i && names.get(q.chapter) && <small>{names.get(q.chapter)}</small>}
          </li>
        ))}
      </ol>
      <section className="card stack">
        <p className="total" role="status">
          <b>
            {plural(asked.length, 'question')}, {plural(total, 'mark')}
          </b>
        </p>
        {problem && <p role="alert">{problem}</p>}
        <div className="row">
          <button className="main" disabled={!!problem} onClick={next}>
            Yes, these are right
          </button>
          <button onClick={add}>Add a question</button>
        </div>
      </section>
    </>
  )
}
