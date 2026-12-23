const LABEL = /^(Sample paper|Marking scheme) (20\d\d-\d\d)/
/**
 * The official papers of one subject, each with its marking scheme: [{ key, name, paper, scheme }].
 * `key` is saved with the marks, so it must never change for a paper.
 */
export function papersOf(pack) {
  if (!pack) return []
  const sample = new Map()
  for (const p of pack.papers) {
    const [, kind, session] = LABEL.exec(p.label) ?? []
    if (!kind) continue
    const x = sample.get(session) ?? { key: `sample-${session}`, name: `Sample paper ${session}`, zip: false }
    sample.set(session, { ...x, [kind === 'Sample paper' ? 'paper' : 'scheme']: p.url })
  }
  const board = new Map()
  for (const p of pack.past ?? []) {
    const x = board.get(p.year) ?? { key: `board-${p.year}`, name: `Board paper ${p.year}`, zip: false }
    board.set(p.year, { ...x, [p.kind]: p.url, zip: x.zip || p.file === 'zip' })
  }
  return [...sample.values(), ...[...board].sort((a, b) => b[0] - a[0]).map(([, x]) => x)].filter((x) => x.paper)
}
/** Marks saved for one official paper, the newest first. */
export const triesOf = (state, subjectId, key) =>
  state.mocks.filter((m) => m.subjectId === subjectId && m.paper === key).sort((a, b) => (a.date < b.date ? 1 : -1))
