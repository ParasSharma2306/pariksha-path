import { describe, expect, test } from 'vitest'
import { addDays, daysBetween, isDate, timeRange, weekOf } from '../../src/engine/dates'
import { bestOf, theoryNeeded } from '../../src/engine/marks'
import { carryOver, generatePlan, streak, weekStats } from '../../src/engine/planner'
import { answerReview, interval } from '../../src/engine/revision'
import { reason, suggestions, taskScore, topThree } from '../../src/engine/score'
import { buildSubject, mastery, subjectProgress } from '../../src/engine/subject'
import { treemap } from '../../src/engine/treemap'
import { emptyState } from '../../src/storage/migrate'
import { buildPack } from '../../scripts/vite-packs.js'

const load = (id) => buildPack(`${id}.json`, true)
const day = '2027-01-10'

test('dates', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(daysBetween('2027-02-16', '2027-03-01')).toBe(13)
  expect(weekOf('2027-01-10')[0]).toBe('2027-01-04')
  expect(isDate('2027-02-30')).toBe(false)
  expect(timeRange('10:30', 180)).toBe('10:30 am to 1:30 pm')
})

describe('task score', () => {
  const base = { marks: 10, sharedBy: 1, mastery: 0.5, daysSinceRevision: 5, mistakes: 0, daysToExam: 40 }
  const more = (x) => taskScore({ ...base, ...x })
  test('rises with marks, low mastery, time, mistakes and a nearer exam', () => {
    expect(more({ marks: 20 })).toBeGreaterThan(taskScore(base))
    expect(more({ mastery: 0.1 })).toBeGreaterThan(taskScore(base))
    expect(more({ daysSinceRevision: 20 })).toBeGreaterThan(taskScore(base))
    expect(more({ mistakes: 2 })).toBeGreaterThan(taskScore(base))
    expect(more({ daysToExam: 5 })).toBeGreaterThan(taskScore(base))
  })
  test('is zero after the exam', () => expect(more({ daysToExam: -1 })).toBe(0))
  test('explains itself, and never presents shared marks as one chapter’s', () => {
    expect(reason({ ...base, mistakes: 2 })).toBe(
      'Worth 10 marks, exam in 40 days, 2 logged mistakes, last done 5 days ago.',
    )
    expect(reason({ ...base, marks: 23, sharedBy: 4, mastery: 0 })).toBe(
      'In a 23-mark group, exam in 40 days, not started.',
    )
    expect(reason({ ...base, marks: 18, sharedBy: 4 })).toMatch(/^In an 18-mark group/)
    expect(reason({ ...base, marks: null })).toContain('Marks not published')
  })
  test('suggests three tasks from different subjects, skipping chapters not in the exam', () => {
    const s = emptyState(),
      subs = ['10-041', '10-086', '10-087', '10-184'].map((id) => buildSubject(id, load(id), s))
    const all = suggestions(subs, s, () => 40, day)
    expect(all.some((x) => x.name === 'Evolution')).toBe(false)
    expect(new Set(topThree(all).map((x) => x.subject.id)).size).toBe(3)
  })
})

describe('subjects', () => {
  test('edits sit on top of the pack', () => {
    const s = emptyState()
    s.edits['10-041'] = {
      names: { 'u-algebra': 'My algebra' },
      removed: ['10-041.polynomials'],
      units: [{ id: 'x', name: 'Extra' }],
      chapters: [{ id: 'c', name: 'Added', unitId: 'x' }],
    }
    const v = buildSubject('10-041', load('10-041'), s)
    expect(v.units.find((u) => u.id === 'u-algebra')?.name).toBe('My algebra')
    expect(v.chapters.some((c) => c.id === '10-041.polynomials')).toBe(false)
    expect(v.chapters.some((c) => c.id === 'c')).toBe(true)
  })
  test('progress is weighted by published marks', () => {
    const s = emptyState(),
      full = { study: day, pyq: day, rev: day, conf: 3 }
    s.chapters['10-041.real-numbers'] = full
    expect(mastery(full)).toBeCloseTo(1)
    expect(mastery({ ...full, conf: undefined })).toBeCloseTo(1)
    expect(mastery({ ...full, conf: 1 })).toBeLessThan(mastery({ ...full, conf: 2 }))
    expect(subjectProgress(buildSubject('10-041', load('10-041'), s), s)).toBeCloseTo(6 / 80)
  })
})

describe('revision', () => {
  const item = { id: 'a', subjectId: 's', chapterId: 'c', label: 'x', stage: 0, due: day, missedOn: day }
  test('uses 1, 3, 7 and 21 days when the exam is far', () =>
    expect([0, 1, 2, 3].map((n) => interval(n, 200))).toEqual([1, 3, 7, 21]))
  test('gaps shorten near the exam and never pass it', () => {
    expect(interval(3, 30)).toBeLessThan(21)
    for (let d = 2; d < 80; d++) for (let n = 0; n < 4; n++) expect(interval(n, d)).toBeLessThan(d)
  })
  test('a right answer moves on, a wrong one starts again, and the fourth finishes', () => {
    expect(answerReview(item, true, day, null)).toMatchObject({ stage: 1, due: '2027-01-13' })
    expect(answerReview({ ...item, stage: 2 }, false, day, null)).toMatchObject({ stage: 0, due: '2027-01-11' })
    expect(answerReview({ ...item, stage: 3 }, true, day, null)).toBeNull()
  })
})

describe('planner', () => {
  const task = (x) => ({ id: 't', date: day, title: 'T', minutes: 30, done: false, ...x })
  test('carry over moves only unfinished past tasks, once', () => {
    const once = carryOver(
      [
        task({ id: 'a', date: '2027-01-08' }),
        task({ id: 'b', date: '2027-01-08', done: true }),
        task({ id: 'c', date: '2027-01-12' }),
      ],
      day,
    )
    expect(once.map((t) => t.date)).toEqual([day, '2027-01-08', '2027-01-12'])
    expect(once[0].carriedFrom).toBe('2027-01-08')
    expect(carryOver(once, day)).toEqual(once)
  })
  const s = emptyState(),
    subs = ['10-041', '10-086'].map((id) => buildSubject(id, load(id), s)),
    ideas = suggestions(subs, s, () => 40, day)
  const plan = (averages) =>
    generatePlan({
      days: weekOf(day),
      dailyMinutes: 120,
      existing: [task({ minutes: 60 })],
      ideas,
      averages,
      examDates: {},
    })
  test('fills each day to the target and counts time already planned', () => {
    const p = plan({})
    for (const d of weekOf(day))
      expect(p.filter((t) => t.date === d).reduce((a, t) => a + t.minutes, 0)).toBeLessThanOrEqual(d === day ? 60 : 120)
    expect(new Set(p.map((t) => t.chapterId)).size).toBe(p.length)
  })
  test('a weak subject gets more time', () => {
    const time = (p) => p.filter((t) => t.subjectId === '10-086').reduce((a, t) => a + t.minutes, 0)
    expect(time(plan({ '10-041': 0.95, '10-086': 0.2 }))).toBeGreaterThan(time(plan({ '10-041': 0.2, '10-086': 0.95 })))
  })
  test('week stats', () => {
    const w = weekStats(
      [task({ done: true }), task({ id: 'u' })],
      [{ id: 'f', date: day, minutes: 25, subjectId: 'm' }],
      day,
    )
    expect(w).toMatchObject({
      assigned: 2,
      completed: 1,
      remaining: 1,
      estimated: 60,
      focus: 25,
      best: 'm',
      activeDays: 1,
    })
  })
  test('streak survives until the day is over', () => {
    expect(streak({ '2027-01-08': 1, '2027-01-09': 2 }, day)).toBe(2)
    expect(streak({ '2027-01-08': 1 }, day)).toBe(0)
  })
})

describe('marks', () => {
  const row = (id, theory) => ({ id, theory, internal: 20, theoryMax: 80, internalMax: 20 })
  test('best of five drops the lowest, but keeps the required subject', () => {
    const rows = [row('a', 80), row('b', 70), row('c', 60), row('d', 50), row('e', 40), row('f', 10)]
    expect(bestOf(rows, 5, null).ids).not.toContain('f')
    expect(bestOf(rows, 5, null).percent).toBeCloseTo(80)
    expect(bestOf(rows, 5, 'f').ids).toContain('f')
    expect(bestOf([row('a', 1), row('b', null)], 5, null).enough).toBe(false)
  })
  test('theory needed', () => {
    expect(theoryNeeded(90, row('a', null))).toBe(70)
    expect(theoryNeeded(95, { ...row('a', null), internal: 10 })).toBeNull()
  })
})

test('treemap areas match the marks exactly and stay inside the box', () => {
  for (const id of ['10-041', '12-042', '12-028', '11-029']) {
    const v = load(id)
        .weightGroups.map((x) => x.marks)
        .sort((a, b) => b - a),
      total = v.reduce((a, b) => a + b),
      r = treemap(v, 100, 130)
    r.forEach((b, i) => {
      expect(b.w * b.h).toBeCloseTo((v[i] / total) * 13000, 4)
      expect(b.x + b.w).toBeLessThan(100.001)
      expect(b.y + b.h).toBeLessThan(130.001)
    })
  }
})
