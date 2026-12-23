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
