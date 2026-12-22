import * as m10 from './maths10'
import * as m12 from './maths12'
import * as phy from './physics'

/**
 * Every version ever released stays in this list, so old challenge links keep working.
 * To change a generator, copy it, raise `version`, and add the copy. Never edit a released one.
 */
export const ALL = [...Object.values(m10), ...Object.values(m12), ...Object.values(phy)]

const byKey = new Map(ALL.map((g) => [`${g.id}@${g.version}`, g]))
export const findGenerator = (id, version) => byKey.get(`${id}@${version}`)
/** Newest version of each generator. */
const newest = [...new Map([...ALL].sort((a, b) => a.version - b.version).map((g) => [g.id, g])).values()]
/** A generator needs one named reviewer before the public site shows it. */
export const isPublic = (g) => __SHOW_UNREVIEWED__ || g.reviewers.length > 0
export const generatorsFor = (chapterIds) =>
  newest.filter((g) => isPublic(g) && g.chapters.some((c) => chapterIds.includes(c)))
export const waitingFor = (chapterIds) =>
  newest.filter((g) => !isPublic(g) && g.chapters.some((c) => chapterIds.includes(c))).length

export function make(id, version, seed, difficulty) {
  const g = findGenerator(id, version)
  return g && isPublic(g) && g.levels.includes(difficulty) ? g.make(seed, difficulty) : null
}
