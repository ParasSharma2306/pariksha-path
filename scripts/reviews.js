import fs from 'node:fs'
import path from 'node:path'

/**
 * Review files, made on the review page of the preview build and committed to `reviews/`.
 * A review counts only for exactly what the person saw: the same version of a question set, or the same words on a card.
 */
const DIR = path.resolve(import.meta.dirname, '../reviews')
const NAME = /^[\w-]{2,40}$/
const text = (x) => typeof x === 'string'

/** What was reviewed, as one string. Any change to it makes a new one, so an old review stops counting. */
export const print = (x) =>
  x.front !== undefined ? JSON.stringify([x.id, x.front, x.back]) : JSON.stringify([x.id, x.version])

/** The mistakes in a review file, in plain words. An empty list means it can be used. */
export function faults(r) {
  if (r?.format !== 'pariksha-review' || r.version !== 1) return ['this is not a review file']
  const out = []
  if (!NAME.test(r.reviewer ?? '')) out.push('reviewer must be a public username of letters, numbers, _ or -')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date ?? '')) out.push('date is missing')
  for (const [list, need] of [
    ['approved', []],
    ['reports', ['note']],
  ])
    if (!Array.isArray(r[list])) out.push(`${list} must be a list`)
    else
      for (const x of r[list]) {
        const card = text(x?.front) && text(x.back),
          set = Number.isInteger(x?.version)
        if (!text(x?.id) || card === set || need.some((k) => !text(x[k]) || !x[k].trim()))
          out.push(`${list} has an entry that cannot be read: ${JSON.stringify(x)?.slice(0, 80)}`)
      }
  return out
}

export function readReviews(dir = DIR) {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => {
      const r = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')),
        bad = faults(r)
      if (bad.length) throw new Error(`reviews/${file}: ${bad.join('; ')}`)
      return { ...r, file }
    })
}

/** `names(x)`: who approved it, each person once. `held(x)`: someone reported a mistake in it, so it stays hidden. */
export function tally(reviews) {
  const yes = new Map(),
    no = new Set()
  for (const r of reviews) {
    for (const x of r.approved) {
      const k = print(x)
      if (!yes.has(k)) yes.set(k, new Map())
      yes.get(k).set(r.reviewer.toLowerCase(), r.reviewer)
    }
    for (const x of r.reports) no.add(print(x))
  }
  const names = (x) => {
    const all = new Map((x.reviewers ?? []).map((n) => [n.toLowerCase(), n]))
    for (const [k, n] of yes.get(print(x)) ?? []) all.set(k, n)
    return [...all.values()]
  }
  return { names, held: (x) => no.has(print(x)) }
}

/** For the app: the question sets that people approved, and the ones on hold. Keys look like "hcf-lcm@1". */
export function setReviews(reviews) {
  const key = (x) => `${x.id}@${x.version}`,
    sets = (list) => reviews.flatMap((r) => r[list].filter((x) => x.front === undefined).map(key))
  return { approved: [...new Set(sets('approved'))], held: [...new Set(sets('reports'))] }
}
