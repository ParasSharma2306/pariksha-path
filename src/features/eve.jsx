import { useState } from 'react'
import { revisedToday } from '../app/actions'
import { useData } from '../app/data'
import { go, setNav, useNav } from '../app/nav'
import { REASONS } from '../engine/constants'
import { inDays, nice, timeRange } from '../engine/dates'
import { eve } from '../engine/eve'
import { useAppState } from '../storage/store'
import { Dialog, Empty } from '../ui/kit'
import { ReviewList } from './reviews'

/** Everything worth a last look before one exam. */
export default function Eve() {
  const nav = useNav(),
    state = useAppState(),
    { subject, exam, examDays, day, chapterName } = useData()
  const s = subject(nav.eve),
    e = s && exam(s.id),
    left = s && examDays(s.id)
  const [all, setAll] = useState(false)
  const close = () => setNav({ dialog: null })
  if (!s) return null
  const list = eve(s, state, day, e?.date),
    // Questions stay on the list while it is open only if they are due before the exam.
    weak = all ? list.weak : list.weak.slice(0, 5),
    reason = (id) => REASONS.find((r) => r.id === id)?.label
  const later = list.weak.length - weak.length
  return (
    <Dialog title={`Before ${s.name}`} onClose={close} wide>
      <div className="stack eve">
        {e && left >= 0 && (
          <p>
            <b>The exam is {inDays(left)}.</b> {nice(e.date)}, {timeRange(e.start, e.minutes)}.
          </p>
        )}
        <section aria-label="Weak chapters">
          <h3>Weak chapters</h3>
          {weak.length ? (
            <ul className="lines">
              {weak.map((c) => (
                <li key={c.id}>
                  <div>
                    <b>{c.name}</b>
                    <small>
                      {[
                        c.marks !== null && `${c.marks}-mark group`,
                        `${Math.round(c.mastery * 100)}% covered`,
                        c.missed > 0 && `${c.missed} ${c.missed === 1 ? 'mistake' : 'mistakes'}`,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </small>
                  </div>
                  <button disabled={c.today} onClick={() => revisedToday(c.id)}>
                    {c.today ? 'Revised today' : 'Mark revised'}
                    <span className="sr">: {c.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>
              {list.fresh.length
                ? 'You have not ticked any chapter of this subject yet.'
                : 'No weak chapters. Every chapter is solid.'}
            </Empty>
          )}
          {later > 0 && <button onClick={() => setAll(true)}>Show {later} more</button>}
          {list.fresh.length > 0 && (
            <details>
              <summary>
                {list.fresh.length} {list.fresh.length === 1 ? 'chapter' : 'chapters'} not started
              </summary>
              <p>Most marks first: {list.fresh.map((c) => c.name).join(', ')}.</p>
            </details>
          )}
        </section>
        <section aria-label="Your mistakes">
          <h3>Your mistakes</h3>
          {list.mistakes.length ? (
            <ul className="lines">
              {list.mistakes.slice(0, 8).map((m) => (
                <li key={m.id}>
                  <div>
                    <b>{m.note || chapterName(m.chapterId) || reason(m.reason)}</b>
                    <small>
                      {[
                        reason(m.reason),
                        m.note && chapterName(m.chapterId),
                        `${m.marks} ${m.marks === 1 ? 'mark' : 'marks'} lost`,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No mistakes logged in this subject.</Empty>
          )}
          {list.mistakes.length > 8 && (
            <button onClick={() => go('progress', 'mistakes')}>
              See all {list.mistakes.length} in the mistake log
            </button>
          )}
        </section>
        <section aria-label="Questions to try again">
          <h3>Questions to try again</h3>
          {list.due.length ? <ReviewList list={list.due} /> : <Empty>Nothing is due before the exam.</Empty>}
        </section>
        {s.cards.length > 0 && (
          <button onClick={() => go('syllabus', 'cards', { subject: s.id })}>
            Go through {s.cards.length} {s.cards.length === 1 ? 'card' : 'cards'}
          </button>
        )}
      </div>
    </Dialog>
  )
}
