import { useEffect, useRef, useState } from 'react'
import { active } from '../app/actions'
import { useData } from '../app/data'
import { setNav, useNav } from '../app/nav'
import { answerCard, dueCards, ownCards, SITTING } from '../engine/cards'
import { daysBetween, inDays } from '../engine/dates'
import { store, update } from '../storage/store'
import { Dialog, Trip } from '../ui/kit'
import { petals } from '../ui/petals'
import './sheets.css'

/** Goes through cards one at a time. A missed card comes back at the end, until it is known. */
export default function Study() {
  const { study } = useNav(),
    { subjects, exam, chapterName, day } = useData()
  // Without a subject: the student's own cards from all of them.
  const all = subjects
      .filter((s) => !study?.subjectId || s.id === study.subjectId)
      .flatMap((s) => s.cards.map((c) => ({ ...c, s })))
      .filter((c) => !study?.chapterId || c.chapterId === study.chapterId),
    pool = study?.subjectId ? all : ownCards(all, store.state),
    due = dueCards(pool, store.state.learn, day)
  const deal = (list) => list.slice(0, SITTING),
    [queue, setQueue] = useState(() => deal(due)),
    [size, setSize] = useState(queue.length),
    [missed, setMissed] = useState(() => new Set()),
    // Going through cards before they are due changes a date only if one was forgotten.
    [early, setEarly] = useState(false),
    [open, setOpen] = useState(false),
    end = useRef(null)
  const card = queue[0],
    known = size - queue.length
  const begin = (list, ahead) => {
    setQueue(deal(list))
    setSize(deal(list).length)
    setMissed(new Set())
    setEarly(ahead)
    setOpen(false)
  }
  const answer = (knew) => {
    const { id, s } = card,
      date = exam(s.id)?.date ?? null
    if (!knew || !early || missed.has(id))
      update((x) => ({ ...x, learn: { ...x.learn, [id]: answerCard(x.learn[id], knew, day, date) } }))
    if (!knew) setMissed(new Set(missed).add(id))
    const next = knew ? queue.slice(1) : [...queue.slice(1), card]
    if (!next.length) update((x) => active(x, day))
    setQueue(next)
    setOpen(false)
  }
  const finished = size > 0 && !queue.length
  useEffect(() => {
    if (finished) petals(end.current, 50)
  }, [finished])
  const keys = (e) => {
    if (!card || !open || !['1', '2'].includes(e.key)) return
    e.preventDefault()
    answer(e.key === '2')
  }
  const later = pool
    .map((c) => store.state.learn[c.id]?.due)
    .filter((d) => d > day)
    .sort()[0]
  const left = dueCards(pool, store.state.learn, day)
  return (
    <Dialog title="Study cards" onClose={() => setNav({ dialog: null })} wide>
      <div className="stack study" onKeyDown={keys}>
        {card ? (
          <>
            <Trip value={known / size} label={`${known} of ${size} cards known`} />
            <p className="study-at">
              <span>
                {card.s.name}, {chapterName(card.chapterId)}
              </span>
              <span>{queue.length} left</span>
            </p>
            <div aria-live="polite">
              <article className="flash" key={`${card.id}${queue.length}`}>
                <p>{card.front}</p>
                {open && <p className="flash-back">{card.back}</p>}
              </article>
            </div>
            {open ? (
              <div className="grid2" key="answer">
                <button onClick={() => answer(false)}>
                  Not yet <kbd>1</kbd>
                </button>
                <button className="main" autoFocus onClick={() => answer(true)}>
                  I knew it <kbd>2</kbd>
                </button>
              </div>
            ) : (
              <button className="main" key="show" data-autofocus autoFocus onClick={() => setOpen(true)}>
                Show the answer
              </button>
            )}
          </>
        ) : (
          <div className="stack study-end" ref={end}>
            <h3>{finished ? 'All done' : pool.length ? 'Nothing is due' : 'No cards yet'}</h3>
            <p>
              {finished &&
                `${size} ${size === 1 ? 'card' : 'cards'}. ${missed.size ? `${missed.size} took more than one try and ${missed.size === 1 ? 'returns' : 'return'} tomorrow.` : 'You knew every one.'} `}
              {!left.length && later && `The next card returns ${inDays(daysBetween(day, later))}.`}
              {!pool.length && 'Add your own in Syllabus, under Cards.'}
            </p>
            <div className="row">
              {left.length > 0 && (
                <button className="main" onClick={() => begin(left, false)}>
                  {Math.min(left.length, SITTING)} more
                </button>
              )}
              {!left.length && pool.length > 0 && (
                <button
                  onClick={() =>
                    begin(
                      [...pool].sort(() => Math.random() - 0.5),
                      true,
                    )
                  }
                >
                  Go through them anyway
                </button>
              )}
              <button onClick={() => setNav({ dialog: null })}>Close</button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  )
}
