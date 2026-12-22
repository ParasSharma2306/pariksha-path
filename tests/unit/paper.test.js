import { expect, test, vi } from 'vitest'
import { DIFFICULTIES } from '../../src/engine/constants'
import { buildPack } from '../../scripts/vite-packs.js'

vi.stubGlobal('__SHOW_UNREVIEWED__', true)
const load = (id) => buildPack(`${id}.json`, true)
const paper = await import('../../src/engine/paper')

const ids = (p) => p.units.flatMap((u) => u.chapters.map((c) => c.id))
test('totals match exactly for every total, difficulty mix and many seeds', () => {
  const p = load('10-041')
  const mixes = [['easy'], ['moderate'], ['difficult'], ['boss'], ['moderate', 'boss'], [...DIFFICULTIES]]
  for (let total = 1; total <= 80; total++)
    for (const levels of mixes)
      for (const seed of [1, 99, 4e9]) {
        const got = paper.buildPaper({ title: 't', pack: p, chapterIds: ids(p), levels, total, seed, timed: true })
        expect(
          got?.questions.reduce((a, q) => a + q.marks, 0),
          `${total} ${levels}`,
        ).toBe(total)
      }
})
test('says no when a chapter has no questions, and avoids filler when it can', () => {
  const p = load('10-041')
  expect(
    paper.buildPaper({
      title: 't',
      pack: p,
      chapterIds: ['10-041.circles'],
      levels: ['easy'],
      total: 10,
      seed: 1,
      timed: false,
    }),
  ).toBeNull()
  expect(paper.choose(paper.sources(p, ids(p)), ['difficult'], 12, 5)?.filled).toBe(false)
  expect(paper.choose(paper.sources(p, ids(p)), ['difficult'], 13, 5)?.filled).toBe(true)
})
test('a challenge link rebuilds the identical paper', () => {
  for (const seed of [0, 7, 4294967295]) {
    const p = load('12-042'),
      a = paper.buildPaper({
        title: 't',
        pack: p,
        chapterIds: ids(p),
        levels: [...DIFFICULTIES],
        total: 40,
        seed,
        timed: false,
      })
    const b = paper.decodeChallenge(`c=${a.code}`)
    expect(b.questions.map(({ chapterId: _, ...q }) => q)).toEqual(a.questions.map(({ chapterId: _, ...q }) => q))
  }
})
test('a link made in December 2026 still opens the same questions', () => {
  const p = paper.decodeChallenge('c=1~16~hcf-lcm.1.e~quadratic-equations.1.b~electric-charges.1.m')
  expect(p.questions.map((q) => [q.question, q.answer, q.options])).toMatchSnapshot()
})
test('broken links are refused', () => {
  for (const x of [
    '',
    'c=',
    'c=2~1~hcf-lcm.1.e',
    'c=1~zzzzzzzzz~hcf-lcm.1.e',
    'c=1~1~nope.1.e',
    'c=1~1~hcf-lcm.9.e',
    'c=1~1~hcf-lcm.1.x',
    'c=1~1',
    '<script>',
  ])
    expect(paper.decodeChallenge(x), x).toBeNull()
})
test('sections follow the sample paper, and case studies are unavailable without reviewed questions', () => {
  const p = load('10-041'),
    [a, , , , e] = p.blueprint.sections
  const got = paper.buildSections(p, [a], 3, 'Section A')
  expect(got.total).toBe(20)
  expect(got.questions.every((q) => q.options?.length === 4 && q.options.includes(q.answer))).toBe(true)
  expect(paper.sectionSources({ ...p, questions: [] }, e)).toHaveLength(0)
  expect(paper.buildSections({ ...p, questions: [] }, p.blueprint.sections, 3, 'Full')).toBeNull()
})
