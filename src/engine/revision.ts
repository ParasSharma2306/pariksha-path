import { addDays, daysBetween } from './dates'
import type { ReviewItem } from './types'

export const INTERVALS = [1, 3, 7, 21] as const
/** Inside the last 60 days the gaps shrink in step with the time left. */
export function interval(stage: number, daysToExam: number | null): number {
  const base = INTERVALS[Math.min(stage, INTERVALS.length - 1)]!
  if (daysToExam === null || daysToExam < 0) return base
  const scaled = Math.max(1, Math.round(base * Math.min(1, daysToExam / 60)))
  return Math.max(1, Math.min(scaled, daysToExam - 1))
}
export const firstDue = (day: string, exam: string | null) => addDays(day, interval(0, exam ? daysBetween(day, exam) : null))

/** Returns the item with a new due date, or null once all four gaps are done. */
export function answerReview(item: ReviewItem, right: boolean, day: string, exam: string | null): ReviewItem | null {
  const stage = right ? item.stage + 1 : 0
  if (stage >= INTERVALS.length) return null
  return { ...item, stage, due: addDays(day, interval(stage, exam ? daysBetween(day, exam) : null)) }
}
