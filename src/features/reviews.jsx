import { lazy, Suspense, useState } from 'react'
import { active } from '../app/actions'
import { useData } from '../app/data'
import { daysBetween, inDays } from '../engine/dates'
import { answerReview } from '../engine/revision'
import { update } from '../storage/store'

const SavedQuestion = lazy(() => import('./saved-question'))

/** Missed questions to try again. Each answer sets when the question comes back. */
export function ReviewList({ list }) {
  const { day, exam, chapterName } = useData(),
    [open, setOpen] = useState('')
  const answer = (r, right) => {
    const next = answerReview(r, right, day, exam(r.subjectId)?.date ?? null)
    update((s) => active({ ...s, reviews: s.reviews.flatMap((x) => (x.id !== r.id ? [x] : next ? [next] : [])) }, day))
  }
  return (
    <ul className="plain">
      {list.map((r) => (
        <li key={r.id} className="review">
          <b>{r.ref ? (chapterName(r.chapterId) ?? r.label) : r.label}</b>
          <small>
            {chapterName(r.chapterId)} · missed {inDays(daysBetween(day, r.missedOn))}
          </small>
          {r.ref &&
            (open === r.id ? (
              <Suspense fallback={null}>
                <SavedQuestion refer={r.ref} />
              </Suspense>
            ) : (
              <button onClick={() => setOpen(r.id)}>Show the question</button>
            ))}
          <div className="row">
            <button onClick={() => answer(r, true)}>Got it right</button>
            <button onClick={() => answer(r, false)}>Missed it again</button>
          </div>
        </li>
      ))}
    </ul>
  )
}
