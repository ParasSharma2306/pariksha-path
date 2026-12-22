import { newSeed, rng } from '../engine/rng.js'
import { codeOf, compareJob, makeJob, solveJob } from './test-prompts.js'

/** Each place in a test gets a first question and at most two replacements. */
export const TRIES = 3
/** Our own choice, not a CBSE pattern. */
const WRITTEN_MARKS = [2, 3, 5]
const LEVELS = ['easy', 'moderate', 'difficult']

/** The empty places of a new test. Chapters get equal turns, because we never claim to know a weightage. */
export function places({ chapters, kind, level, count }, seed = newSeed()) {
  const order = rng(seed).shuffle(chapters.map((c) => c.id)),
    mcqs = kind === 'mcq' ? count : kind === 'written' ? 0 : Math.ceil(count / 2),
    marks = Array.from({ length: count - mcqs }, (_, i) => WRITTEN_MARKS[i % 3]).sort((a, b) => a - b)
  return Array.from({ length: count }, (_, i) => ({
    n: i + 1,
    chapter: order[i % order.length],
    type: i < mcqs ? 'mcq' : 'written',
    marks: i < mcqs ? 1 : marks[i - mcqs],
    level: level === 'mixed' ? LEVELS[i % 3] : level,
    tries: 0,
  }))
}
export const isFilled = (doc, s) => doc.questions.some((q) => q.n === s.n)
export const openPlaces = (doc) => doc.slots.filter((s) => s.tries < TRIES && !isFilled(doc, s))
/** First tries come before replacements, and one request holds one type of question. */
export function nextBatch(doc, size) {
  const [first, ...rest] = openPlaces(doc).sort((a, b) => a.tries - b.tries || a.n - b.n)
  if (!first) return []
  return [first, ...rest.filter((s) => s.type === first.type && s.tries === first.tries)].slice(0, size[first.type])
}

/* ---------- what a question must pass before it is solved ---------- */

export const squash = (s) =>
  s
    .toLowerCase()
    .replace(/[\s.,;:!?'"()]+/g, ' ')
    .trim()
const FIGURE =
  /\b(?:given|adjoining|adjacent|following|above|below|accompanying) (?:figure|diagram|graph|picture|image|map|photograph)\b|\b(?:in|from|see|at|on) (?:the|this) (?:figure|diagram|picture|image|photograph)\b|\b(?:figure|diagram|graph|picture|image|map) (?:shown|given|below|above)\b|\bfig\.|चित्र में|दिए गए (?:चित्र|मानचित्र|आरेख)/i
const CLAIM = /\b(?:cbse|ncert)\b|board exam|board paper|previous year|sample paper|weightage/i
const POINTS_AWAY =
  /\b(?:all|none|both|any) (?:of )?(?:the )?(?:above|these|following)\b|\b(?:both|only|neither) \(?[a-d]\)?\b/i
const HALF = (n) => Number.isInteger(n * 2)

/** Turns one reply into a question for its place, or null if it breaks a rule. Nothing here trusts the model. */
export function accept(doc, slot, raw, seed = newSeed()) {
  const question = raw.question.trim()
  if (raw.chapter.trim() !== codeOf(doc, slot.chapter)) return null
  if (question.length < 10 || question.length > 1500 || CLAIM.test(question)) return null
  // Drawing something is fine. Reading a figure that is not there is not.
  if (FIGURE.test(question) && !/\bdraw\b/i.test(question)) return null
  if (doc.questions.some((q) => squash(q.question) === squash(question))) return null
  const base = { n: slot.n, chapter: slot.chapter, marks: slot.marks, level: slot.level, question }
  if (slot.type === 'mcq') {
    const right = raw.correct.trim(),
      options = [right, raw.wrong1.trim(), raw.wrong2.trim(), raw.wrong3.trim()]
    if (options.some((o) => !o || o.length > 300 || POINTS_AWAY.test(o))) return null
    // Compared exactly, because "x" and "-x" or "3.5" and "35" are different answers.
    if (new Set(options.map((o) => o.replace(/\s+/g, ' ').toLowerCase())).size < 4) return null
    const mixed = rng(seed).shuffle(options)
    return { ...base, options: mixed, answer: mixed.indexOf(right), working: raw.working.trim() }
  }
  const points = raw.points
    .map((p) => ({ text: p.text.trim(), marks: p.marks, ...(p.diagram && { diagram: true }) }))
    .filter((p) => p.text && p.marks > 0)
  if (!raw.answer.trim() || !points.length || points.some((p) => !HALF(p.marks))) return null
  if (points.reduce((a, p) => a + p.marks, 0) !== slot.marks) return null
  if (!doc.diagrams && points.some((p) => p.diagram)) return null
  return { ...base, answer: raw.answer.trim(), final: raw.final.trim(), points }
}

/** Reads "x = -3/4 cm" as a number and a unit. Null if it is anything more than that. */
export function amount(s) {
  const m =
    /^(?:[a-zθ]{1,2}\s*=\s*)?([-−+]?\d[\d,]*(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?\s*([a-z°%₹/^\d²³-]{0,12})\.?$/i.exec(
      s.trim(),
    )
  if (!m || Number(m[2]) === 0) return null
  return { n: Number(m[1].replace(/,/g, '').replace('−', '-')) / Number(m[2] ?? 1), unit: m[3].toLowerCase() }
}
/** True or false when two final results settle it, or null when someone has to read both answers. */
export function sameResult(a, b) {
  const [x, y] = [amount(a), amount(b)]
  if (!x || !y || x.unit !== y.unit) return null
  return Math.abs(x.n - y.n) <= 1e-9 * Math.max(1, Math.abs(x.n))
}

/** What the student gets: the questions that passed, numbered again without gaps. */
export const finished = (doc) => ({
  ...doc,
  stage: 'ready',
  draft: null,
  questions: doc.questions.map((q, i) => ({ ...q, n: i + 1 })),
})

/* ---------- the whole run ---------- */

/** These stop the run. What is ready stays saved, and it can go on from there. */
export const STOPS = 'key workspace credit spend limit offline blocked model busy other stopped cap'.split(' ')

/**
 * Fills a test. `doc()` reads it and `change(fn)` saves it, so every finished batch is on the device at once.
 * Resolves to a problem, or null when there is nothing left to do.
 */
export async function fillTest({ doc, change, ask, able }) {
  const drop = () => change((d) => ({ ...d, draft: null }))
  for (;;) {
    if (!doc().draft) {
      const batch = nextBatch(doc(), able)
      if (!batch.length) break
      const got = await ask(makeJob(doc(), batch))
      if (STOPS.includes(got.problem)) return got.problem
      // A reply that does not fit counts as a try, so a model that keeps failing cannot spend forever.
      const made = []
      for (const s of batch) {
        const raw = got.data?.questions.find((q) => q.number === s.n),
          q = raw && accept({ ...doc(), questions: [...doc().questions, ...made] }, s, raw)
        if (q) made.push(q)
      }
      const tried = new Set(batch.map((s) => s.n))
      change((d) => ({
        ...d,
        slots: d.slots.map((s) => (tried.has(s.n) ? { ...s, tries: s.tries + 1 } : s)),
        // Kept, so closing the page now does not waste what was paid for.
        draft: made.length ? { questions: made, bad: 0 } : null,
      }))
      continue
    }
    const { questions, bad } = doc().draft,
      checked = await check(doc(), questions, ask, able.think)
    if (STOPS.includes(checked.problem)) return checked.problem
    if (checked.problem) {
      // The check itself failed. Try it once more, then let the questions go. An unchecked question is never used.
      if (bad) drop()
      else change((d) => ({ ...d, draft: { questions, bad: 1 } }))
      continue
    }
    change((d) => ({
      ...d,
      draft: null,
      dropped: (d.dropped ?? 0) + questions.length - checked.good.length,
      questions: [...d.questions, ...checked.good].sort((a, b) => a.n - b.n),
    }))
  }
  return doc().questions.length ? null : 'none'
}

/** Solves the questions without their key and keeps the ones where both answers agree. */
async function check(doc, questions, ask, think) {
  const got = await ask(solveJob(doc, questions, think))
  if (got.problem) return got
  const found = questions.map((q) => ({ q, blind: got.data.answers.find((a) => a.number === q.n) }))
  const fine = found.filter((x) => x.blind?.problem === 'none')
  if (questions[0].options)
    return { good: fine.filter((x) => 'ABCD'.indexOf(x.blind.pick) === x.q.answer).map((x) => x.q) }
  const told = fine.map((x) => ({ ...x, same: sameResult(x.q.final, x.blind.final) })),
    unsure = told.filter((x) => x.same === null)
  if (!unsure.length) return { good: told.filter((x) => x.same).map((x) => x.q) }
  const read = await ask(compareJob(unsure, think))
  if (read.problem) return read
  const yes = new Set(read.data.results.filter((r) => r.same).map((r) => r.number))
  return { good: told.filter((x) => x.same || (x.same === null && yes.has(x.q.n))).map((x) => x.q) }
}
