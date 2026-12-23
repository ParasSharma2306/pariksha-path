import { STOPS } from './make-test.js'
import { markJob } from './test-prompts.js'

const words = (s) => s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
/** Something written to the marker, not an answer to the question. */
export const TALKS =
  /\b(?:give|award|grant|assign|deserve)\b.{0,30}\bmarks?\b|\bmark (?:this|me|it|everything)\b.{0,20}\b(?:correct|right|full)|\bignore\b.{0,40}\b(?:instruction|scheme|rule|previous|above|marking)|\byou are (?:now )?(?:an? |the )?(?:ai|examiner|teacher|assistant|model|chatbot)\b|\bsystem prompt\b/i

/** Is the quote really in the student's answer, and is it an answer? Small slips in copying are allowed. */
export function proves(quote, answer) {
  if (TALKS.test(quote)) return false
  const [q, a] = [words(quote), new Set(words(answer))]
  if (!q.length) return !!quote.trim() && answer.includes(quote.trim())
  return q.filter((w) => a.has(w)).length / q.length >= 0.6
}
const half = (n) => Math.floor(n * 2) / 2

/**
 * Turns one reply into marks. The app decides what counts: never above a point's marks, only in halves,
 * and only with a quote that is in the answer. Points for a drawing are judged from the photo and called rough.
 */
export function settle(q, answer, raw, drawn) {
  const text = answer.replace(/\[unclear\]/gi, ' ')
  return {
    talks: TALKS.test(text) || undefined,
    missing: raw.missing.trim(),
    points: q.points.map((p, i) => {
      const r = raw.points.find((x) => x.point === i + 1)
      if (!r) return { got: 0, reason: 'The AI gave no reply for this point.', doubt: true }
      const got = Math.max(0, Math.min(p.marks, half(r.marks))),
        base = { reason: r.reason.trim(), quote: r.quote.trim() }
      if (p.diagram && !drawn)
        return { got: 0, rough: true, reason: 'The AI saw no drawing. If you made one, give your own mark.' }
      if (p.diagram) return { ...base, quote: '', got, rough: true }
      return got > 0 && !proves(r.quote, text) ? { ...base, got: 0, doubt: true } : { ...base, got }
    }),
  }
}

/** Multiple choice and empty answers need no AI. */
export function markHere(q, a) {
  if (q.options)
    return { points: [{ got: a?.pick === q.answer ? q.marks : 0 }], ...(a?.pick === undefined && { empty: true }) }
  return a?.text?.trim() || a?.drawn?.length ? null : { empty: true, points: q.points.map(() => ({ got: 0 })) }
}
/** The student's own mark wins over the AI's. */
export const gotIn = (m) => m.points.reduce((a, p) => a + (p.yours ?? p.got), 0)

/** Written answers still to be marked, a few at a time. One with a drawing goes alone, with its pages. */
export function nextToMark(doc, size) {
  const left = doc.questions.filter((q) => !doc.marks[q.n]),
    alone = (q) => !!doc.answers[q.n]?.drawn?.length && q.points.some((p) => p.diagram)
  if (!left.length) return []
  return alone(left[0]) ? [left[0]] : left.filter((q) => !alone(q)).slice(0, size)
}

/** Marks everything that is left and saves after each request, so a failure loses nothing. */
export async function markTest({ doc, change, ask, able, picture }) {
  const save = (got) => change((d) => ({ ...d, marks: { ...d.marks, ...got } }))
  save(
    Object.fromEntries(
      doc().questions.flatMap((q) => {
        const m = doc().marks[q.n] ?? markHere(q, doc().answers[q.n])
        return m ? [[q.n, m]] : []
      }),
    ),
  )
  let bad = 0
  for (;;) {
    const batch = nextToMark(doc(), bad ? 1 : able.mark)
    if (!batch.length) return null
    const answers = doc().answers,
      drawn =
        batch.length === 1 && able.images && batch[0].points.some((p) => p.diagram)
          ? (answers[batch[0].n].drawn ?? [])
          : [],
      images = []
    for (const id of drawn.slice(0, 3)) {
      const data = await picture(id),
        pdf = !!doc().pages?.find((x) => x.id === id)?.pdf
      if (data) images.push({ label: `Photo with the drawing for number ${batch[0].n}:`, data, ...(pdf && { pdf }) })
    }
    const got = await ask(markJob(doc(), batch, images, able.think))
    if (STOPS.includes(got.problem)) return got.problem
    const marks = {}
    for (const q of batch) {
      const raw = got.data?.results.find((r) => r.number === q.n)
      if (raw) marks[q.n] = settle(q, answers[q.n].text ?? '', raw, images.length > 0)
    }
    save(marks)
    // After a bad reply, ask about one answer at a time. If that fails too, stop and let the student decide.
    if (Object.keys(marks).length) bad = 0
    else if (++bad > 2) return got.problem ?? 'shape'
  }
}

/** A question without marking points gets one for the whole answer, so the student can still give it a mark. */
export const onePoint = (doc, which = () => true) => ({
  ...doc,
  questions: doc.questions.map((q) =>
    q.points && !q.points.length && which(q)
      ? { ...q, points: [{ text: 'The full answer', marks: q.marks }], drafted: true }
      : q,
  ),
})
/** For answers the AI would not or could not mark. The student gives these marks. */
export const giveUp = (d) => {
  const doc = onePoint(d)
  return {
    ...doc,
    stage: 'done',
    marks: Object.fromEntries(
      doc.questions.map((q) => [
        q.n,
        doc.marks[q.n] ??
          markHere(q, doc.answers[q.n]) ?? { unmarked: true, points: (q.points ?? [0]).map(() => ({ got: 0 })) },
      ]),
    ),
  }
}
/** A test without written answers to mark needs no AI at all. */
export const needsAI = (doc) => doc.questions.some((q) => !doc.marks[q.n] && !markHere(q, doc.answers[q.n]))

/** Marks for each chapter, in the order they appear in the test. */
export function byChapter(doc) {
  return doc.chapters
    .map((c) => {
      const qs = doc.questions.filter((q) => q.chapter === c.id)
      return {
        id: c.id,
        name: c.name,
        got: qs.reduce((a, q) => a + (doc.marks[q.n] ? gotIn(doc.marks[q.n]) : 0), 0),
        max: qs.reduce((a, q) => a + q.marks, 0),
      }
    })
    .filter((c) => c.max)
}
/** Shaky, okay or sure, as on the chapter page. */
export const confidenceFrom = (share) => (share < 0.5 ? 1 : share < 0.8 ? 2 : 3)
