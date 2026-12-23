import { addDays, daysBetween } from './dates'

export const INTERVALS = [1, 3, 7, 21]
/** Inside the last 60 days the gaps shrink in step with the time left. */
export function interval(stage, daysToExam) {
  const base = INTERVALS[Math.min(stage, INTERVALS.length - 1)]
  if (daysToExam === null || daysToExam < 0) return base
  const scaled = Math.max(1, Math.round(base * Math.min(1, daysToExam / 60)))
  return Math.max(1, Math.min(scaled, daysToExam - 1))
}
export const firstDue = (day, exam) => addDays(day, interval(0, exam ? daysBetween(day, exam) : null))

/** Returns the item with a new due date, or null once all four gaps are done. */
export function answerReview(item, right, day, exam) {
  const stage = right ? item.stage + 1 : 0,
    left = exam ? daysBetween(day, exam) : null
  // The night before, a right answer is the last one: the next date would be the exam day itself.
  if (stage >= INTERVALS.length || (right && (left === 0 || left === 1))) return null
  return { ...item, stage, due: addDays(day, interval(stage, left)) }
}

/**
 * Days until a whole chapter is worth another look, by how often it was revised: never, once, twice, more.
 * This is our own rule, not CBSE's. A shaky chapter returns sooner, a sure one later.
 */
export const CHAPTER_GAPS = [7, 14, 21, 30]
const FEEL = { 1: 0.5, 3: 1.3 }
export const lastTouch = (c) =>
  [c?.study, c?.pyq, c?.rev]
    .filter((x) => !!x)
    .sort()
    .at(-1) ?? null
/** The day a studied chapter is due, or null if it was never studied. It is counted from the last visit, so it does not move. */
export function chapterDue(c, exam) {
  if (!c?.study) return null
  const last = lastTouch(c),
    times = c.rev ? Math.max(1, c.revs ?? 1) : 0,
    left = exam ? daysBetween(last, exam) : null,
    near = left === null || left < 0 ? 1 : Math.min(1, left / 60),
    gap = Math.max(2, Math.round(CHAPTER_GAPS[Math.min(times, CHAPTER_GAPS.length - 1)] * (FEEL[c.conf] ?? 1) * near))
  // Never later than the day before the exam.
  return addDays(last, left > 1 ? Math.min(gap, left - 1) : gap)
}
