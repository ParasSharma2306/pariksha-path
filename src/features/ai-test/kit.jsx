import { useEffect, useState } from 'react'
import { PROBLEMS } from '../../ai/call'
import { OFFER_OTHER } from '../../ai/call'
import { hasScheme } from '../../ai/own-paper'
import { provider } from '../../ai/providers'
import { openAI } from '../ai-buttons'
import { REPO } from '../question'
import { dollars } from '../../ai/estimate'

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const totalOf = (doc) => doc.questions.reduce((a, q) => a + q.marks, 0)
export const titleOf = (doc) => `${doc.subject}, Class ${doc.cls}${doc.own ? ', your paper' : ''}`

export const Label = ({ doc }) =>
  doc?.own ? (
    <p className="ai-label">
      <b>Marked by AI, not by a teacher.</b> An estimate that can be wrong.
      {doc.questions.length > 0 &&
        !hasScheme(doc) &&
        ' There is no marking scheme, so it is a rougher one: the AI decides what each mark is for.'}
    </p>
  ) : (
    <p className="ai-label">
      <b>AI generated, not reviewed.</b> Not a CBSE paper. Questions, answers and marks can be wrong.
    </p>
  )
/** Opens the key and provider screen that AI help already has, and comes back here after it. */
export const setUpKey = () => openAI({ view: 'setup', back: true })

/** A public report. It holds the question, which a model wrote, and nothing the student wrote. */
const reportUrl = (doc, q) =>
  `${REPO}/issues/new?${new URLSearchParams({
    title: doc.own ? 'Mistake in checking a paper' : 'Mistake in an AI question',
    labels: 'ai-question',
    body: doc.own
      ? `**Model:** ${doc.by}\n**For:** Class ${doc.cls}, ${doc.subject}, a paper checked from photos\n\n**What went wrong?**\n\n\nThis page is public. Do not write your name, your school or your API key.\n`
      : `**Model:** ${doc.by}\n**For:** Class ${doc.cls}, ${doc.subject}, ${doc.chapters.find((c) => c.id === q.chapter)?.name}\n\n**Question:** ${q.question}\n\n**Answer given:** ${q.options ? q.options[q.answer] : q.answer}\n\n**What is wrong?**\n\n\nThis page is public. Do not write your name, your school or your API key.\n`,
  })}`
export const Report = ({ doc, q }) => (
  <a className="report" href={reportUrl(doc, q)} target="_blank" rel="noreferrer">
    {doc.own ? 'Report bad marking' : 'Report this question'}
    <span className="sr"> (number {q.n})</span>
  </a>
)

const WHY = {
  ...PROBLEMS,
  none: 'No question passed the checks. Try other chapters or another difficulty.',
  cap: 'This took more requests than expected, so it was stopped to protect your money.',
  stopped: 'Stopped. What was done is saved.',
  sight: 'This provider reads only text, so it cannot read photos.',
}
/** Why a job stopped, with the ways to go on. */
export function Stopped({ problem, onAgain, again = 'Continue', children }) {
  return (
    <div className="notice bad" role="alert">
      <p>
        <b>{problem === 'stopped' ? 'Stopped.' : 'Not finished.'}</b>{' '}
        {problem === 'stopped' ? 'What was done is saved.' : WHY[problem]}
        {!['stopped', 'none', 'cap'].includes(problem) && ' What was done is saved.'}
      </p>
      <div className="row">
        {onAgain && (
          <button className="main" onClick={onAgain}>
            {again}
          </button>
        )}
        {(OFFER_OTHER.includes(problem) || ['key', 'workspace', 'sight'].includes(problem)) && (
          <button onClick={setUpKey}>{problem === 'key' ? 'Change the key' : 'Use another provider'}</button>
        )}
        {children}
      </div>
    </div>
  )
}
const WAITS = {
  pace: 'Going slowly, to stay inside your free limit.',
  limit: 'You reached a short limit.',
  busy: 'The company is busy.',
}
/** Counts down while the app waits for a limit to pass. */
export function Waiting({ wait }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!wait) return
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [wait])
  if (!wait) return null
  return (
    <p>
      {WAITS[wait.why]}{' '}
      <span aria-hidden="true">Next request in {Math.max(0, Math.ceil((wait.until - now) / 1000))} seconds.</span>
    </p>
  )
}
export const Used = ({ doc }) =>
  doc.used.requests > 0 && (
    <small>
      Used so far: {plural(doc.used.requests, 'request')}, {dollars(doc.used.dollars)}.
    </small>
  )
/** Requests and money, before anything is sent. */
export function Cost({ p, est, children }) {
  return (
    <div className="cost" role="status">
      <p>
        <b>
          About {plural(est.requests, 'request')}, {dollars(est.dollars)}
        </b>{' '}
        with {p.name}.
        {est.most && ` At most ${est.most.requests} requests, ${dollars(est.most.dollars)}, if many need replacing.`}
      </p>
      {children}
    </div>
  )
}
export const using = (ai) => ai.using && provider(ai.using)
