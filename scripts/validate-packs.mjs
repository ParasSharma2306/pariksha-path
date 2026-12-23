// Validates every pack, exam file and question set. Run with --update-ids after adding new ids.
import fs from 'node:fs'
import path from 'node:path'
import Ajv from 'ajv'
import { print, readReviews } from './reviews.js'

const root = path.resolve(import.meta.dirname, '..')
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'))
const ajv = new Ajv({ allErrors: true, allowUnionTypes: true, strictTypes: false })
const checkPack = ajv.compile(read('schema/pack.schema.json'))
const checkQuestions = ajv.compile(read('schema/questions.schema.json'))
const errors = []
const fail = (where, msg) => errors.push(`${where}: ${msg}`)
const todo = fs.existsSync(path.join(root, 'TODO.md')) ? fs.readFileSync(path.join(root, 'TODO.md'), 'utf8') : ''
const ids = []
const packs = new Map()

for (const session of fs.readdirSync(path.join(root, 'packs'))) {
  for (const file of fs.readdirSync(path.join(root, 'packs', session)).sort()) {
    const where = `packs/${session}/${file}`
    const p = read(where)
    if (!checkPack(p)) {
      for (const e of checkPack.errors) fail(where, `${e.instancePath} ${e.message}`)
      continue
    }
    if (`${p.id}.json` !== file) fail(where, 'file name must match the pack id')
    if (packs.has(p.id)) fail(where, 'duplicate pack id')
    packs.set(p.id, p)
    if (p.code && p.id !== `${p.class}-${p.code}`) fail(where, 'id must be class-code')
    const groups = new Set(p.weightGroups.map((g) => g.id))
    const sum = p.weightGroups.reduce((a, g) => a + (g.marks ?? NaN), 0)
    if (!Number.isNaN(sum) && sum !== p.theory.marks)
      fail(where, `group marks add up to ${sum}, theory is ${p.theory.marks}`)
    const used = new Set()
    const chapterIds = new Set()
    for (const u of p.units) {
      if (u.weightGroup !== null && !groups.has(u.weightGroup))
        fail(where, `unit ${u.id} uses unknown group ${u.weightGroup}`)
      used.add(u.weightGroup)
      for (const c of u.chapters) {
        if (chapterIds.has(c.id)) fail(where, `duplicate chapter ${c.id}`)
        if (!c.id.startsWith(`${p.id}.`)) fail(where, `chapter ${c.id} must start with the pack id`)
        chapterIds.add(c.id)
        ids.push(c.id)
      }
    }
    for (const g of groups) if (!used.has(g)) fail(where, `group ${g} has no unit`)
    for (const c of p.cards) if (!chapterIds.has(c.chapterId)) fail(where, `card ${c.id} has unknown chapter`)
    const past = (p.past ?? []).map((x) => `${x.year} ${x.kind}`)
    if (new Set(past).size !== past.length) fail(where, 'the same past paper is listed twice')
    for (const x of p.past ?? []) if (!x.url.endsWith(`.${x.file}`)) fail(where, `${x.url} is not a ${x.file} file`)
    const sources = [p.theory, ...p.other, ...p.weightGroups, ...p.units, ...p.checklists].map((x) => x.source)
    for (const s of sources) {
      if (s.status === 'verified' && (!s.url || !s.verifiedOn)) fail(where, 'a verified source needs a url and a date')
      if (s.status === 'unverified' && !todo.includes(`\`${p.id}\``)) {
        fail(where, `unverified data must be listed in TODO.md as \`${p.id}\``)
        break
      }
    }
    for (const x of [p.theory, ...p.weightGroups])
      if (x.marks === null && !todo.includes(`\`${p.id}\``)) {
        fail(where, 'empty marks must be listed in TODO.md')
        break
      }
    if (p.blueprint) {
      const total = p.blueprint.sections.reduce((a, s) => a + s.count * s.marks, 0)
      if (total !== p.theory.marks) fail(where, `blueprint adds up to ${total}`)
    }
  }
}

for (const file of fs.readdirSync(path.join(root, 'exams'))) {
  const e = read(`exams/${file}`)
  const seen = new Set()
  if (e.papers.length && e.source.status !== 'verified') fail(file, 'exam dates need a verified source')
  if (e.source.status === 'unverified' && !todo.includes(`\`${e.id}\``))
    fail(file, 'unverified exam file must be listed in TODO.md')
  for (const x of e.papers) {
    const key = `${x.class}-${x.code}`
    if (seen.has(key)) fail(file, `duplicate ${key}`)
    seen.add(key)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date) || new Date(`${x.date}T00:00Z`).toISOString().slice(0, 10) !== x.date)
      fail(file, `bad date ${x.date}`)
    if (new Date(`${x.date}T00:00Z`).getUTCDay() === 0) fail(file, `${key} falls on a Sunday`)
    if (!(x.minutes > 0)) fail(file, `${key} has no duration`)
  }
}

for (const file of fs.readdirSync(path.join(root, 'questions')).filter((f) => f.endsWith('.json'))) {
  const list = read(`questions/${file}`)
  if (!checkQuestions(list)) {
    for (const e of checkQuestions.errors) fail(file, `${e.instancePath} ${e.message}`)
    continue
  }
  const pack = packs.get(file.replace('.json', ''))
  if (!pack) {
    fail(file, 'no pack with this id')
    continue
  }
  const chapters = new Set(pack.units.flatMap((u) => u.chapters.map((c) => c.id)))
  const seen = new Set()
  for (const q of list) {
    if (seen.has(q.id)) fail(file, `duplicate question ${q.id}`)
    seen.add(q.id)
    if (!chapters.has(q.chapterId)) fail(file, `${q.id} has unknown chapter`)
    if (q.steps.reduce((a, s) => a + s.marks, 0) !== q.marks) fail(file, `${q.id}: step marks do not add up`)
    if (q.type === 'mcq' && !q.distractors) fail(file, `${q.id}: an MCQ needs three distractors`)
    if (q.distractors?.includes(q.answer)) fail(file, `${q.id}: a distractor equals the answer`)
    if (q.reviewers.includes(q.author)) fail(file, `${q.id}: the author cannot review their own question`)
  }
}

// Student progress is keyed by chapter id, so an id may never disappear.
const lockPath = path.join(root, 'schema/ids.lock.json')
const locked = fs.existsSync(lockPath) ? JSON.parse(fs.readFileSync(lockPath, 'utf8')) : []
for (const id of locked) if (!ids.includes(id)) fail('schema/ids.lock.json', `chapter id ${id} was removed or renamed`)
const fresh = ids.filter((id) => !locked.includes(id))
if (process.argv.includes('--update-ids'))
  fs.writeFileSync(lockPath, JSON.stringify([...locked, ...fresh].sort(), null, 1) + '\n')
else if (fresh.length) fail('schema/ids.lock.json', `${fresh.length} new ids. Run: npm run validate -- --update-ids`)

// Reviews that people sent. An old one is not a mistake: it only stops counting.
let reviews = []
try {
  reviews = readReviews()
} catch (e) {
  fail('reviews', e.message)
}
const now = new Set()
for (const p of packs.values()) for (const c of p.cards) now.add(print(c))
const cardsIn = (list) => list.filter((x) => x.front !== undefined)
const old = reviews.flatMap((r) => cardsIn([...r.approved, ...r.reports])).filter((x) => !now.has(print(x)))
const open = reviews.flatMap((r) => r.reports.map((x) => ({ ...x, by: r.reviewer })))

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`${packs.size} packs, ${ids.length} chapters: all valid`)
if (reviews.length) {
  console.log(`${reviews.length} review files, ${open.length} reports`)
  for (const x of open) console.log(`  ${x.id} (${x.by}): ${x.note}`)
  if (old.length) console.log(`${old.length} reviews are for cards that have changed since, so they do not count.`)
}
