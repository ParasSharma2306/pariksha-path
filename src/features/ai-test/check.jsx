import { useState } from 'react'
import { abilities } from '../../ai/abilities'
import { toMark } from '../../ai/estimate'
import { useAI } from '../../ai/keys'
import { giveUp, needsAI } from '../../ai/mark-test'
import { pagesOf } from '../../ai/own-paper'
import { acceptSheet, place, unclearIn } from '../../ai/read-pages'
import { shelf } from '../../storage/tests'
import { Dialog } from '../../ui/kit'
import { plural, setUpKey, using } from './kit'
import { GetMarks } from './marking'
import { Maths } from './maths'
import { PageDialog } from './photos'

/** What was read from the photos, by question number. Nothing is marked until the student has checked it. */
export function Check({ doc }) {
  const p = using(useAI()),
    [look, setLook] = useState(null),
    [back, setBack] = useState(false),
    { answers, loose } = doc.sheet,
    pages = pagesOf(doc, 'answer'),
    unread = pages.filter((x) => x.state !== 'done').length,
    missed = pages.reduce((a, x) => a + (x.missed?.length ?? 0), 0),
    unclear = doc.questions.reduce((a, q) => a + (q.options ? 0 : unclearIn(answers[q.n]?.text)), 0),
    drawn = doc.questions.some((q) => q.points?.some((x) => x.diagram) && answers[q.n]?.drawn?.length),
    next = acceptSheet(doc)
  const sheet = (fn) => shelf.change(doc.id, (d) => (d.stage === 'check' ? { ...d, sheet: fn(d.sheet) } : d)),
    put = (n, x) =>
      sheet((s) => ({
        ...s,
        answers: { ...s.answers, [n]: { text: '', pages: [], drawn: [], joined: false, ...s.answers[n], ...x } },
      }))
  const Pages = ({ list }) =>
    list.map((n) => (
      <button key={n} className="ghost" onClick={() => setLook(n)}>
        {pages[n - 1]?.pdf ? 'See the PDF' : `See page ${n}`}
      </button>
    ))
  return (
    <>
      <section className="card stack">
        <p>
          <b>Check what was read from your photos.</b> Fix any word that was copied wrongly. Do not add anything you did
          not write in the test.
        </p>
        {unclear > 0 && (
          <p className="notice">
            <b>{plural(unclear, 'place')} could not be read</b> and {unclear === 1 ? 'is' : 'are'} marked [unclear].
            Type what you wrote there.
          </p>
        )}
        {missed > 0 && (
          <p className="notice">
            {plural(missed, 'page')} of your PDF could not be read. Add a photo of it, or type it here.
          </p>
        )}
        {unread > 0 && <p className="notice">{plural(unread, 'page')} left out, because it was not read.</p>}
        <div className="row">
          <button onClick={() => setBack(true)}>Back to my photos</button>
          {doc.own && (
            <button onClick={() => shelf.change(doc.id, (d) => ({ ...d, stage: 'confirm', sheet: undefined }))}>
              Back to the questions
            </button>
          )}
        </div>
      </section>
      {loose.length > 0 && (
        <section className="stack" aria-label="Answers without a question number">
          <h3>Which question is this?</h3>
          <p>No question number was found next to {loose.length === 1 ? 'this answer' : 'these answers'}.</p>
          <ul className="plain rows">
            {loose.map((x, i) => (
              <li key={x.id} className="stack">
                <p className="said">{x.text || 'A drawing.'}</p>
                {x.said && <small>Written next to it: {x.said}</small>}
                <div className="row">
                  <select
                    aria-label={`Question for loose answer ${i + 1}`}
                    value=""
                    onChange={(e) => {
                      const v = e.target.value
                      sheet((s) => place(s, x.id, v === 'none' ? null : Number(v)))
                    }}
                  >
                    <option value="" disabled>
                      Choose a question
                    </option>
                    {doc.questions.map((q) => (
                      <option key={q.n} value={q.n}>
                        Question {q.n}
                      </option>
                    ))}
                    <option value="none">Leave it out</option>
                  </select>
                  <Pages list={[x.page]} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ol className="questions">
        {doc.questions.map((q) => {
          const a = answers[q.n],
            holes = q.options ? 0 : unclearIn(a?.text)
          return (
            <li key={q.n} className="stack">
              <p className="q">
                {q.n}. <Maths code={doc.code}>{q.question}</Maths>
              </p>
              {q.options ? (
                <label className="field">
                  <span>Your option for question {q.n}</span>
                  <select
                    value={a?.pick ?? ''}
                    onChange={(e) => put(q.n, { pick: e.target.value === '' ? undefined : Number(e.target.value) })}
                  >
                    <option value="">Not answered</option>
                    {q.options.map((_, k) => (
                      <option key={k} value={k}>
                        ({'abcd'[k]})
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="field">
                  <span>Your answer to question {q.n}</span>
                  <textarea
                    rows={Math.min(14, 3 + (a?.text ?? '').split('\n').length)}
                    maxLength={8000}
                    value={a?.text ?? ''}
                    onChange={(e) => put(q.n, { text: e.target.value })}
                  />
                </label>
              )}
              {holes > 0 && <small className="rough">{plural(holes, '[unclear] place')} in this answer.</small>}
              {!a?.text && !a?.drawn?.length && a?.pick === undefined && (
                <small>Nothing was found for this question.</small>
              )}
              {a?.joined && (
                <small>Joined from pages {a.pages.join(' and ')}. Check that it all belongs to this question.</small>
              )}
              {a?.drawn?.length > 0 && q.points?.some((x) => x.diagram) && (
                <small>Your drawing is marked from the photo. Those marks are a rough estimate.</small>
              )}
              {a?.pages?.length > 0 && (
                <div className="row">
                  <Pages list={a.pages} />
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <section className="card stack">
        {loose.length > 0 && (
          <p className="notice" role="status">
            First choose a question for {plural(loose.length, 'loose answer')} at the top.
          </p>
        )}
        {drawn && p && !abilities(p).images && (
          <p className="notice">
            {p.name} cannot see drawings, so they would get no marks.{' '}
            <button className="ghost" onClick={setUpKey}>
              Use another provider
            </button>
          </p>
        )}
        {needsAI(next) ? (
          <GetMarks
            doc={doc}
            p={p}
            est={p && toMark(p, next.questions, next.answers)}
            disabled={loose.length > 0}
            before={acceptSheet}
          />
        ) : (
          <div className="row">
            <button disabled={loose.length > 0} onClick={() => shelf.change(doc.id, (d) => giveUp(acceptSheet(d)))}>
              Finish with no written answers
            </button>
          </div>
        )}
      </section>
      {look && pages[look - 1] && (
        <PageDialog doc={doc} page={pages[look - 1]} n={look} onClose={() => setLook(null)} />
      )}
      {back && (
        <Dialog title="Go back to your photos?" onClose={() => setBack(false)}>
          <p>Your changes to the text here are lost. Pages that were read are not read again unless you change them.</p>
          <div className="row">
            <button
              className="main"
              onClick={() =>
                shelf.change(doc.id, (d) => ({ ...d, stage: d.own ? 'gather' : 'hand-in', sheet: undefined }))
              }
            >
              Go back
            </button>
            <button onClick={() => setBack(false)}>Stay here</button>
          </div>
        </Dialog>
      )}
    </>
  )
}
