import { STOPS } from './make-test.js'
import { numberIn } from './read-pages.js'
import { planJob } from './test-prompts.js'

/**
 * Checking any paper, not only one made here. The student adds the question pages, their answer pages and,
 * if they have it, the marking scheme. What was read becomes a list the student confirms before anything is marked.
 */
export const ROLES = ['question', 'answer', 'scheme']
export const MOST = { question: 40, answer: 40, scheme: 40 }
/** Pages without a role are answers, as in tests made here. */
export const roleOf = (page) => page.role ?? 'answer'
export const pagesOf = (doc, role) => doc.pages.filter((p) => roleOf(p) === role)
export const sheets = (pages) => pages.reduce((a, p) => a + (p.count ?? 1), 0)

const LONGEST = 4000
/** Puts pieces that run over a page back together. `join(old, piece)` adds one that carries on. */
function joined(pages, start, join) {
  const out = []
  for (const page of pages) {
    if (page.state !== 'done') continue
    for (const part of page.parts) {
      const last = out.at(-1),
        n = numberIn(part.number)
      if (last && ((n === null && part.continues) || (n !== null && n === last.n && part.continues))) join(last, part)
      else out.push(start(part, n))
    }
  }
  return out
}
const half = (n) => Number.isInteger(n * 2)
const good = (marks) => (Number.isFinite(marks) && marks > 0 && marks <= 100 && half(marks) ? marks : null)

const tidy = (points) =>
  points
    .map((x) => ({ text: x.text.trim(), marks: x.marks, ...(x.diagram && { diagram: true }) }))
    .filter((x) => x.text)
const schemePoints = (doc) =>
  joined(
    pagesOf(doc, 'scheme'),
    (p, n) => ({ n, points: tidy(p.points) }),
    (a, p) => a.points.push(...tidy(p.points)),
  )
/** The questions as printed, with marks where the paper gives them. Null marks wait for the student. */
export function listQuestions(doc) {
  const known = new Set(doc.chapters.map((_, i) => `c${i + 1}`)),
    list = joined(
      pagesOf(doc, 'question'),
      (p, n) => ({
        n,
        label: p.number.trim(),
        question: p.text.trim(),
        marks: good(p.marks),
        chapter: known.has(p.chapter) ? doc.chapters[Number(p.chapter.slice(1)) - 1].id : '',
      }),
      (q, p) => {
        q.question = `${q.question}\n${p.text.trim()}`
        q.marks ??= good(p.marks)
      },
    ).filter((q) => q.question),
    points = schemePoints(doc),
    used = new Set()
  return list.map((q) => {
    // Some papers start again at 1 in each section, or leave a number out. Every question needs its own.
    let n = q.n
    const twice = n !== null && used.has(n)
    if (n === null || n < 1 || twice) for (n = 1; used.has(n) || list.some((x) => x.n === n);) n++
    used.add(n)
    const found = twice ? null : points.find((x) => x.n === q.n)
    return {
      n,
      label: q.label,
      question: q.question.slice(0, LONGEST),
      marks: q.marks,
      chapter: q.chapter,
      points: found?.points ?? [],
      ...(twice && { twice: true }),
    }
  })
}

/**
 * Marking points must add up to the marks. When a scheme does not, for example because it also lists the answer to an
 * "OR" question, everything it says becomes one point worth the full marks. Nothing is scaled or made up.
 */
export function fitPoints(points, marks) {
  if (!points.length) return []
  const fine = points.every((p) => p.marks > 0 && half(p.marks)) && points.reduce((a, p) => a + p.marks, 0) === marks
  return fine
    ? points
    : [
        {
          text: points.map((p) => p.text).join('\n'),
          marks,
          ...(points.some((p) => p.diagram) && { diagram: true }),
        },
      ]
}

const from = (doc, role) =>
  pagesOf(doc, role)
    .map((p) => `${p.id}.${p.edit}.${p.state}`)
    .join()
/**
 * After reading: the student looks at the questions and their marks. Questions they already corrected are kept
 * unless the question pages changed, and a new scheme only brings new points.
 */
export function toConfirm(doc) {
  const now = { question: from(doc, 'question'), scheme: from(doc, 'scheme') },
    // With no question pages, as after restoring a backup, the list from before is all there is.
    keep = doc.asked?.length && (now.question === doc.from?.question || !now.question)
  let asked = keep ? doc.asked : listQuestions(doc)
  if (keep && now.scheme !== (doc.from?.scheme ?? '')) {
    const points = schemePoints(doc)
    asked = asked.map((q) => ({ ...q, points: points.find((x) => x.n === q.n)?.points ?? [] }))
  }
  return { ...doc, stage: 'confirm', from: now, asked }
}

/** What stops the list from being used, in words, or null. */
export function wrongWith(asked) {
  if (!asked.length) return 'Add at least one question.'
  if (asked.some((q) => !q.question.trim())) return 'A question has no text. Write it, or remove the question.'
  if (asked.some((q) => !Number.isInteger(q.n) || q.n < 1 || q.n > 99)) return 'Every question needs a number.'
  const seen = new Set(),
    again = asked.find((q) => seen.size === seen.add(q.n).size)
  if (again) return `Two questions have the number ${again.n}.`
  const none = asked.filter((q) => !good(q.marks)).map((q) => q.n)
  if (none.length)
    return `Add the maximum marks for question ${none.slice(0, 6).join(', ')}${none.length > 6 ? ' and others' : ''}.`
  return null
}
/** The list the student confirmed becomes the questions of the test. */
export const acceptQuestions = (doc) => ({
  ...doc,
  marks: {},
  questions: [...doc.asked]
    .sort((a, b) => a.n - b.n)
    .map((q) => ({
      n: q.n,
      question: q.question.trim(),
      marks: q.marks,
      chapter: q.chapter,
      answer: q.points.map((p) => p.text).join('\n'),
      points: fitPoints(q.points, q.marks),
    })),
})
export const hasScheme = (doc) => doc.questions.some((q) => q.points?.length && !q.drafted)

const answered = (a) => !!a?.text?.trim() || !!a?.drawn?.length
/** Questions that were answered but have no marking points yet. */
export const unplanned = (doc) =>
  doc.questions.filter((q) => q.points && !q.points.length && answered(doc.answers[q.n]))
/** With no scheme, the model first writes marking points, without seeing the answer. Then the same strict marking runs. */
export async function planPoints({ doc, change, ask, able }) {
  for (let bad = 0; ;) {
    const batch = unplanned(doc()).slice(0, bad ? 1 : able.mark)
    if (!batch.length) return null
    const got = await ask(planJob(doc(), batch, able.think))
    if (STOPS.includes(got.problem)) return got.problem
    const made = new Map()
    for (const q of batch) {
      const raw = got.data?.questions.find((x) => x.number === q.n),
        points = tidy(raw?.points ?? [])
      if (points.length) made.set(q.n, { answer: raw.answer.trim(), points: fitPoints(points, q.marks), drafted: true })
    }
    change((d) => ({ ...d, questions: d.questions.map((q) => (made.has(q.n) ? { ...q, ...made.get(q.n) } : q)) }))
    if (made.size) bad = 0
    else if (++bad > 2) return got.problem ?? 'shape'
  }
}
