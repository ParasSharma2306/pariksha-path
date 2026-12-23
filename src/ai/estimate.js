import { abilities, imageTokens } from './abilities.js'
import { PDF_AT_ONCE } from './pdf.js'
import { cost } from './providers.js'

/**
 * Rough sizes of our own requests, in tokens, on the high side. They were counted from the prompts and shapes
 * in test-prompts.js. The real use is shown as it happens.
 */
const PROMPT = { make: 900, solve: 700, compare: 500, mark: 900, read: 700, paper: 1100, plan: 700 }
/** The run stops at this many times the usual number of requests. */
export const MOST = 3
/** Two pages in a request keeps each one small, so a failure costs little. */
export const AT_ONCE = 2
/** The size photos are sent in, before cropping. */
export const PHOTO = { w: 1500, h: 2000 }

const total = (p, list) => {
  const input = list.reduce((a, x) => a + x[0], 0),
    output = list.reduce((a, x) => a + x[1], 0)
  return { requests: list.length, dollars: cost(p, input, output) }
}
const split = (list, size) => {
  const out = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

/** Requests and cost to make a test from its places: write, solve again, and compare the written ones. */
export function toMake(p, slots, hindi = false) {
  const able = abilities(p),
    x = hindi ? 2 : 1,
    list = []
  for (const b of split(
    slots.filter((s) => s.type === 'mcq'),
    able.mcq,
  ))
    list.push(
      [PROMPT.make + b.length * 60 * x, b.length * 260 * x],
      [PROMPT.solve + b.length * 150 * x, b.length * 420],
    )
  for (const b of split(
    slots.filter((s) => s.type === 'written'),
    able.written,
  )) {
    const marks = b.reduce((a, s) => a + s.marks, 0)
    list.push(
      [PROMPT.make + b.length * 60 * x, (b.length * 150 + marks * 130) * x],
      [PROMPT.solve + b.length * 120 * x, b.length * 250 + marks * 130 * x],
      [PROMPT.compare + (b.length * 200 + marks * 200) * x, b.length * 200],
    )
  }
  const one = total(p, list),
    tokens = list.reduce((a, x) => a + x[0] + x[1], 0)
  return {
    ...one,
    // Only where a company's limit makes the app go slowly.
    minutes: Math.ceil(Math.max((one.requests * able.gap) / 60_000, able.minute ? tokens / able.minute : 0)),
    most: { requests: one.requests * MOST, dollars: one.dollars * MOST },
  }
}
/** Marking the written answers that are not empty. */
export function toMark(p, questions, answers) {
  const able = abilities(p),
    left = questions.filter((q) => q.points && (answers[q.n]?.text?.trim() || answers[q.n]?.drawn?.length)),
    drawn = left.filter((q) => q.points.some((x) => x.diagram) && answers[q.n].drawn?.length),
    size = (q) => 250 + q.points.length * 40 + (answers[q.n].text ?? '').length / 3,
    out = (q) => 200 + q.points.length * 110
  return total(p, [
    // Without a marking scheme, the points are written first.
    ...split(
      left.filter((q) => !q.points.length),
      able.mark,
    ).map((b) => [
      PROMPT.plan + b.reduce((a, q) => a + q.question.length / 3, 0),
      b.reduce((a, q) => a + 300 + q.marks * 150, 0),
    ]),
    ...split(
      left.filter((q) => !drawn.includes(q)),
      able.mark,
    ).map((b) => [PROMPT.mark + b.reduce((a, q) => a + size(q), 0), b.reduce((a, q) => a + out(q), 0) + 300]),
    ...drawn.map((q) => [
      PROMPT.mark + size(q) + Math.min(3, answers[q.n].drawn.length) * imageTokens(p, PHOTO.w, PHOTO.h),
      out(q) + 300,
    ]),
  ])
}
/** Reading photos and PDFs. A PDF is sent whole for every few pages. */
export const toRead = (p, pages) =>
  total(
    p,
    ['question', 'answer', 'scheme'].flatMap((kind) => {
      const mine = pages.filter((x) => (x.role ?? 'answer') === kind),
        start = kind === 'answer' ? PROMPT.read : PROMPT.paper,
        out = kind === 'answer' ? 700 : 1000
      return [
        ...split(
          mine.filter((x) => !x.pdf),
          AT_ONCE,
        ).map((b) => [start + b.length * imageTokens(p, PHOTO.w, PHOTO.h), b.length * out]),
        ...mine
          .filter((x) => x.pdf)
          .flatMap((x) =>
            Array.from({ length: Math.ceil((x.count - (x.read ?? 0)) / PDF_AT_ONCE) }, () => [
              start + x.count * abilities(p).pdf,
              PDF_AT_ONCE * out,
            ]),
          ),
      ]
    }),
  )

/** "less than $0.01", because more figures would look more exact than this is. */
export const dollars = (n) => (n < 0.01 ? 'less than $0.01' : `about $${n.toFixed(2)}`)
