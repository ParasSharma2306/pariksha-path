import { abilities } from '../../ai/abilities'
import { start, stop, useJob } from '../../ai/jobs'
import { toMark } from '../../ai/estimate'
import { useAI } from '../../ai/keys'
import { giveUp, needsAI } from '../../ai/mark-test'
import { shelf } from '../../storage/tests'
import { Trip } from '../../ui/kit'
import { Cost, plural, setUpKey, Stopped, Used, using, Waiting } from './kit'
import { Photos } from './photos'

const written = (doc) => doc.questions.filter((q) => q.points)
const has = (a) => !!a?.text?.trim() || !!a?.drawn?.length
export const startMarking = (doc, p, before = (d) => d) => {
  shelf.change(doc.id, (d) => ({ ...before(d), stage: 'marking' }))
  void start(doc.id, 'mark', p.id)
}

/** After answering, and before anything is sent. */
export function HandIn({ doc }) {
  const p = using(useAI()),
    all = written(doc),
    here = all.filter((q) => has(doc.answers[q.n])).length,
    photos = p && abilities(p).images,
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
      {photos && <Photos doc={doc} p={p} />}
      {p && !photos && (
        <p>
          <small>
            {p.name} reads only text. To send photos of written answers, choose another provider.
            {n > 0 && ` ${plural(n, 'photo')} ${n === 1 ? 'is' : 'are'} kept here until then.`}
          </small>{' '}
          <button className="ghost" onClick={setUpKey}>
            Change
          </button>
          {n > 0 && (
            <button
              className="ghost"
              onClick={() => {
                shelf.change(doc.id, (d) => ({ ...d, pages: [] }))
                void shelf.dropPhotos(doc.id)
              }}
            >
              Delete the photos
            </button>
          )}
        </p>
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
