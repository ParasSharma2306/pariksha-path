import { DIFFICULTIES, type Difficulty, type Pack, type QuestionRef, type Section, type Step, type WrittenQuestion } from './types'
import { childSeed, rng } from './rng'
import { findGenerator, generatorsFor, make } from '../generators'
import { MARKS, type Generator } from '../generators/kit'

export type Question = {
  key: string; ref?: QuestionRef; writtenId?: string; chapterId: string; difficulty: Difficulty; marks: number
  question: string; answer: string; steps: Step[]; options?: string[]
}
export type Paper = { title: string; seed: number; questions: Question[]; total: number; minutes: number | null; note?: string; code: string | null }

const LETTER: Record<Difficulty, string> = { easy: 'e', moderate: 'm', difficult: 'd', boss: 'b' }
const LEVEL = Object.fromEntries(Object.entries(LETTER).map(([k, v]) => [v, k])) as Record<string, Difficulty>

/** Question number `i` of a paper. The seed and option order depend only on the paper seed and `i`. */
export function fromGenerator(g: string, v: number, d: Difficulty, seed: number, i: number, chapterId?: string): Question | null {
  const s = childSeed(seed, i), q = make(g, v, s, d)
  return q && fromRef({ g, v, s, d }, chapterId)
}
export function fromRef(ref: QuestionRef, chapterId?: string): Question | null {
  const q = make(ref.g, ref.v, ref.s, ref.d)
  if (!q) return null
  return {
    key: `${ref.g}@${ref.v}/${ref.d}/${ref.s}`, ref, chapterId: chapterId ?? findGenerator(ref.g, ref.v)!.chapters[0]!, difficulty: ref.d,
    marks: q.marks, question: q.question, answer: q.answer, steps: q.steps,
    ...(q.distractors ? { options: rng(ref.s ^ 0x5bd1e995).shuffle([q.answer, ...q.distractors]) } : {}),
  }
}
const fromWritten = (q: WrittenQuestion, seed: number, i: number): Question => ({
  key: `${q.id}@${q.version}`, writtenId: q.id, chapterId: q.chapterId, difficulty: q.difficulty, marks: q.marks, question: q.question, answer: q.answer, steps: q.steps,
  ...(q.distractors ? { options: rng(childSeed(seed, i)).shuffle([q.answer, ...q.distractors]) } : {}),
})

type Source = { marks: number; difficulty: Difficulty; id: string; at: (seed: number, i: number) => Question | null }
export function sources(pack: Pack | null, chapterIds: string[]): Source[] {
  const gens = generatorsFor(chapterIds).flatMap((g: Generator) => g.levels.map((d): Source => ({ marks: MARKS[d], difficulty: d, id: g.id, at: (seed, i) => fromGenerator(g.id, g.version, d, seed, i, g.chapters.find((c) => chapterIds.includes(c))) })))
  const written = (pack?.questions ?? []).filter((q) => chapterIds.includes(q.chapterId)).map((q): Source => ({ marks: q.marks, difficulty: q.difficulty, id: q.id, at: (seed, i) => fromWritten(q, seed, i) }))
  return [...gens, ...written]
}

const reachable = (coins: number[], total: number) => { const ok = [true]; for (let t = 1; t <= total; t++) ok[t] = coins.some((c) => c <= t && ok[t - c]); return ok }

/**
 * Picks questions whose marks add up to exactly `total`.
 * If the chosen difficulties cannot reach it, the fewest marks possible come from other levels.
 */
export function choose(all: Source[], levels: Difficulty[], total: number, seed: number): { list: Source[]; filled: boolean } | null {
  const r = rng(seed ^ 0x9e3779b9)
  const wanted = all.filter((s) => levels.includes(s.difficulty)), others = all.filter((s) => !levels.includes(s.difficulty))
  const coinsOf = (l: Source[]) => [...new Set(l.map((s) => s.marks))]
  const main = reachable(coinsOf(wanted), total), extra = reachable(coinsOf(others), total)
  let fill = -1
  for (let f = 0; f <= total; f++) if (extra[f] && main[total - f]) { fill = f; break }
  if (fill < 0 || !all.length || total < 1) return null
  const used = new Map<string, number>()
  const draw = (pool: Source[], amount: number) => {
    const ok = reachable(coinsOf(pool), amount), out: Source[] = []
    for (let left = amount; left > 0;) {
      const coin = r.pick(coinsOf(pool).filter((c) => c <= left && ok[left - c]))
      const fits = r.shuffle(pool.filter((s) => s.marks === coin)).sort((a, b) => (used.get(a.id) ?? 0) - (used.get(b.id) ?? 0))
      const s = fits[0]!
      used.set(s.id, (used.get(s.id) ?? 0) + 1)
      out.push(s); left -= coin
    }
    return out
  }
  const list = [...draw(others, fill), ...draw(wanted, total - fill)]
  return { list: list.sort((a, b) => DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty)), filled: fill > 0 }
}

/** Written questions cannot repeat inside a paper, so drop duplicates by refusing the paper. */
export function buildPaper(o: { title: string; pack: Pack | null; chapterIds: string[]; levels: Difficulty[]; total: number; seed: number; timed: boolean }): Paper | null {
  const picked = choose(sources(o.pack, o.chapterIds), o.levels, o.total, o.seed)
  if (!picked) return null
  const questions = picked.list.map((s, i) => s.at(o.seed, i)).filter((q): q is Question => !!q)
  if (questions.reduce((a, q) => a + q.marks, 0) !== o.total) return null
  return { title: o.title, seed: o.seed, questions, total: o.total, minutes: o.timed ? paperMinutes(o.pack, o.total) : null, code: encodeChallenge(o.seed, questions), ...(picked.filled ? { note: 'Some questions are from another difficulty, to reach your exact total.' } : {}) }
}
export const paperMinutes = (pack: Pack | null, total: number) => Math.max(5, Math.round((total * (pack?.theory.minutes ?? 180)) / (pack?.theory.marks ?? 80)))

/** A section can be offered only when reviewed sources of the right type and marks exist. */
export function sectionSources(pack: Pack, s: Section): Source[] {
  const ids = pack.units.flatMap((u) => u.chapters.filter((c) => c.assessed !== 'none').map((c) => c.id))
  const level: Partial<Record<Section['type'], Difficulty>> = { mcq: 'easy', 'very-short': 'moderate', short: 'difficult', long: 'boss' }
  const written = new Set(pack.questions.filter((q) => q.type === s.type && q.marks === s.marks).map((q) => q.id))
  return sources(pack, ids).filter((x) => x.marks === s.marks && (written.has(x.id) || (x.difficulty === level[s.type] && !pack.questions.some((q) => q.id === x.id))))
}
export function buildSections(pack: Pack, sections: Section[], seed: number, title: string): Paper | null {
  const r = rng(seed ^ 0x9e3779b9), questions: Question[] = []
  for (const s of sections) {
    const pool = sectionSources(pack, s)
    if (!pool.length) return null
    let bag: Source[] = []
    for (let k = 0; k < s.count; k++) { if (!bag.length) bag = r.shuffle(pool); const q = bag.pop()!.at(seed, questions.length); if (!q) return null; questions.push(q) }
  }
  const total = questions.reduce((a, q) => a + q.marks, 0)
  return total === sections.reduce((a, s) => a + s.count * s.marks, 0) ? { title, seed, questions, total, minutes: paperMinutes(pack, total), code: encodeChallenge(seed, questions) } : null
}

/* Challenge links: format 1 is `1~seed~generator.version.level~...` and must stay readable forever. */
export function encodeChallenge(seed: number, qs: Question[]): string | null {
  if (!qs.length || qs.some((q) => !q.ref)) return null
  return ['1', seed.toString(36), ...qs.map((q) => `${q.ref!.g}.${q.ref!.v}.${LETTER[q.difficulty]}`)].join('~')
}
export function decodeChallenge(raw: string): Paper | null {
  const m = /^c=([a-z0-9.~-]+)$/.exec(raw)
  if (!m || raw.length > 8000) return null
  const [format, seedText, ...items] = m[1]!.split('~')
  const seed = parseInt(seedText ?? '', 36)
  if (format !== '1' || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !items.length || items.length > 100) return null
  const questions = items.map((x, i) => { const p = /^([a-z0-9-]+)\.(\d+)\.([emdb])$/.exec(x); return p ? fromGenerator(p[1]!, Number(p[2]), LEVEL[p[3]!]!, seed, i) : null })
  if (questions.some((q) => !q)) return null
  const list = questions as Question[], total = list.reduce((a, q) => a + q.marks, 0)
  return { title: 'Challenge paper', seed, questions: list, total, minutes: null, code: m[1]! }
}
