import fs from 'node:fs'
import { expect, test } from 'vitest'

const read = (id) => JSON.parse(fs.readFileSync(new URL(`../../packs/2026-27/${id}.json`, import.meta.url), 'utf8'))
const exams = JSON.parse(fs.readFileSync(new URL('../../exams/2027-main.json', import.meta.url), 'utf8')).papers

// Theory and practical marks as printed in CBSE's 2026-27 documents.
test.each([
  ['9-402', 50],
  ['10-402', 50],
  ['9-417', 50],
  ['10-417', 50],
  ['9-165', 50],
  ['10-165', 50],
  ['11-065', 70],
  ['12-065', 70],
  ['11-802', 60],
  ['12-802', 60],
  ['11-843', 50],
  ['12-843', 50],
])('%s has %i theory marks out of 100', (id, theory) => {
  const p = read(id)
  expect(p.theory.marks).toBe(theory)
  expect(p.weightGroups.reduce((a, g) => a + g.marks, 0)).toBe(theory)
  expect(theory + p.other.reduce((a, o) => a + o.marks, 0)).toBe(100)
  expect(p.theory.source.url).toMatch(/^https:\/\/cbseacademic\.nic\.in\/web_material\/Curriculum(Main)?27\//)
  // The marks in each checklist add up to the practical and project marks.
  const listed = p.checklists.flatMap((c) => c.items).map((i) => Number(/\((\d+) marks\)$/.exec(i.text)[1]))
  expect(listed.reduce((a, b) => a + b, 0)).toBe(100 - theory)
  const paper = exams.find((e) => `${e.class}-${e.code}` === id)
  if (paper) expect(p.theory.minutes).toBe(paper.minutes)
})
test('units tested only in the practical carry no written marks', () => {
  for (const id of ['10-417', '12-843'])
    for (const u of read(id).units.filter((x) => x.weightGroup === null))
      expect(u.chapters.every((c) => c.assessed === 'none')).toBe(true)
})
