import { DIFFICULTIES } from './constants'
import { childSeed, rng } from './rng'
import { findGenerator, generatorsFor, make } from '../generators'
import { MARKS } from '../generators/kit'

const LETTER = { easy: 'e', moderate: 'm', difficult: 'd', boss: 'b' }
const LEVEL = Object.fromEntries(Object.entries(LETTER).map(([k, v]) => [v, k]))

/** Question number `i` of a paper. The seed and option order depend only on the paper seed and `i`. */
export function fromGenerator(g, v, d, seed, i, chapterId) {
  const s = childSeed(seed, i),
    q = make(g, v, s, d)
  return q && fromRef({ g, v, s, d }, chapterId)
}
export function fromRef(ref, chapterId) {
  const q = make(ref.g, ref.v, ref.s, ref.d)
  if (!q) return null
  return {
    key: `${ref.g}@${ref.v}/${ref.d}/${ref.s}`,
    ref,
    chapterId: chapterId ?? findGenerator(ref.g, ref.v).chapters[0],
    difficulty: ref.d,
    marks: q.marks,
    question: q.question,
    answer: q.answer,
    steps: q.steps,
    ...(q.distractors ? { options: rng(ref.s ^ 0x5bd1e995).shuffle([q.answer, ...q.distractors]) } : {}),
  }
}
const fromWritten = (q, seed, i) => ({
  key: `${q.id}@${q.version}`,
  writtenId: q.id,
  chapterId: q.chapterId,
  difficulty: q.difficulty,
  marks: q.marks,
  question: q.question,
  answer: q.answer,
  steps: q.steps,
  ...(q.distractors ? { options: rng(childSeed(seed, i)).shuffle([q.answer, ...q.distractors]) } : {}),
})

export function sources(pack, chapterIds) {
  const gens = generatorsFor(chapterIds).flatMap((g) =>
    g.levels.map((d) => ({
      marks: MARKS[d],
      difficulty: d,
      id: g.id,
      at: (seed, i) =>
        fromGenerator(
          g.id,
          g.version,
          d,
          seed,
          i,
          g.chapters.find((c) => chapterIds.includes(c)),
        ),
    })),
  )
  const written = (pack?.questions ?? [])
    .filter((q) => chapterIds.includes(q.chapterId))
    .map((q) => ({ marks: q.marks, difficulty: q.difficulty, id: q.id, at: (seed, i) => fromWritten(q, seed, i) }))
  return [...gens, ...written]
}

const reachable = (coins, total) => {
  const ok = [true]
  for (let t = 1; t <= total; t++) ok[t] = coins.some((c) => c <= t && ok[t - c])
  return ok
}

/**
 * Picks questions whose marks add up to exactly `total`.
 * If the chosen difficulties cannot reach it, the fewest marks possible come from other levels.
 */
export function choose(all, levels, total, seed) {
  const r = rng(seed ^ 0x9e3779b9)
  const wanted = all.filter((s) => levels.includes(s.difficulty)),
    others = all.filter((s) => !levels.includes(s.difficulty))
  const coinsOf = (l) => [...new Set(l.map((s) => s.marks))]
  const main = reachable(coinsOf(wanted), total),
    extra = reachable(coinsOf(others), total)
  let fill = -1
  for (let f = 0; f <= total; f++)
    if (extra[f] && main[total - f]) {
      fill = f
      break
    }
  if (fill < 0 || !all.length || total < 1) return null
  const used = new Map()
  const draw = (pool, amount) => {
    const ok = reachable(coinsOf(pool), amount),
      out = []
    for (let left = amount; left > 0;) {
      const coin = r.pick(coinsOf(pool).filter((c) => c <= left && ok[left - c]))
      const fits = r
        .shuffle(pool.filter((s) => s.marks === coin))
        .sort((a, b) => (used.get(a.id) ?? 0) - (used.get(b.id) ?? 0))
      const s = fits[0]
      used.set(s.id, (used.get(s.id) ?? 0) + 1)
      out.push(s)
      left -= coin
    }
    return out
  }
  const list = [...draw(others, fill), ...draw(wanted, total - fill)]
  return {
    list: list.sort((a, b) => DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty)),
    filled: fill > 0,
  }
}

const repeats = (qs) => qs.length - new Set(qs.map((q) => q.question)).size
/** Tries a few seeds and keeps the paper with the fewest repeated questions. Written questions never repeat. */
function leastRepeated(seed, build) {
  let best = null
  for (let k = 0; k < 25 && best?.again !== 0; k++) {
    const s = k ? childSeed(seed, 1000 + k) : seed,
      got = build(s)
    if (!got) continue
    const written = got.questions.filter((q) => q.writtenId),
      again = repeats(got.questions)
    if (new Set(written.map((q) => q.key)).size === written.length && (!best || again < best.again))
      best = { seed: s, again, ...got }
  }
  return best
}
export function buildPaper(o) {
  const all = sources(o.pack, o.chapterIds)
  const best = leastRepeated(o.seed, (seed) => {
    const picked = choose(all, o.levels, o.total, seed)
    const questions = picked?.list.map((s, i) => s.at(seed, i)).filter((q) => !!q) ?? []
    return picked && questions.reduce((a, q) => a + q.marks, 0) === o.total
      ? { questions, filled: picked.filled }
      : null
  })
  if (!best) return null
  return {
    title: o.title,
    seed: best.seed,
    questions: best.questions,
    total: o.total,
    minutes: o.timed ? paperMinutes(o.pack, o.total) : null,
    code: encodeChallenge(best.seed, best.questions),
    ...(best.filled ? { note: 'Some questions are from another difficulty, to reach your exact total.' } : {}),
  }
}
export const paperMinutes = (pack, total) =>
  Math.max(5, Math.round((total * (pack?.theory.minutes ?? 180)) / (pack?.theory.marks ?? 80)))

/** A section can be offered only when reviewed sources of the right type and marks exist. */
export function sectionSources(pack, s) {
  const ids = pack.units.flatMap((u) => u.chapters.filter((c) => c.assessed !== 'none').map((c) => c.id))
  const level = { mcq: 'easy', 'very-short': 'moderate', short: 'difficult', long: 'boss' }
  const written = new Set(pack.questions.filter((q) => q.type === s.type && q.marks === s.marks).map((q) => q.id))
  return sources(pack, ids).filter(
    (x) =>
      x.marks === s.marks &&
      (written.has(x.id) || (x.difficulty === level[s.type] && !pack.questions.some((q) => q.id === x.id))),
  )
}
export function buildSections(pack, sections, seed, title) {
  const pools = sections.map((s) => sectionSources(pack, s))
  if (!sections.length || pools.some((p) => !p.length)) return null
  const best = leastRepeated(seed, (sd) => {
    const r = rng(sd ^ 0x9e3779b9),
      questions = []
    for (const [n, s] of sections.entries()) {
      let bag = []
      for (let k = 0; k < s.count; k++) {
        if (!bag.length) bag = r.shuffle(pools[n])
        const q = bag.pop().at(sd, questions.length)
        if (!q) return null
        questions.push(q)
      }
    }
    return { questions }
  })
  const total = sections.reduce((a, s) => a + s.count * s.marks, 0)
  if (!best || best.questions.reduce((a, q) => a + q.marks, 0) !== total) return null
  return {
    title,
    seed: best.seed,
    questions: best.questions,
    total,
    minutes: paperMinutes(pack, total),
    code: encodeChallenge(best.seed, best.questions),
  }
}

/* Challenge links: format 1 is `1~seed~generator.version.level~...` and must stay readable forever. */
export function encodeChallenge(seed, qs) {
  if (!qs.length || qs.some((q) => !q.ref)) return null
  return ['1', seed.toString(36), ...qs.map((q) => `${q.ref.g}.${q.ref.v}.${LETTER[q.difficulty]}`)].join('~')
}
export function decodeChallenge(raw) {
  const m = /^c=([a-z0-9.~-]+)$/.exec(raw)
  if (!m || raw.length > 8000) return null
  const [format, seedText, ...items] = m[1].split('~')
  const seed = parseInt(seedText ?? '', 36)
  if (format !== '1' || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !items.length || items.length > 100)
    return null
  const questions = items.map((x, i) => {
    const p = /^([a-z0-9-]+)\.(\d+)\.([emdb])$/.exec(x)
    return p ? fromGenerator(p[1], Number(p[2]), LEVEL[p[3]], seed, i) : null
  })
  if (questions.some((q) => !q)) return null
  const list = questions,
    total = list.reduce((a, q) => a + q.marks, 0)
  return { title: 'Challenge paper', seed, questions: list, total, minutes: null, code: m[1] }
}
