export const REPO = 'https://github.com/ParasSharma2306/pariksha-path'
/** Opens a prefilled issue. It names the question only, never anything about the student. */
export const reportUrl = (q) =>
  `${REPO}/issues/new?${new URLSearchParams({ title: `Mistake in question ${q.key}`, labels: 'question-mistake', body: `**Question id:** ${q.key}\n\n**Question:** ${q.question}\n\n**Answer shown:** ${q.answer}\n\n**What is wrong?**\n` })}`
export const Steps = ({ q }) => (
  <div className="answer">
    <p>
      <b>Answer: {q.answer}</b>
    </p>
    <ol>
      {q.steps.map((s, i) => (
        <li key={i}>
          {s.text}{' '}
          <small>
            ({s.marks} {s.marks === 1 ? 'mark' : 'marks'})
          </small>
        </li>
      ))}
    </ol>
    <a href={reportUrl(q)} target="_blank" rel="noreferrer">
      Report a mistake
    </a>
  </div>
)
