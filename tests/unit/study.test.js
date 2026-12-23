import fs from 'node:fs'
import { beforeEach, describe, expect, test } from 'vitest'
import { addSession, doStep, setNoteFor, tick, toggleTask } from '../../src/app/actions'
import { answerCard, dueCards, ownCards, readCards } from '../../src/engine/cards'
import { addDays, today, weekOf } from '../../src/engine/dates'
import { bestStreak, byWorry, focusWeeks, heat, pace, perWeek, studyDays } from '../../src/engine/pace'
import { papersOf, triesOf } from '../../src/engine/papers'
import { generatePlan } from '../../src/engine/planner'
import { chapterDue } from '../../src/engine/revision'
import { suggestions } from '../../src/engine/score'
import { buildSubject, examined } from '../../src/engine/subject'
import { checkFile, emptyState, migrate } from '../../src/storage/migrate'
import { store } from '../../src/storage/store'
import { allPages } from '../../scripts/vite-pages'

const load = (id) => JSON.parse(fs.readFileSync(`packs/2026-27/${id}.json`, 'utf8'))
const day = '2027-01-10',
  exam = '2027-02-17'
const maths = (s = emptyState()) => buildSubject('10-041', load('10-041'), s)

describe('when a chapter comes back', () => {
  test('never before it is studied, and later each time it is revised', () => {
    expect(chapterDue(undefined, null)).toBeNull()
    expect(chapterDue({ conf: 1 }, null)).toBeNull()
    const gaps = [
      { study: day },
      { study: day, rev: day },
      { study: day, rev: day, revs: 2 },
      { study: day, rev: day, revs: 9 },
    ]
    expect(gaps.map((c) => chapterDue(c, null))).toEqual([7, 14, 21, 30].map((n) => addDays(day, n)))
  })
  test('a shaky chapter returns sooner than a sure one, and everything returns before the exam', () => {
    const at = (conf) => chapterDue({ study: day, rev: day, conf }, null)
    expect(at(1) < at(2) && at(2) < at(3)).toBe(true)
    for (let left = 2; left < 90; left++)
      for (const revs of [1, 2, 3])
        expect(chapterDue({ study: day, rev: day, revs, conf: 3 }, addDays(day, left)) < addDays(day, left)).toBe(true)
  })
  test('a finished chapter that is due is suggested again, one revised today is not pushed', () => {
    const s = emptyState(),
      sub = maths(s)
    for (const c of examined(sub.chapters)) s.chapters[c.id] = { study: day, pyq: day, rev: day }
    const old = addDays(day, -40),
      id = '10-041.triangles'
    s.chapters[id] = { study: old, pyq: old, rev: old }
    const [first, second] = suggestions([sub], s, () => 38, day)
    expect(first).toMatchObject({ chapterId: id, step: 'rev', action: 'Revise' })
    expect(first.score).toBeGreaterThan(second.score * 4)
  })
})

describe('pace', () => {
  const ids = examined(maths().chapters).map((c) => c.id),
    of = (chapters, x = {}) =>
      pace(maths(), { ...emptyState(), chapters }, day, 'exam' in x ? x.exam : exam, x.since ?? '2026-12-01')
  test('counts three steps for each chapter that is in the exam', () => {
    const p = of({ [ids[0]]: { study: day, pyq: day } })
    expect(p).toMatchObject({ total: ids.length * 3, done: 2, left: ids.length * 3 - 2, recent: 2, days: 38 })
  })
  test('says on track only when the finish is not after the exam', () => {
    const busy = Object.fromEntries(ids.slice(0, 5).map((id) => [id, { study: day, pyq: day, rev: day }]))
    const good = of(busy)
    expect(good.state).toBe('on')
    expect(good.finish <= exam).toBe(true)
    expect(good.have).toBeGreaterThanOrEqual(good.need)
    const slow = of({ [ids[0]]: { study: day } })
    expect(slow.state).toBe('late')
    expect(slow.finish > exam).toBe(true)
    expect(slow.have).toBeLessThan(slow.need)
  })
  test('old work is not pace, and neither is revising the same chapter again', () => {
    expect(of({ [ids[0]]: { study: '2026-12-05' } }).state).toBe('still')
    expect(of({ [ids[0]]: { study: '2026-12-05', rev: day, revs: 2 } }).recent).toBe(0)
  })
  test('does not judge a new student, a subject without a date, or one that is finished or over', () => {
    expect(of({ [ids[0]]: { study: day } }, { since: addDays(day, -2) }).state).toBe('new')
    expect(of({}, { exam: null }).state).toBe('undated')
    expect(of(Object.fromEntries(ids.map((id) => [id, { study: day, pyq: day, rev: day }]))).state).toBe('done')
    expect(of({}, { exam: '2027-01-09' }).state).toBe('over')
    // On the day of the exam nothing is divided by zero.
    expect(of({}, { exam: day })).toMatchObject({ state: 'late', need: null })
  })
  test('what is needed is rounded up, and the worst comes first', () => {
    expect([2.01, 3.4, 9.99, 12.2].map(perWeek)).toEqual([2.1, 3.4, 10, 13])
    const list = ['done', 'on', 'late', 'still'].map((state) => ({ state, left: 1 }))
    expect(list.sort(byWorry).map((x) => x.state)).toEqual(['late', 'still', 'on', 'done'])
  })
  test('the calendar ends with this week and leaves the future open', () => {
    const list = studyDays({ [day]: 4 }, [{ date: day, minutes: 25 }], '2027-01-08', 4)
    expect(list).toHaveLength(28)
    expect(list.at(-1).date).toBe(weekOf('2027-01-08')[6])
    expect(list.filter((d) => d.n === null).map((d) => d.date)).toEqual(['2027-01-09', day])
    expect([0, 1, 3, 6, 40].map(heat)).toEqual([0, 1, 2, 3, 4])
    expect(bestStreak({ '2026-12-30': 1, '2026-12-31': 2, '2027-01-01': 1, '2027-01-05': 1, '2027-01-06': 0 })).toBe(3)
    expect(focusWeeks([{ date: day, minutes: 25 }], day, 2).map((w) => w.minutes)).toEqual([0, 25])
  })
})

describe('cards', () => {
  const cards = ['a', 'b', 'c'].map((id) => ({ id }))
  test('a known card waits longer each time, a missed one is due until it is known', () => {
    let now
    const gaps = Array.from({ length: 5 }, () => {
      now = answerCard(now, true, day, null)
      return now.due
    })
    expect(gaps).toEqual([1, 3, 7, 21, 21].map((n) => addDays(day, n)))
    const missed = answerCard(now, false, day, null)
    expect(missed.due).toBe(day)
    expect(answerCard(missed, true, day, null).due).toBe(addDays(day, 1))
    expect(answerCard({ stage: 2 }, true, day, addDays(day, 5)).due < addDays(day, 5)).toBe(true)
  })
  test('cards already met come before new ones, and ready-made cards are not pushed', () => {
    const learn = { b: { stage: 0, due: addDays(day, -1) }, c: { stage: 1, due: addDays(day, 2) } }
    expect(dueCards(cards, learn, day).map((c) => c.id)).toEqual(['b', 'a'])
    expect(ownCards(cards, { learn, cards: [{ id: 'a' }] }).map((c) => c.id)).toEqual(['a', 'b', 'c'])
    expect(ownCards(cards, { learn: {}, cards: [] })).toEqual([])
  })
  test('many cards are read from lines, and a line that is not a card is given back', () => {
    const got = readCards('F = ma :: Second law\n\nslaked lime\tCa(OH)₂ :: base\r\nno second side ::\njust words')
    expect(got.cards).toEqual([
      { front: 'F = ma', back: 'Second law' },
      { front: 'slaked lime', back: 'Ca(OH)₂ :: base' },
    ])
    expect(got.bad).toEqual(['no second side ::', 'just words'])
  })
})

test('every official paper in the packs is listed once, with its scheme beside it', () => {
  for (const f of fs.readdirSync('packs/2026-27').filter((x) => x.endsWith('.json'))) {
    const pack = load(f.slice(0, -5)),
      list = papersOf(pack),
      links = list.flatMap((p) => [p.paper, p.scheme]).filter(Boolean)
    expect(links.sort(), f).toEqual([...pack.papers, ...(pack.past ?? [])].map((p) => p.url).sort())
    expect(new Set(list.map((p) => p.key)).size, f).toBe(list.length)
  }
  // Saved with marks, so these must stay as they are.
  expect(papersOf(load('12-041')).map((p) => p.key)).toEqual([
    'sample-2026-27',
    'board-2026',
    'board-2025',
    'board-2024',
  ])
  const mocks = [
    { subjectId: 'a', paper: 'x', date: '2027-01-01' },
    { subjectId: 'a', paper: 'x', date: '2027-01-05' },
    { subjectId: 'a', date: '2027-01-06' },
  ]
  expect(triesOf({ mocks }, 'a', 'x').map((m) => m.date)).toEqual(['2027-01-05', '2027-01-01'])
})

test('Saturday and Sunday can have their own target, or none', () => {
  const s = emptyState(),
    ideas = suggestions([maths(s)], s, () => 38, day),
    days = weekOf(day),
    plan = (weekendMinutes) =>
      generatePlan({ days, dailyMinutes: 60, weekendMinutes, existing: [], ideas, averages: {}, examDates: {} }),
    time = (list, d) => list.filter((t) => t.date === d).reduce((a, t) => a + t.minutes, 0)
  expect(plan(0).some((t) => t.date >= days[5])).toBe(false)
  expect(time(plan(180), days[5])).toBeGreaterThan(60)
  expect(time(plan(null), days[5])).toBeLessThanOrEqual(60)
  expect(plan(null).every((t) => ['study', 'pyq', 'rev'].includes(t.step))).toBe(true)
})

describe('actions', () => {
  const now = today(),
    id = '10-041.triangles',
    full = { study: '2026-11-01', pyq: '2026-11-02', rev: '2026-11-03' }
  beforeEach(() => {
    store.state = emptyState()
  })
  const task = (x) => store.update((s) => ({ ...s, tasks: [{ id: 't', chapterId: id, date: now, done: false, ...x }] }))
  test('revising a finished chapter again keeps its tick and counts it', () => {
    store.update((s) => ({ ...s, chapters: { [id]: full } }))
    doStep(id, 'rev')
    expect(store.state.chapters[id]).toEqual({ ...full, rev: now, revs: 2 })
    doStep(id, 'rev')
    expect(store.state.chapters[id].revs).toBe(2)
    tick(id, 'rev')
    expect(store.state.chapters[id].rev).toBeUndefined()
    expect(store.state.chapters[id].revs).toBeUndefined()
  })
  test('finishing a planned step ticks the chapter, and taking it back puts the chapter back', () => {
    task({ step: 'study' })
    expect(toggleTask('t')).toBe('study')
    expect(store.state.chapters[id].study).toBe(now)
    expect(toggleTask('t')).toBeNull()
    expect(store.state.chapters[id].study).toBeUndefined()
    expect(store.state.tasks[0]).toEqual({ id: 't', chapterId: id, date: now, step: 'study', done: false })
    store.update((s) => ({ ...s, chapters: { [id]: full } }))
    task({ step: 'rev' })
    toggleTask('t')
    expect(store.state.chapters[id]).toMatchObject({ rev: now, revs: 2 })
    toggleTask('t')
    expect(store.state.chapters[id]).toMatchObject(full)
  })
  test('a task never takes away a tick the student made, and one without a step leaves chapters alone', () => {
    store.update((s) => ({ ...s, chapters: { [id]: { study: '2026-11-01' } } }))
    task({ step: 'study' })
    expect(toggleTask('t')).toBeNull()
    toggleTask('t')
    expect(store.state.chapters[id].study).toBe('2026-11-01')
    task({ title: 'My own words' })
    toggleTask('t')
    expect(store.state.chapters[id]).toEqual({ study: '2026-11-01' })
  })
  test('time added by hand counts on its own day, and an empty note is no note', () => {
    addSession({ date: '2026-12-01', minutes: 40, subjectId: '10-041' })
    expect(store.state.activity).toEqual({ '2026-12-01': 1 })
    setNoteFor(id, 'page 42')
    expect(store.state.notes).toEqual({ [id]: 'page 42' })
    setNoteFor(id, '  ')
    expect(store.state.notes).toEqual({})
  })
})

test('data saved before notes and cards still opens, and damaged ones are refused', () => {
  const { notes, learn, ...old } = emptyState()
  expect([notes, learn]).toEqual([{}, {}])
  delete old.profile.weekendMinutes
  expect(migrate(old)).toMatchObject({ notes: {}, learn: {}, profile: { weekendMinutes: null } })
  for (const bad of [{ notes: { a: 4 } }, { learn: { a: null } }, { learn: { a: { stage: 1 } } }])
    expect(() => checkFile({ ...emptyState(), ...bad })).toThrow(/damaged/)
})

test('the date sheet pages hold every paper, and each link inside the site leads somewhere', () => {
  const pages = allPages(),
    sheet = JSON.parse(fs.readFileSync('exams/2027-main.json', 'utf8')),
    paths = new Set(pages.map((p) => p.path))
  expect(paths.size).toBe(pages.length)
  for (const c of [10, 12]) {
    const { body } = pages.find((p) => p.path === `/cbse/class-${c}/date-sheet-2027/`),
      list = sheet.papers.filter((p) => p.class === c)
    expect(body.match(/<tr><t[hd] scope="rowgroup"|<tr><td>/g)).toHaveLength(list.length)
    for (const p of list) expect(body).toContain(`(${p.code})`)
  }
  for (const p of pages)
    for (const [, to] of p.body.matchAll(/href="(\/cbse[^"]*)"/g))
      expect(paths.has(to), `${p.path} to ${to}`).toBe(true)
})
