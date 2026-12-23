import { deflateSync } from 'node:zlib'
import { expect, test } from 'vitest'
import { ABILITIES } from '../../src/ai/abilities'
import { build } from '../../src/ai/call'
import { toMark, toRead } from '../../src/ai/estimate'
import { giveUp, markTest, onePoint } from '../../src/ai/mark-test'
import {
  acceptQuestions,
  fitPoints,
  hasScheme,
  listQuestions,
  planPoints,
  toConfirm,
  wrongWith,
} from '../../src/ai/own-paper'
import { lookAtPDF } from '../../src/ai/pdf'
import { provider, PROVIDERS } from '../../src/ai/providers'
import { readPages, stitch, toCheck } from '../../src/ai/read-pages'
import { forBackup, readTest } from '../../src/storage/tests'
import { fakeModel, jobFrom } from '../fake-model'
import { makePDF } from '../photos'

const page = (id, role, x = {}) => ({ id, file: `${id}.jpg`, w: 9, h: 9, edit: 0, state: 'new', role, ...x })
const pdf = (id, role, count, x = {}) => page(id, role, { file: `${id}.pdf`, pdf: true, count, title: id, ...x })
const ask = (number, text, marks = 0, x = {}) => ({ number, text, marks, continues: false, chapter: '', ...x })
const key = (number, points, x = {}) => ({
  number,
  continues: false,
  points: points.map(([text, marks]) => ({ text, marks, diagram: false })),
  ...x,
})
const wrote = (question, text, x = {}) => ({ question, text, continues: false, drawing: '', ...x })
const doc = (pages, x = {}) => ({
  v: 1,
  id: 'paper-one',
  own: true,
  at: 1,
  stage: 'photos',
  subject: 'Mathematics',
  cls: 10,
  chapters: [
    { id: 'a', name: 'Real Numbers' },
    { id: 'b', name: 'Polynomials' },
  ],
  slots: [],
  questions: [],
  answers: {},
  marks: {},
  used: { requests: 0, dollars: 0 },
  pages,
  ...x,
})
function box(d, model) {
  const b = { doc: d }
  b.job = {
    doc: () => b.doc,
    change: (f) => (b.doc = f(b.doc)),
    picture: async (id) => `data-${id}`,
    ask: model.ask,
    able: ABILITIES.anthropic,
  }
  return b
}

test('pages of a PDF are counted, also in newer files, and bad files are named', async () => {
  const count = (x) => lookAtPDF(new Uint8Array(x.buffer))
  expect(await count(makePDF(1))).toEqual({ count: 1 })
  expect(await count(makePDF(23))).toEqual({ count: 23 })
  expect(await count(makePDF(2, { locked: true }))).toEqual({ problem: 'locked' })
  expect(await count({ buffer: Buffer.from('hello') })).toEqual({ problem: 'pdf' })
  const packed = deflateSync(Buffer.from('2 0 << /Type /Pages /Kids [3 0 R] /Count 7 >>')),
    file = Buffer.concat([
      Buffer.from(`%PDF-1.7\n1 0 obj << /Type /ObjStm /N 1 /Length ${packed.length} >> stream\n`),
      packed,
      Buffer.from('\nendstream endobj'),
    ])
  expect(await count({ buffer: file })).toEqual({ count: 7 })
})
test('each company gets a PDF in its own form, and one that reads only text gets neither', () => {
  const images = [
    { label: 'PDF:', data: 'UERG', pdf: true },
    { label: 'Page 2:', data: 'SlBH' },
  ]
  for (const p of PROVIDERS.filter((x) => ABILITIES[x.id].images)) {
    const { body } = build(p, 'key', { system: 's', text: 'the text', max: 100, images }).init
    expect(jobFrom(p.id, body).images).toEqual(['UERG', 'SlBH'])
    expect(body.match(/application\/pdf/g)).toHaveLength(1)
    expect(body.match(/image\/jpeg/g)).toHaveLength(1)
  }
  expect(ABILITIES.groq.images).toBe(false)
})
test('photos of one kind go together, a PDF goes a few pages at a time, and answers are not sent with the paper', async () => {
  const model = fakeModel({
      paper: Array.from({ length: 6 }, (_, i) => ({
        parts: [ask(String(i + 1), `Find ${i} + 1`, 2)],
        rules: `r${i + 1}`,
      })),
      pages: [{}, { parts: [wrote('1', 'one')] }, { parts: [wrote('2', 'two')] }],
    }),
    b = box(doc([pdf('q', 'question', 6), page('x', 'answer'), page('y', 'answer')]), model)
  expect(toRead(provider('anthropic'), b.doc.pages).requests).toBe(3)
  expect(await readPages(b.job)).toBe(null)
  expect(model.calls.map((c) => [c.kind, c.images.length])).toEqual([
    ['paper', 1],
    ['paper', 1],
    ['read', 2],
  ])
  expect(model.calls[0].text).toContain('Copy out pages 1, 2, 3 and 4 of the PDF, and no other page.')
  // The rules on page 1 are there when later pages are read.
  expect(model.calls[1].text).toMatch(/<rules>\nr1\nr2/)
  expect(model.calls[2].text).toBe('Copy out pages 2 and 3.')
  expect(b.doc.pages.map((p) => [p.state, p.parts.length])).toEqual([
    ['done', 6],
    ['done', 1],
    ['done', 1],
  ])
})
test('a PDF page that cannot be read is reported, and the rest is kept', async () => {
  const model = fakeModel({
      paper: [{ parts: [ask('1', 'One', 1)] }, { readable: false, parts: [ask('2', 'a guess', 1)] }],
    }),
    b = box(doc([pdf('q', 'question', 2)]), model)
  await readPages(b.job)
  expect(b.doc.pages[0]).toMatchObject({ state: 'done', missed: [2] })
  expect(JSON.stringify(b.doc)).not.toContain('a guess')
})

test('questions run over pages, get their own number, and never get marks that were not printed', () => {
  const d = doc([
    page('p', 'question', {
      state: 'done',
      parts: [
        ask('Q.1', 'First', 1, { chapter: 'c2' }),
        ask('2', 'Second starts'),
        ask('', 'and ends', 3, { continues: true }),
      ],
    }),
    page('r', 'question', {
      state: 'done',
      parts: [ask('', 'on a new page', 0, { continues: true }), ask('1', 'Section B', 2.3), ask('7', '', 1)],
    }),
    page('s', 'scheme', { state: 'done', parts: [key('1', [['Says first', 1]]), key('2', [['Half', 1.5]])] }),
    page('t', 'scheme', { state: 'done', parts: [key('', [['Rest', 1.5]], { continues: true })] }),
    page('u', 'answer', { state: 'done', parts: [wrote('1', 'x')] }),
  ])
  expect(listQuestions(d)).toMatchObject([
    { n: 1, question: 'First', marks: 1, chapter: 'b', points: [{ text: 'Says first', marks: 1 }] },
    { n: 2, question: 'Second starts\nand ends\non a new page', marks: 3, points: [{ marks: 1.5 }, { text: 'Rest' }] },
    // The second "1" gets a free number and no points, because the scheme's 1 is the first one.
    { n: 3, question: 'Section B', marks: null, points: [], twice: true },
  ])
})
test('points that do not add up become one point worth the full marks', () => {
  const p = [
    { text: 'a', marks: 1 },
    { text: 'b', marks: 2 },
  ]
  expect(fitPoints(p, 3)).toBe(p)
  expect(fitPoints(p, 2)).toEqual([{ text: 'a\nb', marks: 2 }])
  expect(fitPoints([{ text: 'a', marks: 0 }], 1)).toEqual([{ text: 'a', marks: 1 }])
  expect(fitPoints([], 1)).toEqual([])
})
test('nothing goes on until every question has text, its own number and marks', () => {
  const q = (n, marks = 1, question = 'x') => ({ n, marks, question, chapter: '', points: [] })
  expect(wrongWith([])).toMatch('at least one')
  expect(wrongWith([q(1), q(1)])).toBe('Two questions have the number 1.')
  expect(wrongWith([q(1, null), q(2), q(3, 0)])).toBe('Add the maximum marks for question 1, 3.')
  expect(wrongWith([q(1, 1, ' ')])).toMatch('no text')
  expect(wrongWith([q(1), q(2, 2.5)])).toBe(null)
})
test('corrections stay when the pages are the same, and a scheme added later only brings its points', () => {
  const paper = page('p', 'question', { state: 'done', parts: [ask('1', 'Read wrongly', 1)] }),
    first = toConfirm(doc([paper])),
    fixed = { ...first, asked: [{ ...first.asked[0], question: 'Fixed', marks: 2 }] },
    scheme = page('s', 'scheme', { state: 'done', parts: [key('1', [['The point', 2]])] })
  expect(first.stage).toBe('confirm')
  expect(toConfirm(fixed).asked).toEqual(fixed.asked)
  const more = toConfirm({ ...fixed, pages: [paper, scheme] })
  expect(more.asked).toMatchObject([{ question: 'Fixed', marks: 2, points: [{ text: 'The point' }] }])
  expect(toConfirm({ ...more, pages: [paper] }).asked[0]).toMatchObject({ question: 'Fixed', points: [] })
  // A new photo of the questions is read afresh.
  expect(toConfirm({ ...fixed, pages: [{ ...paper, edit: 1 }] }).asked[0].question).toBe('Read wrongly')
})
test('without a scheme, points are written before marking and never see the answer', async () => {
  const model = fakeModel(),
    asked = [
      { n: 1, question: 'Find 10 + 9', marks: 3, chapter: 'a', points: [] },
      { n: 2, question: 'Find 11 + 9', marks: 2, chapter: '', points: [{ text: 'States the sum 20', marks: 2 }] },
      { n: 3, question: 'Find 12 + 9', marks: 1, chapter: '', points: [] },
    ],
    ready = acceptQuestions(doc([], { asked })),
    b = box({ ...ready, answers: { 1: { text: 'My sum is 19' }, 2: { text: 'It is 20' } } }, model)
  expect(hasScheme(ready)).toBe(true)
  expect(toMark(provider('anthropic'), b.doc.questions, b.doc.answers).requests).toBe(2)
  expect(await planPoints(b.job)).toBe(null)
  expect(model.calls).toHaveLength(1)
  expect(model.calls[0].text).toContain('Find 10 + 9')
  expect(JSON.stringify(model.calls)).not.toMatch(/My sum is|Find 11|Find 12/)
  expect(b.doc.questions[0]).toMatchObject({ drafted: true, points: [{ marks: 3 }] })
  b.doc = onePoint(b.doc)
  expect(await markTest(b.job)).toBe(null)
  expect(Object.values(b.doc.marks).map((m) => m.points.map((p) => p.got))).toEqual([[3], [2], [0]])
  // Only what a scheme says counts as a scheme.
  expect(hasScheme({ questions: b.doc.questions.filter((q) => q.n !== 2) })).toBe(false)
})
test('if points cannot be written the student can still give marks', async () => {
  const model = fakeModel({ twist: () => ({ problem: 'shape' }) }),
    b = box(
      acceptQuestions(doc([], { asked: [{ n: 1, question: 'Find 1 + 1', marks: 4, chapter: '', points: [] }] })),
      model,
    )
  b.doc.answers = { 1: { text: 'It is 2' } }
  expect(await planPoints(b.job)).toBe('shape')
  const d = giveUp(b.doc)
  expect(d.questions[0].points).toEqual([{ text: 'The full answer', marks: 4 }])
  expect(d.marks[1]).toMatchObject({ unmarked: true, points: [{ got: 0 }] })
})

test('a photo added to one question answers that question, unless another number is written on it', () => {
  const questions = [1, 2, 3].map((n) => ({ n, marks: 1, points: [] })),
    a = (id, parts, x) => ({ id, state: 'done', parts, ...x }),
    { answers, loose } = stitch(
      [
        a('x', [wrote('', 'no number'), wrote('3', 'numbered')], { q: 2 }),
        a('y', [wrote('', 'carries on', { continues: true })], { q: 1 }),
        a('z', [wrote('', 'nobody knows')]),
      ],
      questions,
    )
  expect([1, 2, 3].map((n) => answers[n].text)).toEqual(['carries on', 'no number', 'numbered'])
  expect(loose).toHaveLength(1)
})
test('only answer pages become answers, and their page numbers are their own', () => {
  const d = toCheck(
    doc(
      [
        page('p', 'question', { state: 'done', parts: [ask('1', 'Not an answer', 1)] }),
        page('u', 'answer', { state: 'done', parts: [wrote('1', 'mine')] }),
      ],
      { questions: [{ n: 1, marks: 1, points: [], question: '', chapter: '', answer: '' }] },
    ),
  )
  expect(d.sheet.answers[1]).toMatchObject({ text: 'mine', pages: [1] })
})
test('a backup keeps the confirmed questions and has no pages, and damaged lists are dropped', () => {
  const asked = [{ n: 1, question: 'Q', marks: null, chapter: '', points: [] }],
    b = forBackup(doc([page('p', 'question')], { stage: 'confirm', asked, from: { question: 'p' } }))
  expect(b).toMatchObject({ stage: 'gather', asked })
  expect(JSON.stringify(b)).not.toMatch(/\.jpg|"from"/)
  expect(readTest(b)).toMatchObject({ stage: 'gather', pages: [], asked })
  expect(readTest({ ...b, asked: [{ n: 'x' }] }).asked).toEqual([])
  // After a restore, the questions are still there when only answers are added again.
  const back = readTest(b)
  expect(toConfirm({ ...back, pages: [page('u', 'answer', { state: 'done', parts: [] })] }).asked).toEqual(asked)
})
