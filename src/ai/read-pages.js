import { AT_ONCE } from './estimate.js'
import { STOPS } from './make-test.js'
import { readJob } from './test-prompts.js'

export const MOST_PAGES = 20

/** Reads the pages that are not read yet. A page that fails is marked, and the rest go on. */
export async function readPages({ doc, change, ask, picture }) {
  const set = (id, x) => change((d) => ({ ...d, pages: d.pages.map((p) => (p.id === id ? { ...p, ...x } : p)) }))
  for (;;) {
    const batch = doc()
      .pages.map((p, i) => ({ ...p, no: i + 1 }))
      .filter((p) => p.state === 'new')
      .slice(0, AT_ONCE)
    if (!batch.length) return null
    const images = [],
      sent = []
    for (const p of batch) {
      const data = await picture(p.id)
      if (data) {
        images.push({ label: `Page ${p.no}:`, data })
        sent.push(p)
      } else set(p.id, { state: 'bad', why: 'gone' })
    }
    if (!sent.length) continue
    const got = await ask(
      readJob(
        sent.map((p) => p.no),
        images,
      ),
    )
    if (STOPS.includes(got.problem)) return got.problem
    for (const p of sent) {
      // The page was changed or deleted while it was being read, so this reply is about an old picture.
      const now = doc().pages.find((x) => x.id === p.id)
      if (!now || now.state !== 'new' || now.edit !== p.edit) continue
      const r = got.data?.pages.find((x) => x.page === p.no),
        parts = (r?.parts ?? []).filter((x) => x.text.trim() || x.drawing.trim())
      if (!r) set(p.id, { state: 'bad', why: got.problem ?? 'shape' })
      else if (!r.readable) set(p.id, { state: 'bad', why: 'blurry' })
      else set(p.id, { state: 'done', parts, why: undefined })
    }
  }
}

/** The question number a student wrote, such as "3", "Q.3" or "Ans 3 (b)". */
export const numberIn = (s) => {
  const m = /^\D{0,12}?(\d{1,2})(?!\d)/.exec(s.trim())
  return m ? Number(m[1]) : null
}
const letterIn = (s) => {
  const m = /^\W*(?:option\s*)?([a-d])(?:\W|$)/i.exec(s.trim())
  return m ? 'abcd'.indexOf(m[1].toLowerCase()) : undefined
}

/**
 * Puts the pages together by question number. It joins only what the student numbered,
 * or what runs on from the page before. Everything else is left loose for the student to place.
 */
export function stitch(pages, questions, typed = {}) {
  const known = new Map(questions.map((q) => [q.n, q])),
    answers = {},
    loose = []
  let last = null
  pages.forEach((page, i) => {
    if (page.state !== 'done') {
      last = null
      return
    }
    page.parts.forEach((part, k) => {
      const written = numberIn(part.question),
        runsOn = !part.question.trim() && part.continues && k === 0 && last !== null,
        n = runsOn ? last : written
      if (n === null || !known.has(n)) {
        loose.push({
          id: `${page.id}-${k}`,
          page: i + 1,
          said: part.question.trim(),
          text: part.text.trim(),
          drawn: part.drawing.trim() ? [page.id] : [],
        })
        last = null
        return
      }
      const a = (answers[n] ??= { text: '', pages: [], drawn: [], joined: false })
      a.text = [a.text, part.text.trim()].filter(Boolean).join('\n')
      if (!a.pages.includes(i + 1)) a.pages.push(i + 1)
      if (part.drawing.trim() && !a.drawn.includes(page.id)) a.drawn.push(page.id)
      if (a.pages.length > 1) a.joined = true
      last = n
    })
  })
  for (const [n, a] of Object.entries(answers)) {
    const q = known.get(Number(n)),
      mine = typed[n]
    if (q.options) a.pick = mine?.pick ?? letterIn(a.text)
    else if (mine?.text?.trim()) a.text = `${mine.text.trim()}\n${a.text}`
  }
  // What was typed for questions that are not on any page.
  for (const [n, mine] of Object.entries(typed))
    if (!answers[n] && known.has(Number(n)))
      answers[n] = { text: mine.text ?? '', pick: mine.pick, pages: [], drawn: [], joined: false }
  return { answers, loose }
}
/** Every page that could be read is put together, ready for the student to check. */
export const toCheck = (doc) => ({ ...doc, stage: 'check', sheet: stitch(doc.pages, doc.questions, doc.answers) })
/** What the student checked becomes the answers. */
export const acceptSheet = (doc) => ({
  ...doc,
  answers: Object.fromEntries(
    doc.questions
      .filter((q) => doc.sheet.answers[q.n])
      .map((q) => {
        const a = doc.sheet.answers[q.n]
        return [q.n, q.options ? { pick: a.pick } : { text: a.text, drawn: a.drawn }]
      }),
  ),
})
/** Moves a loose piece to a question, or away if `n` is null. */
export function place(sheet, id, n) {
  const x = sheet.loose.find((l) => l.id === id),
    loose = sheet.loose.filter((l) => l.id !== id)
  if (!x || n === null) return { ...sheet, loose }
  const a = sheet.answers[n] ?? { text: '', pages: [], drawn: [], joined: false }
  return {
    loose,
    answers: {
      ...sheet.answers,
      [n]: {
        ...a,
        text: [a.text, x.text].filter(Boolean).join('\n'),
        pick: a.pick ?? letterIn(x.text),
        pages: a.pages.includes(x.page) ? a.pages : [...a.pages, x.page],
        drawn: [...new Set([...a.drawn, ...x.drawn])],
      },
    },
  }
}
export const unclearIn = (s) => (s?.match(/\[unclear\]/gi) ?? []).length
