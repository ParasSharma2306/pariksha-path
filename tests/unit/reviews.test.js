import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, test } from 'vitest'
import { faults, print, readReviews, setReviews, tally } from '../../scripts/reviews.js'

const card = { id: '10-041.card-1', front: 'a', back: 'b' }
const file = (reviewer, x = {}) => ({
  format: 'pariksha-review',
  version: 1,
  reviewer,
  date: '2026-12-23',
  approved: [],
  reports: [],
  ...x,
})

test('one person counts once, however they write their name', () => {
  const t = tally([file('asha', { approved: [card] }), file('Asha', { approved: [card] })])
  expect(t.names(card)).toHaveLength(1)
  expect(tally([file('asha', { approved: [card] }), file('ravi', { approved: [card] })]).names(card)).toEqual([
    'asha',
    'ravi',
  ])
  expect(t.names({ ...card, reviewers: ['ASHA', 'ravi'] })).toHaveLength(2)
})
test('an approval stops counting when the card changes', () => {
  const t = tally([file('asha', { approved: [card] })])
  expect(t.names({ ...card, back: 'c' })).toEqual([])
  expect(print({ id: 'q', version: 1 })).not.toBe(print({ id: 'q', version: 2 }))
})
test('a report keeps the content hidden until it is changed', () => {
  const t = tally([file('asha', { approved: [card] }), file('ravi', { reports: [{ ...card, note: 'Wrong sign' }] })])
  expect(t.held(card)).toBe(true)
  expect(t.held({ ...card, back: 'c' })).toBe(false)
  expect(
    setReviews([
      file('asha', { approved: [{ id: 'hcf-lcm', version: 1 }, card] }),
      file('ravi', { reports: [{ id: 'hcf-lcm', version: 1, note: 'No' }] }),
    ]),
  ).toEqual({ approved: ['hcf-lcm@1'], held: ['hcf-lcm@1'] })
})
test('a broken file stops the build and says why', () => {
  expect(faults(file('asha', { approved: [card] }))).toEqual([])
  expect(faults({})).toHaveLength(1)
  expect(faults(file('has space'))[0]).toContain('username')
  expect(faults(file('asha', { approved: [{ id: 'x' }] }))[0]).toContain('approved')
  expect(faults(file('asha', { reports: [{ ...card, note: ' ' }] }))[0]).toContain('reports')
  expect(faults(file('asha', { approved: 'all' }))[0]).toContain('list')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reviews-'))
  fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify(file('')))
  expect(() => readReviews(dir)).toThrow('a.json')
  fs.rmSync(dir, { recursive: true })
})
test('the files in this project can be read', () => expect(readReviews()).toBeInstanceOf(Array))
