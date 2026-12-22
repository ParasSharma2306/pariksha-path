import { fromRef } from '../engine/paper'
import { fromQuestion } from '../ai/prompts'
import { AIButtons } from './ai-buttons'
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
        <AIButtons about="this question" action="explain" ask={() => fromQuestion(q)} />
      </details>
    </div>
  )
}
