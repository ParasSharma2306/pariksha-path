import { useState } from 'react'
import { confidence, logMistakes } from '../../app/actions'
import { useData } from '../../app/data'
import { REASONS } from '../../engine/constants'
import { byChapter, confidenceFrom, gotIn } from '../../ai/mark-test'
import { shelf } from '../../storage/tests'
import { store } from '../../storage/store'
import { Bar, Field, Odo } from '../../ui/kit'
import { toast } from '../../ui/toast'
import { Maths } from './maths'
import { Report, totalOf, Used } from './kit'

const CONF = ['Shaky', 'Okay', 'Sure']
const show = (n) => String(Math.round(n * 2) / 2)
const steps = (max) => Array.from({ length: max * 2 + 1 }, (_, i) => i / 2)

export function Results({ doc }) {
  const total = totalOf(doc),
    got = doc.questions.reduce((a, q) => a + gotIn(doc.marks[q.n]), 0),
    written = doc.questions.some((q) => q.points),
    chapters = byChapter(doc)
  return (
    <>
      <section className="card stack">
        <p className="count">
          <b>
            <Odo>{show(got)}</Odo>
          </b>
          <span>
            of {total} marks
            <small>
              {written
                ? 'An estimate by AI, not a teacher’s mark. Change any mark you disagree with.'
                : 'Marked on this device. The answer key was made by AI.'}
            </small>
          </span>
        </p>
        {chapters.length > 0 && <h3>By chapter</h3>}
        <ul className="bars">
          {chapters.map((c) => (
            <li key={c.id}>
              <span>{c.name}</span>
              <span>
                {show(c.got)} of {c.max}
              </span>
              <Bar value={c.got / c.max} label={c.name} />
            </li>
          ))}
        </ul>
        <AddToMap doc={doc} chapters={chapters} />
        <Used doc={doc} />
      </section>
      <ol className="questions">
        {doc.questions.map((q) => (
          <li key={q.n} className="stack">
            <Marked doc={doc} q={q} m={doc.marks[q.n]} />
          </li>
        ))}
      </ol>
    </>
  )
}

/** Nothing reaches the study data until the student presses the button. */
function AddToMap({ doc, chapters }) {
  const { subject, exam } = useData(),
    s = subject(doc.subjectId),
    here = chapters.filter((c) => s?.chapters.some((x) => x.id === c.id))
  if (doc.added) return <p className="notice">Added to your Marks Map.</p>
  if (!here.length)
    return doc.own && !chapters.length ? null : (
      <small>These chapters are not in your subjects, so there is nothing to add to your Marks Map.</small>
    )
  const ids = new Set(here.map((c) => c.id)),
    missed = doc.questions
      .map((q) => ({ q, lost: q.marks - gotIn(doc.marks[q.n]) }))
      .filter((x) => x.lost > 0 && ids.has(x.q.chapter))
  const add = () => {
    for (const c of here) {
      const conf = confidenceFrom(c.got / c.max)
      // The action switches a level off when it is pressed twice.
      if (store.state.chapters[c.id]?.conf !== conf) confidence(c.id, conf)
    }
    if (missed.length)
      logMistakes(
        missed.map(({ q, lost }) => ({
          subjectId: doc.subjectId,
          chapterId: q.chapter,
          reason: doc.reasons?.[q.n] ?? 'other',
          marks: lost,
          note: `${doc.own ? 'Checked paper' : 'AI test'}: ${q.question.slice(0, 80)}`,
        })),
        (id) => exam(id)?.date ?? null,
      )
    shelf.change(doc.id, (d) => ({ ...d, added: true }))
    toast('Added to your Marks Map.')
  }
  return (
    <details>
      <summary>Add these results to my Marks Map</summary>
      <div className="stack">
        <p>
          This sets how sure you are of each chapter:{' '}
          {here.map((c) => `${c.name}, ${CONF[confidenceFrom(c.got / c.max) - 1]}`).join('; ')}.
          {missed.length > 0 &&
            ` It also logs ${missed.length} ${missed.length === 1 ? 'mistake' : 'mistakes'}, which come back on Today.`}{' '}
          It does not tick Study, PYQs or Revision.
        </p>
        <div className="row">
          <button className="main" onClick={add}>
            Add to my Marks Map
          </button>
        </div>
      </div>
    </details>
  )
}

function Marked({ doc, q, m }) {
  const a = doc.answers[q.n],
    got = gotIn(m),
    change = (fn) => shelf.change(doc.id, (d) => ({ ...d, marks: { ...d.marks, [q.n]: fn(d.marks[q.n]) } })),
    setPoint = (i, yours) => change((x) => ({ ...x, points: x.points.map((p, k) => (k === i ? { ...p, yours } : p)) }))
  return (
    <>
      <div className="row between">
        <small>{doc.chapters.find((c) => c.id === q.chapter)?.name}</small>
        <b>
          {show(got)} of {q.marks}
        </b>
      </div>
      <p className="q">
        {q.n}. <Maths code={doc.code}>{q.question}</Maths>
      </p>
      {q.options ? (
        <>
          <ul className="options plain" aria-label={`Options for question ${q.n}`}>
            {q.options.map((o, k) => (
              <li key={k} data-right={k === q.answer} data-wrong={k === a?.pick && k !== q.answer}>
                ({'abcd'[k]}) <Maths code={doc.code}>{o}</Maths>
                {k === q.answer && <b> Correct</b>}
                {k === a?.pick && <b>{k === q.answer ? ', your answer' : ' Your answer'}</b>}
              </li>
            ))}
          </ul>
          {m.empty && <p>You did not answer this.</p>}
          <details>
            <summary>How to solve it</summary>
            <p className="said">
              <Maths code={doc.code}>{q.working}</Maths>
            </p>
          </details>
          <Disagree
            what={`the mark for question ${q.n}`}
            max={q.marks}
            p={m.points[0]}
            whole
            onChange={(yours) => setPoint(0, yours)}
          />
        </>
      ) : (
        <>
          <div>
            <h4>Your answer</h4>
            {a?.text?.trim() ? (
              <p className="said">{a.text}</p>
            ) : (
              <p>
                {a?.drawn?.length
                  ? 'A drawing, which was in your photo. Photos are deleted after marking.'
                  : 'You did not answer this.'}
              </p>
            )}
          </div>
          {m.talks && (
            <p className="notice">
              Part of this answer talks to the marker. It is marked only for what answers the question.
            </p>
          )}
          {m.unmarked && (
            <p className="notice">
              The AI did not mark this. Compare it with the model answer and give your own marks.
            </p>
          )}
          {q.points.length > 0 && (
            <div>
              <h4>Marks for each point</h4>
              <ul className="plain points">
                {q.points.map((pt, i) => {
                  const p = m.points[i]
                  return (
                    <li key={i}>
                      <div className="row between">
                        <span>
                          <Maths code={doc.code}>{pt.text}</Maths>
                        </span>
                        <b>
                          {show(p.yours ?? p.got)} of {pt.marks}
                        </b>
                      </div>
                      {p.rough && <small className="rough">Rough estimate, because it is judged from a drawing.</small>}
                      {p.reason && (
                        <p>
                          <Maths code={doc.code}>{p.reason}</Maths>
                        </p>
                      )}
                      {p.doubt && p.reason && (
                        <small>No mark, because the AI could not show this in your answer. Check it yourself.</small>
                      )}
                      <Disagree
                        what={`point ${i + 1} of question ${q.n}`}
                        max={pt.marks}
                        p={p}
                        onChange={(yours) => setPoint(i, yours)}
                      />
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
          {m.missing && (
            <div>
              <h4>What was missing</h4>
              <p>
                <Maths code={doc.code}>{m.missing}</Maths>
              </p>
            </div>
          )}
          {q.answer && (
            <details>
              <summary>{doc.own && !q.drafted ? 'From the marking scheme' : 'Model answer'}</summary>
              <p className="said">
                <Maths code={doc.code}>{q.answer}</Maths>
              </p>
            </details>
          )}
        </>
      )}
      {got < q.marks && !doc.added && (
        <Field label="What went wrong?">
          <select
            aria-label={`What went wrong in question ${q.n}?`}
            value={doc.reasons?.[q.n] ?? 'other'}
            onChange={(e) => {
              const reason = e.target.value
              shelf.change(doc.id, (d) => ({ ...d, reasons: { ...d.reasons, [q.n]: reason } }))
            }}
          >
            {REASONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Report doc={doc} q={q} />
    </>
  )
}

/** The student has the last word on every mark. */
function Disagree({ what, max, p, whole, onChange }) {
  const [open, setOpen] = useState(false),
    changed = p.yours !== undefined
  if (!open && !changed)
    return (
      <button className="ghost" onClick={() => setOpen(true)}>
        I disagree<span className="sr"> with {what}</span>
      </button>
    )
  return (
    <div className="row disagree">
      <label className="row">
        <span>Your mark</span>
        <select
          aria-label={`Your mark for ${what}`}
          value={p.yours ?? p.got}
          onChange={(e) => onChange(Number(e.target.value))}
        >
          {(whole ? [0, max] : steps(max)).map((n) => (
            <option key={n} value={n}>
              {n} of {max}
            </option>
          ))}
        </select>
      </label>
      {changed && <small>First mark: {show(p.got)}</small>}
      <button
        className="ghost"
        onClick={() => {
          setOpen(false)
          onChange(undefined)
        }}
      >
        Use the first mark
      </button>
    </div>
  )
}
