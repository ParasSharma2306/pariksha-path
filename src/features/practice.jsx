import { Suspense, useEffect, useMemo, useState } from 'react'
import { active, logMistakes } from '../app/actions'
import { hold } from '../app/busy'
import { useData } from '../app/data'
import { go, setNav, useBack, useNav } from '../app/nav'
import { buildPaper, buildSections, decodeChallenge, paperMinutes, sectionSources, sources } from '../engine/paper'
import { uid } from '../engine/planner'
import { newSeed } from '../engine/rng'
import { examined } from '../engine/subject'
import { DIFFICULTIES, DIFFICULTY_LABEL, REASONS } from '../engine/constants'
import { waitingFor } from '../generators'
import { update, useAppState } from '../storage/store'
import { Empty, Field, NumberInput, Odo, Seg, SubjectSelect, Trip } from '../ui/kit'
import { petals } from '../ui/petals'
import { toast } from '../ui/toast'
import { fromQuestion } from '../ai/prompts'
import { AIButtons, openAI } from './ai-buttons'
import { REPO, Steps } from './question'
import { ready as later } from '../app/ready'

const AITests = later(() => import('./ai-test'))

const MODES = [
  ['practice', 'Practice'],
  ['chapter', 'Chapter'],
  ['section', 'Sections'],
  ['full', 'Full paper'],
]
const TYPE = {
  mcq: 'multiple choice',
  'very-short': 'very short answer',
  short: 'short answer',
  long: 'long answer',
  case: 'case study',
}

/** The paper being answered. It stays here while you look at another tab, until you leave it. */
const desk = { paper: null, parts: {}, ai: false, first: null }
function useDesk(name, first) {
  const [v, set] = useState(() => (name in desk.parts ? desk.parts[name] : (desk.parts[name] = first())))
  return [
    v,
    (x) => {
      desk.parts[name] = x
      set(x)
    },
  ]
}

export default function Practice() {
  const { subjects } = useData(),
    nav = useNav(),
    [paper, putPaper] = useState(desk.paper),
    [bad, setBad] = useState(false),
    [open, setOpen] = useState(null),
    [ai, putAI] = useState(desk.ai)
  const setAI = (on, first = null) => {
    desk.ai = on
    desk.first = first
    putAI(on)
    scrollTo(0, 0)
  }
  const setPaper = (p) => {
    hold('paper', !!p)
    desk.paper = p
    desk.parts = {}
    putPaper(p)
    scrollTo(0, 0)
  }
  const quick = nav.quick
  useEffect(() => {
    if (!quick) return
    const p = decodeChallenge(quick)
    setNav({ quick: null })
    setOpen(p)
    setBad(!p)
    if (p) {
      setPaper(null)
      setAI(false)
    }
  }, [quick])
  if (ai)
    return (
      <Suspense fallback={<Empty>Loading</Empty>}>
        <AITests onExit={() => setAI(false)} first={desk.first} onStarted={() => (desk.first = null)} />
      </Suspense>
    )
  if (paper)
    return <PaperView key={`${paper.seed}${paper.title}${paper.total}`} paper={paper} onExit={() => setPaper(null)} />
  const ready = subjects.filter(canPractise),
    rest = subjects.filter((x) => !ready.includes(x)),
    s = subjects.find((x) => x.id === nav.subject) ?? ready[0]
  return (
    <>
      {bad && (
        <p className="notice">
          This challenge link cannot be opened. It may be cut short, or its questions are not available yet.
        </p>
      )}
      {open && (
        <section className="card">
          <h2>You have a challenge</h2>
          <p>
            {open.questions.length} questions, {open.total} marks. Everyone who opens this link gets the same paper.
            Your score stays on your device.
          </p>
          <div className="row">
            <button
              className="main"
              onClick={() => {
                setPaper(open)
                setOpen(null)
              }}
            >
              Start the challenge
            </button>
            <button onClick={() => setOpen(null)}>Not now</button>
          </div>
        </section>
      )}
      {__SHOW_UNREVIEWED__ && (
        <div className="notice bad row between">
          <p>This preview shows questions that nobody has checked yet.</p>
          <button onClick={() => go('review')}>Check questions</button>
        </div>
      )}
      <Now onAI={(first) => setAI(true, first)} all={!ready.length} />
      {!subjects.length ? (
        <Empty>Add a subject in Syllabus first.</Empty>
      ) : !ready.length ? (
        <NothingYet subjects={subjects} />
      ) : (
        <>
          <div className="picker">
            {ready.includes(s) ? (
              <SubjectSelect subjects={ready} value={s.id} onChange={(subject) => setNav({ subject })} />
            ) : (
              <>
                <h2 className="title">{s.name}</h2>
                <button onClick={() => setNav({ subject: ready[0].id })}>Practise {ready[0].name}</button>
              </>
            )}
          </div>
          {ready.includes(s) ? (
            <Builder key={s.id} s={s} onPaper={setPaper} onAI={() => setAI(true)} />
          ) : (
            <>
              <Waiting ids={s.chapters.map((c) => c.id)} />
              <Papers list={[s]} />
              <ul className="now">
                <WithAI onOpen={() => setAI(true)} />
                <Stuck />
              </ul>
            </>
          )}
          {rest.length > 0 && (
            <details className="later">
              <summary>
                {rest.length} {rest.length === 1 ? 'subject' : 'subjects'} with nothing to practise yet
              </summary>
              <p>These have official papers only.</p>
              <div className="row names">
                {rest.map((x) => (
                  <button
                    key={x.id}
                    onClick={() => {
                      setNav({ subject: x.id })
                      scrollTo(0, 0)
                    }}
                  >
                    {x.name}
                  </button>
                ))}
              </div>
            </details>
          )}
        </>
      )}
    </>
  )
}
const canPractise = (s) =>
  sources(
    s.pack,
    examined(s.chapters).map((c) => c.id),
  ).length > 0

function Waiting({ ids }) {
  const n = waitingFor(ids)
  return (
    <p className="empty">
      Not available yet.
      {n > 0 &&
        ` ${n} question ${n === 1 ? 'set is' : 'sets are'} written and waiting for someone to check ${n === 1 ? 'it' : 'them'}.`}{' '}
      The official papers are ready to use.
    </p>
  )
}
/** The public site before any question has been checked: lead with what works today. */
function NothingYet({ subjects }) {
  return (
    <>
      <Papers list={subjects} />
      <section className="later">
        <h2>Practice questions</h2>
        <Waiting ids={subjects.flatMap((s) => s.chapters.map((c) => c.id))} />
        <a href={REPO} target="_blank" rel="noreferrer">
          Help check them on GitHub
        </a>
      </section>
    </>
  )
}
/** Each opens a screen that also says what is missing, for example a key. `all` adds the two that make or explain questions. */
const Now = ({ onAI, all }) => (
  <ul className="now">
    <li className="sheet-card">
      <div>
        <h2>Check my answer sheet</h2>
        <p>Photograph any paper and your answers. AI marks each step.</p>
      </div>
      <button onClick={() => onAI('sheet')}>Add photos</button>
    </li>
    {all && <WithAI onOpen={() => onAI()} />}
    {all && <Stuck />}
  </ul>
)
const WithAI = ({ onOpen }) => (
  <li>
    <div>
      <h2>Make a test with AI</h2>
      <p>From your chapters. Nobody has reviewed its questions.</p>
    </div>
    <button onClick={onOpen}>Open AI tests</button>
  </li>
)
const Stuck = () => (
  <li>
    <div>
      <h2>Stuck on a question?</h2>
      <p>Get it explained, or your answer marked. AI can be wrong.</p>
    </div>
    <button onClick={() => openAI()}>Get AI help</button>
  </li>
)
const SESSION = /^(.*?) (20\d\d-\d\d)(?: \(last session\))?$/
/** One line for each subject. The session is said once at the top, and again only where it differs. */
function Papers({ list }) {
  const have = list.filter((s) => s.pack?.papers.length)
  if (!have.length) return <Empty>No official links are stored for this subject.</Empty>
  const of = (s) => s.pack.papers.map((p) => ({ ...p, bits: SESSION.exec(p.label) ?? [null, p.label, ''] })),
    newest = have
      .flatMap(of)
      .map((p) => p.bits[2])
      .sort()
      .at(-1)
  return (
    <section aria-label="Official papers" className="papers">
      <header className="papers-top">
        <h2>Official CBSE papers{newest && ` ${newest}`}</h2>
        <div>
          <p>PDFs on the CBSE site. Sit one against the clock, then save your marks.</p>
          <button className="soft" onClick={() => setNav({ dialog: 'sit', sit: null })}>
            Sit a paper
          </button>
        </div>
      </header>
      {have.map((s) => {
        const papers = of(s),
          old = papers.every((p) => p.bits[2] !== newest) && papers[0].bits[2]
        return (
          <div key={s.id}>
            <h3>
              {s.name}
              {old && <small>From {old}</small>}
              <Done s={s} />
            </h3>
            <span className="row">
              {papers.map((p) => (
                <a key={p.url} href={p.url} target="_blank" rel="noreferrer">
                  {p.bits[1]}
                  <span className="sr">
                    {' '}
                    {p.bits[2]}, {s.name}
                  </span>
                </a>
              ))}
            </span>
          </div>
        )
      })}
      <Past list={have} />
    </section>
  )
}
/** How many of a subject's official papers have marks saved, with the best share. */
function Done({ s }) {
  const { mocks } = useAppState(),
    mine = mocks.filter((m) => m.subjectId === s.id && m.paper && m.max > 0),
    n = new Set(mine.map((m) => m.paper)).size
  if (!n) return null
  return (
    <small>
      {n} done, best {Math.round(Math.max(...mine.map((m) => m.got / m.max)) * 100)}%
    </small>
  )
}
const KIND = { paper: 'Question papers', scheme: 'Marking schemes' }
/** The board papers of earlier years. Closed at first, because each subject has six files. */
function Past({ list }) {
  const have = list.filter((s) => s.pack.past?.length)
  if (!have.length) return null
  const years = have.flatMap((s) => s.pack.past.map((p) => p.year))
  return (
    <details className="past">
      <summary>
        Board exam papers, {Math.min(...years)} to {Math.max(...years)}
      </summary>
      <p>
        From CBSE’s site. A ZIP holds every set for that year and can be large, so use Wi-Fi. The syllabus may have
        changed since then.
      </p>
      {have.map((s) => (
        <section key={s.id} aria-label={`${s.name}, past papers`}>
          <h3>{s.name}</h3>
          <ul>
            {[...new Set(s.pack.past.map((p) => p.year))].map((year) => (
              <li key={year}>
                <b>{year}</b>
                <span>
                  {s.pack.past
                    .filter((p) => p.year === year)
                    .map((p) => (
                      <a key={p.kind} href={p.url} target="_blank" rel="noreferrer">
                        {KIND[p.kind]}
                        <span className="sr">
                          {' '}
                          for {s.name} {year}
                        </span>
                        <small>
                          {p.file.toUpperCase()}, {p.mb < 10 ? p.mb : Math.round(p.mb)} MB
                        </small>
                      </a>
                    ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </details>
  )
}

function Builder({ s, onPaper, onAI }) {
  const [mode, setMode] = useState('practice'),
    [levels, setLevels] = useState(['easy', 'moderate']),
    [total, setTotal] = useState(20),
    [picked, setPicked] = useState([]),
    [timed, setTimed] = useState(true),
    [err, setErr] = useState('')
  const chapters = useMemo(() => examined(s.chapters).map((c) => ({ c, n: sources(s.pack, [c.id]).length })), [s])
  const ready = chapters.filter((x) => x.n),
    later = chapters.filter((x) => !x.n)
  const secs = s.pack?.blueprint?.sections ?? [],
    can = secs.map((x) => (s.pack ? sectionSources(s.pack, x).length > 0 : false))
  const make = (p) => {
    if (p) onPaper(p)
    else setErr('There are not enough questions for that choice. Try more chapters or another total.')
  }
  const build = () => {
    setErr('')
    make(
      buildPaper({
        title: mode === 'practice' ? `${s.name} practice` : `${s.name} chapter test`,
        pack: s.pack,
        chapterIds: picked,
        levels,
        total: total ?? 0,
        seed: newSeed(),
        timed: mode === 'chapter' && timed,
      }),
    )
  }
  return (
    <>
      <Seg views label="Practice mode" value={mode} onChange={setMode} options={MODES} />
      {mode === 'practice' || mode === 'chapter' ? (
        <div className="builder">
          <section>
            <div className="row between">
              <h2>Chapters</h2>
              <button
                className="ghost"
                onClick={() => setPicked(picked.length === ready.length ? [] : ready.map((x) => x.c.id))}
              >
                {picked.length === ready.length ? 'Clear all' : 'Pick all'}
              </button>
            </div>
            <div className="picks">
              {ready.map(({ c }) => (
                <label key={c.id}>
                  <input
                    type="checkbox"
                    checked={picked.includes(c.id)}
                    onChange={() =>
                      setPicked(picked.includes(c.id) ? picked.filter((x) => x !== c.id) : [...picked, c.id])
                    }
                  />
                  <b>{c.name}</b>
                </label>
              ))}
            </div>
            {later.length > 0 && (
              <details className="later">
                <summary>
                  {later.length} {later.length === 1 ? 'chapter' : 'chapters'} not ready yet
                </summary>
                <p>{later.map((x) => x.c.name).join(', ')}.</p>
              </details>
            )}
          </section>
          <section className="panel stack">
            <fieldset>
              <legend>Difficulty</legend>
              <div className="seg">
                {DIFFICULTIES.map((d) => (
                  <button
                    type="button"
                    key={d}
                    aria-pressed={levels.includes(d)}
                    onClick={() => setLevels(levels.includes(d) ? levels.filter((x) => x !== d) : [...levels, d])}
                  >
                    {DIFFICULTY_LABEL[d]}
                  </button>
                ))}
              </div>
            </fieldset>
            <Field
              label="Total marks"
              hint={
                mode === 'chapter' && timed && total
                  ? `Time: ${paperMinutes(s.pack, total)} minutes, the same pace as the board exam.`
                  : undefined
              }
            >
              <NumberInput
                label="Total marks"
                min={1}
                max={100}
                value={total}
                onChange={(v) => setTotal(v === null ? null : Math.round(v))}
              />
            </Field>
            {mode === 'chapter' && (
              <label className="switch">
                <input type="checkbox" role="switch" checked={timed} onChange={(e) => setTimed(e.target.checked)} />
                <span>Use a timer</span>
              </label>
            )}
            {err && <p role="alert">{err}</p>}
            <button className="main" disabled={!picked.length || !levels.length || !total} onClick={build}>
              Make {mode === 'practice' ? 'questions' : 'test'}
            </button>
            {!picked.length && <small>Pick at least one chapter.</small>}
          </section>
        </div>
      ) : !secs.length ? (
        <Empty>Not available yet. The section layout of this subject’s sample paper has not been added.</Empty>
      ) : mode === 'section' ? (
        <ul className="plain rows">
          {secs.map((x, i) => (
            <li key={x.name} className="row between">
              <div>
                <h3>Section {x.name}</h3>
                <p>
                  {x.count} {TYPE[x.type]} questions, {x.marks} {x.marks === 1 ? 'mark' : 'marks'} each
                </p>
              </div>
              {can[i] ? (
                <button
                  className="main"
                  onClick={() => {
                    setErr('')
                    make(buildSections(s.pack, [x], newSeed(), `${s.name}, Section ${x.name}`))
                  }}
                >
                  Start
                </button>
              ) : (
                <small>Not available yet</small>
              )}
            </li>
          ))}
        </ul>
      ) : can.every(Boolean) ? (
        <section className="card">
          <p>
            All {secs.length} sections in the order of the official sample paper:{' '}
            {secs.reduce((a, x) => a + x.count * x.marks, 0)} marks in {s.pack.theory.minutes} minutes.
          </p>
          <button className="main" onClick={() => make(buildSections(s.pack, secs, newSeed(), `${s.name} full paper`))}>
            Start full paper
          </button>
        </section>
      ) : (
        <Empty>
          Not available yet. Still missing:{' '}
          {secs
            .filter((_, i) => !can[i])
            .map((x) => `Section ${x.name} (${TYPE[x.type]})`)
            .join(', ')}
          . For a full mock today, use the official sample paper below.
        </Empty>
      )}
      <Papers list={[s]} />
      <ul className="now">
        <WithAI onOpen={onAI} />
        <Stuck />
      </ul>
    </>
  )
}

const asText = (p, key) =>
  [
    `${p.title} (${p.total} marks)`,
    ...p.questions.map(
      (q, i) =>
        `${i + 1}. ${q.question} [${q.marks}]${q.options ? `\n${q.options.map((o, k) => `   (${'abcd'[k]}) ${o}`).join('\n')}` : ''}`,
    ),
    ...(key ? ['', 'Answers', ...p.questions.map((q, i) => `${i + 1}. ${q.answer}`)] : []),
    '',
    'Made with Pariksha Path. Unofficial, not affiliated with CBSE or NCERT.',
  ].join('\n')

function PaperView({ paper, onExit }) {
  const { exam, subject } = useData(),
    state = useAppState()
  const [pick, setPick] = useDesk('pick', () => ({})),
    [shown, setShown] = useDesk('shown', () => []),
    [done, setDone] = useDesk('done', () => false),
    [key, setKey] = useState(false),
    [marks, setMarks] = useDesk('marks', () => ({})),
    [msg, setMsg] = useState(''),
    [link, setLink] = useState(''),
    [saved, setSaved] = useDesk('saved', () => false)
  const [end] = useDesk('end', () => (paper.minutes ? Date.now() + paper.minutes * 60_000 : 0)),
    [now, setNow] = useState(Date.now)
  useBack(true, onExit)
  const timed = !!paper.minutes
  useEffect(() => {
    if (!end || done) return
    const t = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= end) setDone(true)
    }, 1000)
    return () => clearInterval(t)
  }, [end, done])
  const see = (i) => done || shown.includes(i)
  const got = (q, i) =>
    q.options
      ? pick[i] === q.answer
        ? q.marks
        : 0
      : q.steps.reduce((a, s, k) => a + (marks[i]?.steps[k] ? s.marks : 0), 0)
  const answered = paper.questions.filter((q, i) => see(i) || pick[i] !== undefined).length
  const score = paper.questions.reduce((a, q, i) => a + got(q, i), 0)
  const setMark = (i, x) =>
    setMarks({ ...marks, [i]: { steps: marks[i]?.steps ?? [], reason: marks[i]?.reason ?? 'silly', ...x } })
  const owner = (q) => state.profile.subjects.find((id) => subject(id)?.chapters.some((c) => c.id === q.chapterId))
  const copy = async (t, ok) => {
    try {
      await navigator.clipboard.writeText(t)
      toast(ok)
    } catch {
      toast('Copying is blocked in this browser.')
    }
  }
  const share = () => {
    const u = `${location.origin}/practice#c=${paper.code}`
    setLink(u)
    void copy(u, 'Challenge link copied.')
  }
  const save = () => {
    const missed = paper.questions
      .map((q, i) => ({ q, i, lost: q.marks - got(q, i), id: owner(q) }))
      .filter((x) => x.lost > 0 && x.id)
    logMistakes(
      missed.map(({ q, i, lost, id }) => ({
        subjectId: id,
        chapterId: q.chapterId,
        reason: marks[i]?.reason ?? 'silly',
        marks: lost,
        note: q.question.slice(0, 90),
        ref: q.ref,
      })),
      (id) => exam(id)?.date ?? null,
    )
    const id = owner(paper.questions[0]),
      day = state.carriedOn
    if (id) {
      const mock = { id: uid(), group: 'Practice tests', date: day, subjectId: id, got: score, max: paper.total }
      update((s) => active({ ...s, mocks: [...s.mocks, mock] }, day))
    }
    setSaved(true)
    setMsg(
      id
        ? `Saved. ${missed.length ? 'Missed questions will come back on Today.' : ''}`
        : 'This paper is for a subject you do not have, so the score was not saved.',
    )
  }
  const left = Math.max(0, Math.ceil((end - now) / 1000))
  return (
    <article className="paper">
      <div className="row between no-print">
        <button onClick={onExit}>Leave</button>
        {timed && !done && (
          <b role="timer" className="clock">
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
          </b>
        )}
      </div>
      <h2 className="title">{paper.title}</h2>
      <p>
        {paper.questions.length} questions, {paper.total} marks{paper.minutes ? `, ${paper.minutes} minutes` : ''}. No
        calculators, as in CBSE exams.
      </p>
      {paper.note && <p className="notice">{paper.note}</p>}
      {__SHOW_UNREVIEWED__ && <p className="notice bad">Preview build. These questions may be unreviewed.</p>}
      <div className="row no-print">
        <button onClick={() => void copy(asText(paper, key), 'Paper copied.')}>Copy</button>
        <button onClick={() => print()}>Print</button>
        <button aria-pressed={key} onClick={() => setKey(!key)} disabled={timed && !done}>
          {key ? 'Hide answer key' : 'Show answer key'}
        </button>
        {paper.code && <button onClick={share}>Challenge a friend</button>}
      </div>
      {link && (
        <Field label="Challenge link">
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
        </Field>
      )}
      {msg && <p role="status">{msg}</p>}
      <div className="paper-trip no-print">
        <Trip value={answered / paper.questions.length} label={`${answered} of ${paper.questions.length} answered`} />
        <small aria-hidden="true">
          {answered} of {paper.questions.length}
        </small>
      </div>
      <ol className="questions">
        {paper.questions.map((q, i) => (
          <li key={i}>
            <div className="row between">
              <small>{DIFFICULTY_LABEL[q.difficulty]}</small>
              <small>
                {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
              </small>
            </div>
            <p className="q">
              {i + 1}. {q.question}
            </p>
            {q.options && (
              <div className="options" role="radiogroup" aria-label={`Options for question ${i + 1}`}>
                {q.options.map((o, k) => (
                  <label
                    key={o}
                    data-right={see(i) && o === q.answer}
                    data-wrong={see(i) && pick[i] === o && o !== q.answer}
                  >
                    <input
                      type="radio"
                      name={`q${i}`}
                      disabled={see(i)}
                      checked={pick[i] === o}
                      onChange={() => setPick({ ...pick, [i]: o })}
                    />
                    <span>
                      ({'abcd'[k]}) {o}
                      {see(i) && o === q.answer && ' (correct)'}
                      {see(i) && pick[i] === o && o !== q.answer && ' (your answer)'}
                    </span>
                  </label>
                ))}
              </div>
            )}
            {!see(i) && !timed && (
              <button className="no-print" onClick={() => setShown([...shown, i])}>
                Check my answer
              </button>
            )}
            {see(i) && (
              <div className="no-print">
                <Steps q={q} />
                <AIButtons
                  about={`question ${i + 1}`}
                  photo={!q.options}
                  action={q.options && pick[i] && pick[i] !== q.answer ? 'mistake' : 'explain'}
                  ask={() => fromQuestion(q, q.options ? pick[i] : '')}
                />
                {!q.options && (
                  <fieldset>
                    <legend>Give yourself marks for each step you wrote</legend>
                    {q.steps.map((s, k) => (
                      <label key={k} className="tick-row">
                        <input
                          type="checkbox"
                          checked={!!marks[i]?.steps[k]}
                          onChange={(e) => {
                            const st = q.steps.map((_, n) => !!marks[i]?.steps[n])
                            st[k] = e.target.checked
                            setMark(i, { steps: st })
                          }}
                        />
                        Step {k + 1} ({s.marks})
                      </label>
                    ))}
                  </fieldset>
                )}
                <p>
                  <b>
                    {got(q, i)} of {q.marks}
                  </b>
                </p>
                {got(q, i) < q.marks && (
                  <Field label="What went wrong?">
                    <select
                      value={marks[i]?.reason ?? 'silly'}
                      onChange={(e) => setMark(i, { reason: e.target.value })}
                    >
                      {REASONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      {key && (
        <section className="card key">
          <h2>Answer key</h2>
          <ol>
            {paper.questions.map((q, i) => (
              <li key={i}>{q.answer}</li>
            ))}
          </ol>
        </section>
      )}
      <div className="finish no-print">
        {done || shown.length === paper.questions.length ? (
          <>
            <p className="count">
              <b>
                <Odo>{score}</Odo>
              </b>
              <span>
                of {paper.total} marks<small>Check your steps honestly, then save.</small>
              </span>
            </p>
            <button
              className="main"
              disabled={saved}
              onClick={(e) => {
                petals(e.currentTarget)
                save()
              }}
            >
              {saved ? 'Saved' : 'Save score and mistakes'}
            </button>
          </>
        ) : (
          <button className="main" onClick={() => setDone(true)}>
            Finish and check
          </button>
        )}
      </div>
    </article>
  )
}
