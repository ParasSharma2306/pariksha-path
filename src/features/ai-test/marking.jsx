import { start, stop, useJob } from '../../ai/jobs'
import { toMark } from '../../ai/estimate'
import { useAI } from '../../ai/keys'
import { giveUp, needsAI } from '../../ai/mark-test'
import { shelf } from '../../storage/tests'
import { Icon, Trip } from '../../ui/kit'
import { CannotSee, useSight } from '../see'
import { Cost, plural, setUpKey, Stopped, Used, using, Waiting } from './kit'
import { Add, Photos } from './photos'
import { MOST_PAGES } from '../../ai/read-pages'

const written = (doc) => doc.questions.filter((q) => q.points)
const has = (a) => !!a?.text?.trim() || !!a?.drawn?.length
export const startMarking = (doc, p, before = (d) => d) => {
  shelf.change(doc.id, (d) => ({ ...before(d), stage: 'marking' }))
  void start(doc.id, 'mark', p.id)
}

/** After answering, and before anything is sent. */
export function HandIn({ doc }) {
  const sight = useSight(),
    p = sight.p,
    all = written(doc),
    here = all.filter((q) => has(doc.answers[q.n])).length,
    photos = !sight.why,
    n = doc.pages.length
  return (
    <section className="card stack">
      {doc.late && (
        <p className="notice" role="alert">
          <b>Time is up.</b> Your answers were saved as they were.
        </p>
      )}
      <p>
        <b>Your answers are saved.</b> {here} of {plural(all.length, 'written answer')} typed.
      </p>
      <EachAnswer doc={doc} all={all} sight={sight} />
      {photos ? (
        <Photos doc={doc} p={p} />
      ) : (
        <div className="stack">
          <h3>Wrote on paper? Add photos</h3>
          <CannotSee sight={sight} label="Add photos">
            {n > 0 && (
              <small>
                {' '}
                {plural(n, 'photo')} {n === 1 ? 'is' : 'are'} kept here until then.
              </small>
            )}
          </CannotSee>
          {n > 0 && (
            <button
              className="ghost start"
              onClick={() => {
                shelf.change(doc.id, (d) => ({ ...d, pages: [] }))
                void shelf.dropPhotos(doc.id)
              }}
            >
              Delete the photos
            </button>
          )}
        </div>
      )}
      {!n &&
        (needsAI(doc) ? (
          <>
            {photos && <h3>No photos?</h3>}
            <GetMarks doc={doc} p={p} est={p && toMark(p, doc.questions, doc.answers)} />
          </>
        ) : (
          <>
            {!p && <GetMarks doc={doc} p={p} />}
            <div className="row">
              <button onClick={() => shelf.change(doc.id, giveUp)}>Finish with no written answers</button>
            </div>
          </>
        ))}
    </section>
  )
}
/** Each written question, with what there is for it and a place to add its photo. */
function EachAnswer({ doc, all, sight }) {
  return (
    <details className="each" open={!!doc.onPaper && !sight.why}>
      <summary>Add a photo to one question</summary>
      <ul className="plain rows">
        {all.map((q) => {
          const photos = doc.pages.filter((x) => x.q === q.n).length,
            typed = !!doc.answers[q.n]?.text?.trim(),
            has = [typed && 'typed', photos > 0 && plural(photos, 'photo')].filter(Boolean).join(', ')
          return (
            <li key={q.n} className="row between">
              <span>
                <b>Question {q.n}</b>
                <small>
                  {has ? (
                    <>
                      <Icon name="check" size={14} /> {has}
                    </>
                  ) : doc.answers[q.n]?.paper ? (
                    'On paper, no photo yet'
                  ) : (
                    'Nothing yet'
                  )}
                </small>
              </span>
              {sight.why ? (
                <button disabled>
                  Add photo<span className="sr"> of question {q.n}</span>
                </button>
              ) : (
                <Add
                  ready={() => doc.id}
                  more={{ q: q.n }}
                  room={MOST_PAGES - doc.pages.length}
                  camera="Add photo"
                  choose="Choose"
                  hidden={`of question ${q.n}`}
                />
              )}
            </li>
          )
        })}
      </ul>
    </details>
  )
}
export function GetMarks({ doc, p, est, disabled, before, children }) {
  if (!p)
    return (
      <div className="notice">
        <p>Written answers are marked with your own API key. Your answers stay here until you are ready.</p>
        <button className="main" onClick={setUpKey}>
          Set up a key
        </button>
      </div>
    )
  return (
    <>
      <Cost p={p} est={est}>
        <small>
          Only the written questions, their marking points and your answers are sent. Multiple choice is marked on this
          device.
        </small>
      </Cost>
      <div className="row">
        <button className="main" disabled={disabled} onClick={() => startMarking(doc, p, before)}>
          Mark my answers
        </button>
        {children}
      </div>
    </>
  )
}

export function Marking({ doc }) {
  const job = useJob(doc.id),
    p = using(useAI()),
    all = written(doc),
    n = all.filter((q) => doc.marks[q.n]).length
  return (
    <section className="card stack">
      <p role="status">
        <b>
          {n} of {plural(all.length, 'written answer')} marked
        </b>
      </p>
      <Trip value={n / Math.max(1, all.length)} label="Answers marked" />
      {job?.wait && <Waiting wait={job.wait} />}
      <Used doc={doc} />
      {job && !job.problem ? (
        <>
          <p>Each mark is saved as it arrives.</p>
          <div className="row">
            <button onClick={() => stop(doc.id)}>Stop</button>
          </div>
        </>
      ) : (
        <Stopped problem={job?.problem ?? 'stopped'} onAgain={p ? () => startMarking(doc, p) : null}>
          {!p && (
            <button className="main" onClick={setUpKey}>
              Set up a key
            </button>
          )}
          <button onClick={() => shelf.change(doc.id, giveUp)}>Finish, and mark the rest myself</button>
        </Stopped>
      )}
    </section>
  )
}
