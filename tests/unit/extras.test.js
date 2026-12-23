import { expect, test } from 'vitest'
import { calendar } from '../../src/engine/calendar'
import { eve } from '../../src/engine/eve'
import { shareData } from '../../src/engine/share'
import { answerReview } from '../../src/engine/revision'
import { buildSubject } from '../../src/engine/subject'
import { emptyState } from '../../src/storage/migrate'
import { buildPack } from '../../scripts/vite-packs.js'

const now = new Date('2026-12-23T06:00:00.123Z'),
  day = '2027-02-15'
/** A small reader of calendar files, written apart from the code that makes them. */
function read(ics) {
  expect(ics.endsWith('\r\n')).toBe(true)
  expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/)
  for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
  const lines = ics.replaceAll('\r\n ', '').trimEnd().split('\r\n')
  expect([lines[0], lines.at(-1)]).toEqual(['BEGIN:VCALENDAR', 'END:VCALENDAR'])
  const out = []
  let at = null,
    alarm = false
  for (const l of lines) {
    const i = l.indexOf(':'),
      [k, v] = [l.slice(0, i), l.slice(i + 1)]
    if (l === 'BEGIN:VEVENT') out.push((at = {}))
    else if (l === 'BEGIN:VALARM') alarm = true
    else if (l === 'END:VALARM') alarm = false
    else if (at && !alarm) at[k] = v.replace(/\\([\\;,n])/g, (_, c) => (c === 'n' ? '\n' : c))
  }
  return out
}

test('exams and tasks go into a calendar file, and strange text cannot break it', () => {
  const nasty = 'Read; “Poem”, a\\b\nEND:VEVENT\u0007 भौतिक विज्ञान '.repeat(6)
  const list = read(
    calendar({
      now,
      exams: [
        { id: '12-042', name: 'Physics', date: '2027-02-16', start: '10:30', minutes: 180 },
        { id: 'x', name: 'Late', date: '2026-12-31', start: '23:00', minutes: 90 },
      ],
      tasks: [{ id: 't1', title: nasty, date: '2026-12-31', minutes: 45 }],
    }),
  )
  expect(list).toHaveLength(3)
  expect(list[0]).toMatchObject({
    UID: 'exam-12-042@pariksha-path',
    DTSTAMP: '20261223T060000Z',
    DTSTART: '20270216T103000',
    DTEND: '20270216T133000',
    SUMMARY: 'Physics exam',
  })
  expect(list[1].DTEND).toBe('20270101T003000')
  expect(list[2].SUMMARY).toBe(`${nasty.replace(/\u0007/g, ' ')} (45 min)`)
  expect([list[2]['DTSTART;VALUE=DATE'], list[2]['DTEND;VALUE=DATE']]).toEqual(['20261231', '20270101'])
})

const state = { ...emptyState(), profile: { ...emptyState().profile, class: 12, subjects: ['12-042'] } }
const pack = buildPack('12-042.json', true)
const [c1, c2, c3] = pack.units.flatMap((u) => u.chapters).filter((c) => c.assessed !== 'none')

test('the night before: weak chapters first, mistakes by marks, and what is due by the exam', () => {
  const s = {
    ...state,
    chapters: {
      [c1.id]: { study: day },
      [c2.id]: { study: day, pyq: day, rev: day, conf: 3 },
      [c3.id]: { study: '2027-01-01', pyq: '2027-01-01', rev: '2027-01-01', conf: 3 },
    },
    mistakes: [
      { id: 'a', subjectId: '12-042', chapterId: c1.id, marks: 1, reason: 'silly', date: day, note: '' },
      { id: 'b', subjectId: '12-042', marks: 3, reason: 'units', date: day, note: '' },
      { id: 'c', subjectId: '12-041', marks: 5, reason: 'units', date: day, note: '' },
    ],
    reviews: [
      { id: 'r1', subjectId: '12-042', chapterId: c1.id, due: '2027-02-16', missedOn: day, stage: 0, label: 'x' },
      { id: 'r2', subjectId: '12-042', chapterId: c1.id, due: '2027-02-17', missedOn: day, stage: 0, label: 'x' },
      { id: 'r3', subjectId: '12-041', chapterId: c1.id, due: day, missedOn: day, stage: 0, label: 'x' },
    ],
  }
  const e = eve(buildSubject('12-042', pack, s), s, day, '2027-02-16')
  // c2 is solid but was revised today, so its tick stays in view. c3 is solid and is left out.
  expect(e.weak.map((x) => x.id)).toEqual([c1.id, c2.id])
  expect(e.weak[1].today).toBe(true)
  expect(e.mistakes.map((m) => m.id)).toEqual(['b', 'a'])
  expect(e.due.map((r) => r.id)).toEqual(['r1'])
  expect(e.fresh.some((x) => x.id === c1.id)).toBe(false)
  expect(e.fresh.length).toBeGreaterThan(5)
  // With no date, or one that has passed, only what is due now.
  expect(eve(buildSubject('12-042', pack, s), s, day, null).due).toEqual([])
})

test('the progress picture never holds anything the student typed', () => {
  const s = {
    ...state,
    names: { '12-042': 'Asha Rao 98765', mine: 'x' },
    custom: [{ id: 'mine', name: 'Asha’s tuition, Rohini', class: 12 }],
    edits: {
      mine: {
        names: {},
        removed: [],
        units: [{ id: 'u', name: 'Secret' }],
        chapters: [{ id: 'k', unitId: 'u', name: 'Secret' }],
      },
    },
    chapters: { k: { study: day, pyq: day, rev: day, conf: 3 } },
    activity: { [day]: 2 },
    sessions: [{ id: '1', date: day, minutes: 95 }],
    mocks: [{ id: 'm', subjectId: '12-042', got: 10, max: 70, date: day }],
  }
  const d = shareData([buildSubject('12-042', pack, s), buildSubject('mine', null, s)], s, day)
  expect(JSON.stringify(d)).not.toMatch(/Asha|Secret|98765|Rohini|2027|12/)
  expect(d).toMatchObject({ covered: 0.5, solid: 1, streak: 1, hours: 2 })
  expect(d.subjects).toEqual([
    { name: 'Other subject', value: 1 },
    { name: pack.short, value: 0 },
  ])
  expect(shareData([], s, day).covered).toBe(0)
})

test('a question answered the night before does not come back on the exam day', () => {
  const r = { id: 'r', stage: 0, due: day }
  expect(answerReview(r, true, day, '2027-02-16')).toBeNull()
  expect(answerReview(r, false, day, '2027-02-16').due).toBe('2027-02-16')
  expect(answerReview(r, true, day, '2027-02-17').due).toBe('2027-02-16')
  expect(answerReview(r, true, day, '2027-01-01').due).toBe('2027-02-18')
})
