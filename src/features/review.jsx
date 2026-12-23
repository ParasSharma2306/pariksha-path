import { useEffect, useRef, useState } from 'react'
import { loadPack, PACKS } from '../app/data'
import { go } from '../app/nav'
import { DIFFICULTY_LABEL } from '../engine/constants'
import { newSeed } from '../engine/rng'
import { today } from '../engine/dates'
import { ALL } from '../generators'
import { Empty, Field, Seg } from '../ui/kit'
import { toast } from '../ui/toast'
import { REPO } from './question'
import './review.css'

/**
 * Where a teacher checks question sets and cards. It is only in the preview build.
 * It keeps its own notes, apart from any study data, and ends in a file that goes in `reviews/`.
 */
const KEY = 'pariksha-review',
  EACH = 3,
  NAME = /^[\w-]{2,40}$/
const blank = { name: '', sets: {}, cards: {} }
const load = () => {
  try {
    return { ...blank, ...JSON.parse(localStorage.getItem(KEY)) }
  } catch {
    return blank
  }
}
const packOf = (chapterId) => PACKS.find((p) => chapterId.startsWith(`${p.id}.`))
const newest = [...new Map([...ALL].sort((a, b) => a.version - b.version).map((g) => [g.id, g])).values()]
const keyOf = (g) => `${g.id}@${g.version}`
const start = (g) => ({
  seen: g.levels.flatMap((level) => Array.from({ length: EACH }, () => ({ level, seed: newSeed() }))),
})
const same = (c, saved) => saved && saved.front === c.front && saved.back === c.back

/** The file to commit. Only finished work is in it. */
export function fileFrom(work, date) {
  const approved = [],
    reports = []
  for (const g of newest) {
    const w = work.sets[keyOf(g)]
    if (!w) continue
    const set = { id: g.id, version: g.version },
      wrong = w.seen.filter((x) => x.note)
    for (const x of wrong) {
      const q = g.make(x.seed, x.level)
      reports.push({ ...set, level: x.level, seed: x.seed, question: q.question, answer: q.answer, note: x.note })
    }
    if (w.approved && !wrong.length) approved.push(set)
  }
  for (const [id, { front, back, note }] of Object.entries(work.cards))
    if (note) reports.push({ id, front, back, note })
    else approved.push({ id, front, back })
  return { format: 'pariksha-review', version: 1, reviewer: work.name, date, approved, reports }
}
function save(file) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1) + '\n'], { type: 'application/json' }))
  a.download = `${file.reviewer}-${file.date}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export default function Review() {
  const [work, setWork] = useState(load),
    [open, setOpen] = useState(null),
    [cls, setCls] = useState(10)
  const change = (f) =>
    setWork((w) => {
      const next = f(w)
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {
        toast('This device is not saving your work. Download your file before you close this page.')
      }
      return next
    })
  const close = () => {
    setOpen(null)
    scrollTo(0, 0)
  }
  if (open?.set) return <CheckSet g={open.set} work={work} change={change} onClose={close} />
  if (open?.cards) return <CheckCards pack={open.cards} work={work} change={change} onClose={close} />
  return <List work={work} change={change} cls={cls} setCls={setCls} onOpen={setOpen} />
}

function List({ work, change, cls, setCls, onOpen }) {
  const [packs, setPacks] = useState(null)
  useEffect(() => {
    let on = true
    setPacks(null)
    void Promise.all(PACKS.filter((p) => p.class === cls).map((p) => loadPack(p.id))).then(
      (list) => on && setPacks(list.filter(Boolean)),
    )
    return () => void (on = false)
  }, [cls])
  const sets = newest.filter((g) => g.chapters.some((c) => packOf(c)?.class === cls)),
    withCards = packs?.filter((p) => p.cards.length) ?? []
  const file = fileFrom(work, today()),
    named = NAME.test(work.name)
  const state = (g) => {
    const w = work.sets[keyOf(g)]
    if (!w) return 'Not started'
    const wrong = w.seen.filter((x) => x.note).length,
      done = w.seen.filter((x) => x.ok || x.note).length
    if (wrong) return `${wrong} reported`
    return w.approved ? 'Approved' : `${done} of ${w.seen.length} checked`
  }
  return (
    <>
      <header className="stack">
        <h1>Check questions for students</h1>
        <p>
          Students cannot see these questions and cards until someone who knows the subject has checked them. Work each
          one out yourself first. Your work is kept on this device, and you download a file at the end.
        </p>
      </header>
      <Field label="Your public username" hint="It is shown in the project as the person who checked. No spaces.">
        <input
          value={work.name}
          maxLength={40}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck="false"
          onChange={(e) => change((w) => ({ ...w, name: e.target.value.trim() }))}
        />
      </Field>
      <Seg label="Class" value={cls} onChange={setCls} options={[9, 10, 11, 12].map((c) => [c, `Class ${c}`])} />
      <section aria-label="Question sets">
        <h2>Question sets</h2>
        <p>The numbers change every time, so you check {EACH} samples at each level. A set needs one person.</p>
        {sets.length ? (
          <ul className="work">
            {sets.map((g) => (
              <li key={g.id}>
                <div>
                  <b>{g.title}</b>
                  <small>
                    {packOf(g.chapters.find((c) => packOf(c)?.class === cls)).name}. {state(g)}
                  </small>
                </div>
                <button
                  onClick={() => {
                    if (!work.sets[keyOf(g)]) change((w) => ({ ...w, sets: { ...w.sets, [keyOf(g)]: start(g) } }))
                    onOpen({ set: g })
                    scrollTo(0, 0)
                  }}
                >
                  Check<span className="sr"> {g.title}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No question sets for this class yet.</Empty>
        )}
      </section>
      <section aria-label="Cards">
        <h2>Cards</h2>
        <p>Each card needs two people.</p>
        {!packs ? (
          <p role="status">Loading the cards</p>
        ) : withCards.length ? (
          <ul className="work">
            {withCards.map((p) => (
              <li key={p.id}>
                <div>
                  <b>{p.name}</b>
                  <small>
                    {p.cards.filter((c) => same(c, work.cards[c.id])).length} of {p.cards.length} checked
                  </small>
                </div>
                <button
                  onClick={() => {
                    onOpen({ cards: p })
                    scrollTo(0, 0)
                  }}
                >
                  Check<span className="sr"> {p.name} cards</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No cards for this class yet.</Empty>
        )}
      </section>
      <section className="card">
        <h2>Your file</h2>
        <p>
          {file.approved.length} approved, {file.reports.length} reported, in all classes.
        </p>
        <button
          className="main"
          disabled={!named || !(file.approved.length + file.reports.length)}
          onClick={() => save(file)}
        >
          Download my review file
        </button>
        {!named && (
          <p>{work.name ? 'Use only letters, numbers, _ and - in your username.' : 'Add your username first.'}</p>
        )}
        <p>
          Send the file to the person who asked you, or add it to the reviews folder{' '}
          <a href={`${REPO}/tree/main/reviews`} target="_blank" rel="noreferrer">
            on GitHub
          </a>
          .
        </p>
      </section>
      <button onClick={() => go('practice')}>Go to the app</button>
    </>
  )
}

/** Right or wrong, and what is wrong. `key` it by the item, so the box empties for the next one. */
function Verdict({ note, onRight, onWrong }) {
  const [text, setText] = useState(note ?? ''),
    [wrong, setWrong] = useState(!!note)
  return (
    <div className="stack">
      <div className="row">
        <button className={wrong ? '' : 'main'} onClick={onRight}>
          It is right
        </button>
        <button aria-expanded={wrong} onClick={() => setWrong(!wrong)}>
          Something is wrong
        </button>
      </div>
      {wrong && (
        <>
          <Field label="What is wrong?">
            <textarea rows={3} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <button className="main" disabled={!text.trim()} onClick={() => onWrong(text.trim())}>
            Report and go on
          </button>
        </>
      )}
    </div>
  )
}
/** Puts the reader at the top of each new item. */
function useTop(at) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
    scrollTo(0, 0)
  }, [at])
  return ref
}

function CheckSet({ g, work, change, onClose }) {
  const w = work.sets[keyOf(g)] ?? { seen: [] },
    first = w.seen.findIndex((x) => !x.ok && !x.note)
  const [at, setAt] = useState(first < 0 ? w.seen.length : first),
    [shown, setShown] = useState(false),
    [fits, setFits] = useState(false)
  const top = useTop(at)
  const move = (i) => {
    setAt(i)
    setShown(false)
  }
  const put = (x) => {
    change((v) => {
      const s = v.sets[keyOf(g)]
      return {
        ...v,
        sets: {
          ...v.sets,
          [keyOf(g)]: {
            ...s,
            approved: false,
            seen: s.seen.map((y, i) => (i === at ? { level: y.level, seed: y.seed, ...x } : y)),
          },
        },
      }
    })
    move(at + 1)
  }
  if (!w.seen.length) return null
  const wrong = w.seen.filter((x) => x.note).length,
    left = w.seen.filter((x) => !x.ok && !x.note).length
  if (at >= w.seen.length)
    return (
      <>
        <h1 ref={top} tabIndex={-1}>
          {g.title}
        </h1>
        {left ? (
          <p>
            {left} {left === 1 ? 'sample is' : 'samples are'} not checked yet.
          </p>
        ) : wrong ? (
          <p>
            You reported {wrong} of {w.seen.length}. The set stays hidden until this is fixed. Thank you.
          </p>
        ) : w.approved ? (
          <p>
            <b>Approved.</b> It is in your file.
          </p>
        ) : (
          <>
            <p>All {w.seen.length} samples are right. Is the set fit for students?</p>
            <Syllabus chapters={g.chapters} />
            <label className="fits">
              <input type="checkbox" checked={fits} onChange={(e) => setFits(e.target.checked)} />
              <span>I worked these out myself, and they fit the syllabus and the marks.</span>
            </label>
            <button
              className="main"
              disabled={!fits}
              onClick={() =>
                change((v) => ({ ...v, sets: { ...v.sets, [keyOf(g)]: { ...v.sets[keyOf(g)], approved: true } } }))
              }
            >
              Approve this set
            </button>
          </>
        )}
        <div className="row">
          <button onClick={onClose}>Back to the list</button>
          <button onClick={() => move(left ? first : 0)}>{left ? 'Check the rest' : 'Look again'}</button>
        </div>
      </>
    )
  const s = w.seen[at],
    q = g.make(s.seed, s.level)
  return (
    <>
      <button className="back" onClick={onClose}>
        Back to the list
      </button>
      <h1 ref={top} tabIndex={-1}>
        {g.title}
      </h1>
      <p>
        Sample {at + 1} of {w.seen.length}. {DIFFICULTY_LABEL[s.level]}, {q.marks} {q.marks === 1 ? 'mark' : 'marks'}.
      </p>
      <p className="asked">{q.question}</p>
      {!shown ? (
        <button className="main" onClick={() => setShown(true)}>
          Show the answer
        </button>
      ) : (
        <>
          <div className="answer">
            <p>
              <b>Answer: {q.answer}</b>
            </p>
            <ol>
              {q.steps.map((x, i) => (
                <li key={i}>
                  {x.text}{' '}
                  <small>
                    ({x.marks} {x.marks === 1 ? 'mark' : 'marks'})
                  </small>
                </li>
              ))}
            </ol>
            {q.distractors && <p>Wrong options shown with it: {q.distractors.join('; ')}</p>}
          </div>
          <Verdict key={at} note={s.note} onRight={() => put({ ok: true })} onWrong={(note) => put({ note })} />
        </>
      )}
      {at > 0 && <button onClick={() => move(at - 1)}>Previous sample</button>}
    </>
  )
}

function CheckCards({ pack, work, change, onClose }) {
  const cards = pack.cards,
    first = cards.findIndex((c) => !same(c, work.cards[c.id]))
  const [at, setAt] = useState(first < 0 ? cards.length : first)
  const top = useTop(at)
  const names = Object.fromEntries(pack.units.flatMap((u) => u.chapters.map((c) => [c.id, c.name])))
  const put = (x) => {
    const c = cards[at]
    change((v) => ({ ...v, cards: { ...v.cards, [c.id]: { front: c.front, back: c.back, ...x } } }))
    setAt(at + 1)
  }
  if (at >= cards.length)
    return (
      <>
        <h1 ref={top} tabIndex={-1}>
          {pack.name} cards
        </h1>
        <p>All {cards.length} cards are checked. They are in your file.</p>
        <div className="row">
          <button onClick={onClose}>Back to the list</button>
          <button onClick={() => setAt(0)}>Look again</button>
        </div>
      </>
    )
  const c = cards[at],
    saved = same(c, work.cards[c.id]) ? work.cards[c.id] : null
  return (
    <>
      <button className="back" onClick={onClose}>
        Back to the list
      </button>
      <h1 ref={top} tabIndex={-1}>
        {pack.name} cards
      </h1>
      <p>
        Card {at + 1} of {cards.length}. {names[c.chapterId]}.
      </p>
      <dl className="asked">
        <dt>Front</dt>
        <dd>{c.front}</dd>
        <dt>Back</dt>
        <dd>{c.back}</dd>
      </dl>
      <Verdict key={c.id} note={saved?.note} onRight={() => put({})} onWrong={(note) => put({ note })} />
      {at > 0 && <button onClick={() => setAt(at - 1)}>Previous card</button>}
    </>
  )
}

/** The official syllabus of each subject the set is used in. */
function Syllabus({ chapters }) {
  const [list, setList] = useState([])
  useEffect(() => {
    let on = true
    const ids = [...new Set(chapters.map((c) => packOf(c)?.id).filter(Boolean))]
    void Promise.all(ids.map(loadPack)).then((l) => on && setList(l.filter((p) => p?.theory.source.url)))
    return () => void (on = false)
  }, [chapters])
  return list.map((p) => (
    <p key={p.id}>
      <a href={p.theory.source.url} target="_blank" rel="noreferrer">
        Official syllabus: Class {p.class} {p.name}
      </a>
    </p>
  ))
}
