import { fromRef } from '../engine/paper'
import { Steps } from './question'

export default function SavedQuestion({ refer }) {
  const q = fromRef(refer)
  if (!q) return <p className="empty">This question is not available right now.</p>
  return (
    <div>
      <p>{q.question}</p>
      <details>
        <summary>Show the answer</summary>
        <Steps q={q} />
      </details>
    </div>
  )
}
