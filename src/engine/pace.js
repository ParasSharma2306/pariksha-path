import { addDays, daysBetween, weekStart } from './dates'
import { examined } from './subject'

export const STEPS = ['study', 'pyq', 'rev']
/** How far back we look to see how fast a student goes. */
export const LOOK = 14
/** Fewer days than this say nothing about a habit. */
const ENOUGH = 4

/**
 * Will one subject be covered before its exam? Each chapter has three steps: study, PYQs and revision.
 * It compares the steps left with the steps done in the last two weeks. `since` is the first day of use.
 */
export function pace(subject, state, day, examDate, since) {
  const list = examined(subject.chapters),
    total = list.length * STEPS.length,
    from = addDays(day, 1 - LOOK)
  let done = 0,
    recent = 0
  for (const c of list) {
    const st = state.chapters[c.id]
    for (const k of STEPS) {
      if (!st?.[k]) continue
      done++
      // A chapter revised again has a new date, but it is not a new step.
      if (st[k] >= from && st[k] <= day && !(k === 'rev' && (st.revs ?? 1) > 1)) recent++
    }
  }
  const left = total - done,
    days = examDate ? daysBetween(day, examDate) : null,
    span = since ? Math.min(LOOK, daysBetween(since, day) + 1) : 0,
    out = { total, done, left, days, recent, have: span ? (recent / span) * 7 : 0, need: null, finish: null }
  if (!total) return { ...out, state: 'empty' }
  if (days !== null && days < 0) return { ...out, state: 'over' }
  if (!left) return { ...out, state: 'done' }
  if (days === null) return { ...out, state: 'undated' }
  out.need = days ? (left / days) * 7 : null
  if (!days) return { ...out, state: 'late' }
  if (span < ENOUGH) return { ...out, state: 'new' }
  if (!recent) return { ...out, state: 'still' }
  const more = Math.ceil(left / (recent / span))
  out.finish = addDays(day, more)
  return { ...out, state: more <= days ? 'on' : 'late' }
}
/** Most worrying first. */
const ORDER = ['late', 'still', 'new', 'on', 'undated', 'done', 'over', 'empty']
export const byWorry = (a, b) =>
  ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || (b.need ?? 0) - (a.need ?? 0) || b.left - a.left
/** 3.4 stays 3.4 and 12.3 becomes 13. What is needed is rounded up, so doing it is always enough. */
export const perWeek = (n) => (n >= 10 ? Math.ceil(n) : Math.ceil(n * 10 - 1e-9) / 10)

export const firstDay = (activity) => Object.keys(activity).sort()[0] ?? null
/** 0 for an empty day, up to 4 for a very full one. */
export const heat = (n) => (n <= 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4)
/** Whole weeks, Monday to Sunday, the newest last. Days after today have `n` null. */
export function studyDays(activity, sessions, day, weeks) {
  const minutes = new Map()
  for (const s of sessions) minutes.set(s.date, (minutes.get(s.date) ?? 0) + s.minutes)
  const first = addDays(weekStart(day), -7 * (weeks - 1))
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const date = addDays(first, i)
    return { date, n: date > day ? null : (activity[date] ?? 0), minutes: minutes.get(date) ?? 0 }
  })
}
export function bestStreak(activity) {
  let best = 0,
    run = 0,
    last = ''
  for (const d of Object.keys(activity)
    .filter((k) => activity[k])
    .sort()) {
    run = last && daysBetween(last, d) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    last = d
  }
  return best
}
/** Minutes of focus in each of the last weeks, the newest last. */
export const focusWeeks = (sessions, day, weeks) =>
  Array.from({ length: weeks }, (_, i) => {
    const start = addDays(weekStart(day), -7 * (weeks - 1 - i)),
      end = addDays(start, 6)
    return {
      start,
      end,
      minutes: sessions.filter((s) => s.date >= start && s.date <= end).reduce((a, s) => a + s.minutes, 0),
    }
  })
