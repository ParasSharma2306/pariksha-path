import * as m9 from './maths9'
import * as m10 from './maths10'
import * as m11 from './maths11'
import * as m12 from './maths12'
import * as phy from './physics'
import * as che from './chemistry'
import * as com from './commerce'

/**
 * Every version ever released stays in this list, so old challenge links keep working.
 * To change a generator, copy it, raise `version`, and add the copy. Never edit a released one.
 */
export const ALL = [m10, m12, phy, m9, m11, che, com].flatMap((m) => Object.values(m))

const byKey = new Map(ALL.map((g) => [`${g.id}@${g.version}`, g]))
export const findGenerator = (id, version) => byKey.get(`${id}@${version}`)
/** Newest version of each generator. */
const newest = [...new Map([...ALL].sort((a, b) => a.version - b.version).map((g) => [g.id, g])).values()]
const { approved, held } = __SET_REVIEWS__
/** A generator needs one named reviewer before the public site shows it, here or in `reviews/`. A report hides it again. */
export const isPublic = (g) => {
  const key = `${g.id}@${g.version}`
  return __SHOW_UNREVIEWED__ || ((g.reviewers.length > 0 || approved.includes(key)) && !held.includes(key))
}
export const generatorsFor = (chapterIds) =>
  newest.filter((g) => isPublic(g) && g.chapters.some((c) => chapterIds.includes(c)))
export const waitingFor = (chapterIds) =>
  newest.filter((g) => !isPublic(g) && g.chapters.some((c) => chapterIds.includes(c))).length

export function make(id, version, seed, difficulty) {
  const g = findGenerator(id, version)
  return g && isPublic(g) && g.levels.includes(difficulty) ? g.make(seed, difficulty) : null
}
