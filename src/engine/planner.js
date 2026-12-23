import { addDays, isWeekend, weekOf } from './dates'
export const uid = () => crypto.randomUUID().slice(0, 13)

/** Moves unfinished past tasks to today. Running it twice changes nothing. */
export const carryOver = (tasks, day) =>
  tasks.map((t) => (!t.done && t.date < day ? { ...t, date: day, carriedFrom: t.carriedFrom ?? t.date } : t))

export function mockAverage(state, subjectId) {
  const m = state.mocks.filter((x) => x.subjectId === subjectId && x.max > 0)
  return m.length ? m.reduce((a, x) => a + x.got, 0) / m.reduce((a, x) => a + x.max, 0) : null
}

/**
 * Fills the given days up to the daily target, or `weekendMinutes` on Saturday and Sunday if it is set.
 * Time a day already has counts towards it.
 * Subjects with low mock marks get a larger share.
 */
export function generatePlan(opts) {
  const { days, dailyMinutes, weekendMinutes = null, existing, averages, examDates, makeId = uid } = opts
  const boost = (id) => {
    const a = averages[id]
    return a === null || a === undefined ? 1 : 1 + (1 - a)
  }
  const given = new Map()
  const planned = new Set(existing.filter((t) => !t.done && t.chapterId).map((t) => t.chapterId))
  const pool = opts.ideas.filter((i) => !planned.has(i.chapterId))
  const out = []
  for (const day of days) {
    const target = isWeekend(day) ? (weekendMinutes ?? dailyMinutes) : dailyMinutes
    let left = target - existing.filter((t) => t.date === day).reduce((a, t) => a + t.minutes, 0)
    while (left >= 15) {
      let best = -1,
        bestValue = 0
      pool.forEach((i, n) => {
        const exam = examDates[i.subject.id]
        if (exam && exam <= day) return
        const v = (i.score * boost(i.subject.id)) / (1 + (given.get(i.subject.id) ?? 0) / 45)
        if (v > bestValue) {
          best = n
          bestValue = v
        }
      })
      if (best < 0) break
      const [i] = pool.splice(best, 1)
      const minutes = Math.min(left, i.minutes)
      out.push({
        id: makeId(),
        date: day,
        title: `${i.action} ${i.name}`,
        subjectId: i.subject.id,
        chapterId: i.chapterId,
        step: i.step,
        minutes,
        done: false,
      })
      given.set(i.subject.id, (given.get(i.subject.id) ?? 0) + minutes)
      left -= minutes
    }
  }
  return out
}

export function weekStats(tasks, sessions, anyDay) {
  const week = weekOf(anyDay)
  const t = tasks.filter((x) => week.includes(x.date)),
    s = sessions.filter((x) => week.includes(x.date))
  const per = new Map()
  for (const x of s) if (x.subjectId) per.set(x.subjectId, (per.get(x.subjectId) ?? 0) + x.minutes)
  const bySubject = [...per].map(([id, minutes]) => ({ id, minutes })).sort((a, b) => b.minutes - a.minutes)
  const done = t.filter((x) => x.done)
  return {
    assigned: t.length,
    completed: done.length,
    remaining: t.length - done.length,
    estimated: t.reduce((a, x) => a + x.minutes, 0),
    focus: s.reduce((a, x) => a + x.minutes, 0),
    best: bySubject[0]?.id ?? null,
    bySubject,
    activeDays: week.filter((d) => s.some((x) => x.date === d) || done.some((x) => x.date === d)).length,
  }
}

/** Today does not break a streak until it is over. */
export function streak(activity, day) {
  let d = activity[day] ? day : addDays(day, -1),
    n = 0
  while (activity[d]) {
    n++
    d = addDays(d, -1)
  }
  return n
}
