import { useEffect, useRef, useState } from 'react'
import { giveUp, needsAI } from '../../ai/mark-test'
import { MOST_PAGES } from '../../ai/read-pages'
import { shelf } from '../../storage/tests'
import { Dialog, Icon } from '../../ui/kit'
import { CannotSee, useSight } from '../see'
import { Maths } from './maths'
import { plural, Report } from './kit'
import { Add, PageList } from './photos'

const answered = (q, a, doc) =>
  q.options ? a?.pick !== undefined : !!a?.text?.trim() || !!a?.paper || doc.pages.some((p) => p.q === q.n)
/** Ends the answering. A test with nothing for the AI to mark goes straight to its results. */
export const submit = (id, late) =>
  shelf.change(id, (d) => {
    if (d.stage !== 'running') return d
    const next = { ...d, stage: 'hand-in', late }
    return needsAI(next) || d.questions.some((q) => q.points) ? next : giveUp(next)
  })

const clock = (s) =>
  `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${String(Math.floor(s / 60) % 60).padStart(s >= 3600 ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`
/** The end is a saved time, so closing the app does not stop the clock. */
function Timer({ doc }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const look = () => {
      setNow(Date.now())
      if (Date.now() >= doc.endsAt) submit(doc.id, true)
    }
    look()
    const t = setInterval(look, 500)
    return () => clearInterval(t)
  }, [doc.id, doc.endsAt])
  const left = Math.max(0, Math.ceil((doc.endsAt - now) / 1000)),
    warn = left <= 60 ? '1 minute left' : left <= 300 ? '5 minutes left' : ''
  return (
    <>
      <b role="timer" className="clock" aria-label="Time left">
        {clock(left)}
      </b>
      <span className="sr" role="status">
        {warn}
      </span>
    </>
  )
}

/** A written answer: typed, on paper, or both. A photo can be added now or after the test. */
function Written({ doc, q, a, put }) {
  const sight = useSight(),
    pages = doc.pages.filter((p) => p.q === q.n),
    [typing, setTyping] = useState(!doc.onPaper || !!a?.text)
  return (
    <>
      {doc.onPaper && (
        <>
          <p>
            <b>Answer on paper.</b> Write “{q.n}” next to your answer. Add a photo now, or all of them after the test.
          </p>
          <label className="tick-row">
            <input type="checkbox" checked={!!a?.paper} onChange={(e) => put({ paper: e.target.checked })} />
            <span>I wrote this on paper</span>
          </label>
        </>
      )}
      {typing ? (
        <label className="field">
          <span>Your answer</span>
          <textarea rows={8} maxLength={5000} value={a?.text ?? ''} onChange={(e) => put({ text: e.target.value })} />
          <small>Write maths like x^2, sqrt(3) or 3/4. Show your steps.</small>
        </label>
      ) : (
        <button className="ghost start" onClick={() => setTyping(true)}>
          Type it instead
        </button>
      )}
      <div className="stack photo-now">
        {sight.why ? (
          <CannotSee sight={sight} label="Add photo" />
        ) : (
          <Add
            ready={() => doc.id}
            more={{ q: q.n }}
            room={MOST_PAGES - doc.pages.length}
            camera="Add photo"
            choose="From my phone"
            hidden={`of question ${q.n}`}
          />
        )}
        <PageList doc={doc} pages={pages} label={`Photos for question ${q.n}`} />
      </div>
    </>
  )
}

export function Run({ doc }) {
  const [asking, setAsking] = useState(false),
    head = useRef(null),
    moved = useRef(false)
  const n = Math.min(Math.max(1, doc.on ?? 1), doc.questions.length),
    q = doc.questions[n - 1],
    a = doc.answers[n],
    done = doc.questions.filter((x) => answered(x, doc.answers[x.n], doc)).length,
    toReview = doc.questions.filter((x) => doc.review[x.n]).length
  const change = (fn) => shelf.change(doc.id, (d) => (d.stage === 'running' ? fn(d) : d)),
    go = (on) => {
      moved.current = true
      change((d) => ({ ...d, on }))
    },
    put = (x) => change((d) => ({ ...d, answers: { ...d.answers, [n]: { ...d.answers[n], ...x } } }))
  useEffect(() => {
    if (!moved.current) return
    head.current?.focus({ preventScroll: true })
    head.current?.scrollIntoView({ block: 'nearest' })
  }, [n])
  return (
    <div className="run">
      <div className="run-bar">
        <span>
          {done} of {doc.questions.length} answered
        </span>
        {doc.endsAt ? <Timer doc={doc} /> : <span>No time limit</span>}
      </div>
      <section className="run-q stack">
        <div className="row between">
          <h3 ref={head} tabIndex={-1}>
            Question {n} of {doc.questions.length}
          </h3>
          <small>{plural(q.marks, 'mark')}</small>
        </div>
        <p className="q">
          <Maths code={doc.code}>{q.question}</Maths>
        </p>
        {q.options ? (
          <div className="options" role="radiogroup" aria-label={`Options for question ${n}`}>
            {q.options.map((o, k) => (
              <label key={k}>
                <input type="radio" name={`q${n}`} checked={a?.pick === k} onChange={() => put({ pick: k })} />
                <span>
                  ({'abcd'[k]}) <Maths code={doc.code}>{o}</Maths>
                </span>
              </label>
            ))}
          </div>
        ) : (
          <Written key={n} doc={doc} q={q} a={a} put={put} />
        )}
        <div className="row">
          <button
            aria-pressed={!!doc.review[n]}
            onClick={() => change((d) => ({ ...d, review: { ...d.review, [n]: !d.review[n] } }))}
          >
            {doc.review[n] ? 'Marked for review' : 'Mark for review'}
          </button>
          {q.options && a?.pick !== undefined && (
            <button className="ghost" onClick={() => put({ pick: undefined })}>
              Clear my answer
            </button>
          )}
        </div>
        <div className="row between">
          <button disabled={n === 1} onClick={() => go(n - 1)}>
            <Icon name="left" size={18} /> Previous
          </button>
          {n < doc.questions.length ? (
            <button className="main" onClick={() => go(n + 1)}>
              Next <Icon name="right" size={18} />
            </button>
          ) : (
            <button className="main" onClick={() => setAsking(true)}>
              Submit
            </button>
          )}
        </div>
        <Report doc={doc} q={q} />
      </section>
      <nav className="run-map stack" aria-label="Questions">
        <h3>All questions</h3>
        <ol>
          {doc.questions.map((x) => {
            const has = answered(x, doc.answers[x.n], doc),
              again = !!doc.review[x.n]
            return (
              <li key={x.n}>
                <button
                  data-done={has}
                  data-review={again}
                  aria-current={x.n === n ? 'step' : undefined}
                  aria-label={`Question ${x.n}, ${has ? 'answered' : 'not answered'}${again ? ', marked for review' : ''}`}
                  onClick={() => go(x.n)}
                >
                  {x.n}
                </button>
              </li>
            )
          })}
        </ol>
        <p className="run-key" aria-hidden="true">
          <i data-done="true" /> Answered <i data-review="true" /> For review
        </p>
        {n < doc.questions.length && <button onClick={() => setAsking(true)}>Submit the test</button>}
      </nav>
      {asking && (
        <Dialog title="Submit the test?" onClose={() => setAsking(false)}>
          <p>
            {done === doc.questions.length
              ? 'You answered every question.'
              : `${plural(doc.questions.length - done, 'question')} not answered here.`}
            {toReview > 0 && ` ${toReview} marked for review.`} You cannot change answers here after this.
            {doc.questions.some((x) => x.points) && ' If you wrote on paper, you can add photos next.'}
          </p>
          <div className="row">
            <button className="main" onClick={() => submit(doc.id, false)}>
              Submit
            </button>
            <button onClick={() => setAsking(false)}>Go back</button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
