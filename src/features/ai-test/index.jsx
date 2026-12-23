import { useEffect, useState } from 'react'
import { iso, nice } from '../../engine/dates'
import { forget, hold, letGo, start, stop, useJob } from '../../ai/jobs'
import { useAI } from '../../ai/keys'
import { finished } from '../../ai/make-test'
import { hold as busy } from '../../app/busy'
import { useBack } from '../../app/nav'
import { forBackup, shelf, useShelf } from '../../storage/tests'
import { Icon, Trip } from '../../ui/kit'
import { toast } from '../../ui/toast'
import { Label, plural, setUpKey, Stopped, titleOf, totalOf, Used, using, Waiting } from './kit'
import { Make } from './make'
import { HandIn, Marking } from './marking'
import { Reading } from './photos'
import { Check } from './check'
import { Results } from './results'
import { Run } from './run'
import { Confirm, Gather, NewSheet } from './sheet'
import { gotIn } from '../../ai/mark-test'
import './ai-test.css'

/** Where the student is. It stays while they look at another tab of the app. "new" and "sheet" are the forms. */
const desk = { at: null, direct: false }

/** `first` opens a form at once, for example from the card on Practice. Back then leads out again. */
export default function AITests({ onExit, first, onStarted }) {
  const { status, tests, unsaved } = useShelf(),
    [at, setAt] = useState(() => {
      if (first) Object.assign(desk, { at: first, direct: true })
      return desk.at
    }),
    direct = at === 'sheet' && desk.direct
  const leave = () => {
    Object.assign(desk, { at: null, direct: false })
    onExit()
  }
  const open = (to) => {
    if (desk.at && !['new', 'sheet'].includes(desk.at)) letGo(desk.at)
    Object.assign(desk, { at: to, direct: false })
    setAt(to)
    scrollTo(0, 0)
  }
  useEffect(() => {
    void shelf.start()
    onStarted?.()
  }, [])
  useBack(true, leave)
  useBack(!!at && !direct, () => open(null))
  const doc = tests.find((d) => d.id === at),
    // Closing now would lose answers, so the browser asks first.
    risky =
      unsaved > 0 ||
      (['off', 'error'].includes(status) &&
        tests.some((d) => ['running', 'hand-in', 'gather', 'photos', 'confirm', 'check', 'marking'].includes(d.stage)))
  // The test stays open while the student looks at another tab of the app, so this is not undone there.
  useEffect(() => {
    if (status !== 'loading') busy('ai-test', !!doc && !['making', 'ready', 'done'].includes(doc.stage))
  }, [doc?.stage, status])
  useEffect(() => {
    if (!risky) return
    const ask = (e) => e.preventDefault()
    addEventListener('beforeunload', ask)
    return () => removeEventListener('beforeunload', ask)
  }, [risky])
  return (
    <div className="ai-tests stack">
      <div className="row between no-print">
        <button onClick={() => (at && !direct ? open(null) : leave())}>
          <Icon name="left" size={18} /> {at && !direct ? 'All AI tests' : 'Practice'}
        </button>
      </div>
      <Trouble status={status} unsaved={unsaved} />
      {status === 'loading' ? (
        <p className="empty">Loading</p>
      ) : at === 'new' ? (
        <>
          <h2 className="title">Make a test with AI</h2>
          <Label />
          <Make onMade={open} />
        </>
      ) : at === 'sheet' ? (
        <>
          <h2 className="title">Check my answer sheet</h2>
          <NewSheet tests={tests} onMade={open} onOpen={open} />
        </>
      ) : doc ? (
        <Open key={doc.id} doc={doc} />
      ) : (
        <List tests={tests} onOpen={open} />
      )}
    </div>
  )
}

function Trouble({ status, unsaved }) {
  if (status === 'off')
    return (
      <p className="notice bad" role="alert">
        <b>This browser is not saving tests.</b> Finish the test and get your marks before you close this page.
      </p>
    )
  if (status === 'error')
    return (
      <p className="notice bad" role="alert">
        <b>The last change could not be saved.</b> Your device may be full. Submit your test before you close this page.
      </p>
    )
  if (unsaved > 0)
    return (
      <p className="notice bad" role="alert">
        <b>{plural(unsaved, 'photo')} could not be saved on this device.</b> Submit your answers and get your marks
        before you close this page, or the photos are lost.
      </p>
    )
  return null
}

const STATE = {
  making: (d) => `${d.questions.length} of ${d.wanted} questions ready`,
  ready: (d) => `Ready, ${plural(d.questions.length, 'question')}`,
  running: (d) => `Started, on question ${d.on ?? 1} of ${d.questions.length}`,
  'hand-in': () => 'Waiting to be marked',
  gather: (d) => `Adding pages, ${d.pages.length} so far`,
  confirm: () => 'Waiting for you to check the questions',
  photos: (d) =>
    `Reading photos, ${d.pages.filter((p) => p.state === 'done').length} of ${plural(d.pages.length, 'page')}`,
  check: () => 'Waiting for you to check what was read',
  marking: () => 'Marking is not finished',
  done: (d) => `${d.questions.reduce((a, q) => a + gotIn(d.marks[q.n]), 0)} of ${totalOf(d)} marks`,
}
function List({ tests, onOpen }) {
  const remove = (d) => {
    forget(d.id)
    void shelf.remove(d.id)
    toast('Test deleted.', () => shelf.put(forBackup(d)))
  }
  return (
    <>
      <h2 className="title">Tests made with AI</h2>
      <Label />
      <div className="row">
        <button className="main" onClick={() => onOpen('new')}>
          Make a new test
        </button>
        <button onClick={() => onOpen('sheet')}>Check my answer sheet</button>
      </div>
      {tests.length > 0 && (
        <ul className="plain rows">
          {tests.map((d) => (
            <li key={d.id} className="row between">
              <button className="test" onClick={() => onOpen(d.id)}>
                <b>{titleOf(d)}</b>
                <small>
                  {STATE[d.stage](d)}. {nice(iso(new Date(d.at)))}
                </small>
                {!d.own && <small>{d.chapters.map((c) => c.name).join(', ')}</small>}
              </button>
              <button className="icon" aria-label={`Delete the test in ${titleOf(d)}`} onClick={() => remove(d)}>
                <Icon name="close" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

const VIEW = {
  making: Making,
  ready: Ready,
  running: Run,
  'hand-in': HandIn,
  gather: Gather,
  photos: Reading,
  confirm: Confirm,
  check: Check,
  marking: Marking,
  done: Results,
}
function Open({ doc }) {
  const [mine, setMine] = useState(null)
  useEffect(() => {
    let live = true
    void hold(doc.id).then((x) => live && setMine(x))
    return () => {
      live = false
    }
  }, [doc.id])
  if (mine === null) return <p className="empty">Loading</p>
  if (!mine)
    return (
      <p className="notice" role="alert">
        <b>This test is open in another tab.</b> Go on there, or close that tab first.
      </p>
    )
  const View = VIEW[doc.stage]
  return (
    <>
      <h2 className="title">{titleOf(doc)}</h2>
      <Label doc={doc} />
      <View doc={doc} />
    </>
  )
}

function Making({ doc }) {
  const job = useJob(doc.id),
    ai = useAI(),
    p = using(ai),
    n = doc.questions.length,
    go = () => void start(doc.id, 'make', p.id)
  const enough = n > 0 && (
    <button onClick={() => shelf.change(doc.id, finished)}>Use the {plural(n, 'question')} that are ready</button>
  )
  return (
    <section className="card stack">
      <div role="status">
        <p>
          <b>
            {n} of {doc.wanted} questions ready
          </b>
        </p>
        {job && !job.problem && !job.wait && (
          <p>
            {doc.draft ? 'Solving the next ones again, to check their answers.' : 'Writing the next ones.'}
            {doc.dropped > 0 && ` ${plural(doc.dropped, 'question')} did not pass and will be replaced.`}
          </p>
        )}
      </div>
      <Trip value={n / doc.wanted} label="Questions ready" />
      {job?.wait && <Waiting wait={job.wait} />}
      <Used doc={doc} />
      {job?.problem ? (
        <Stopped problem={job.problem} onAgain={job.problem === 'none' || job.problem === 'cap' || !p ? null : go}>
          {enough}
        </Stopped>
      ) : job ? (
        <>
          <p>You can look at other tabs of this app. Each part is saved as it arrives.</p>
          <div className="row">
            <button onClick={() => stop(doc.id)}>Stop</button>
          </div>
        </>
      ) : (
        <>
          <p>This test is not finished. It goes on from where it stopped.</p>
          <div className="row">
            {p ? (
              <button className="main" onClick={go}>
                Continue
              </button>
            ) : (
              <button className="main" onClick={setUpKey}>
                Set up a key
              </button>
            )}
            {enough}
          </div>
        </>
      )}
    </section>
  )
}

function Ready({ doc }) {
  const n = doc.questions.length
  return (
    <section className="card stack">
      <p>
        <b>
          {plural(n, 'question')}, {plural(totalOf(doc), 'mark')}
        </b>
        {doc.minutes ? `, ${doc.minutes} minutes` : ', no time limit'}. No calculators.
      </p>
      {n < doc.wanted && (
        <p className="notice">
          You asked for {doc.wanted}. Only {n} passed the checks, so the test is shorter.
        </p>
      )}
      <p>
        Every question was solved a second time without its answer, and both agreed. The same AI did both, so some can
        still be wrong.
      </p>
      <Used doc={doc} />
      <div className="row">
        <button
          className="main"
          onClick={() => {
            const now = Date.now()
            shelf.change(doc.id, (d) => ({
              ...d,
              stage: 'running',
              on: 1,
              endsAt: d.minutes ? now + d.minutes * 60_000 : null,
            }))
            scrollTo(0, 0)
          }}
        >
          Start the test
        </button>
      </div>
      {doc.minutes > 0 && (
        <small>The clock keeps going if you close the app. Your answers are saved as you type.</small>
      )}
    </section>
  )
}
