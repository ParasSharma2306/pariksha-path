export type CalcRow = { id: string; theory: number | null; internal: number | null; theoryMax: number; internalMax: number }
export const percent = (r: CalcRow) => {
  const max = r.theoryMax + r.internalMax
  return r.theory === null || max === 0 ? null : (((r.theory ?? 0) + (r.internal ?? 0)) / max) * 100
}
/** Best `count` subjects. `must`, if set, is always included. Subjects without marks are skipped. */
export function bestOf(rows: CalcRow[], count: number, must: string | null) {
  const scored = rows.map((r) => ({ id: r.id, p: percent(r) })).filter((r): r is { id: string; p: number } => r.p !== null)
  const first = scored.filter((r) => r.id === must)
  const rest = scored.filter((r) => r.id !== must).sort((a, b) => b.p - a.p)
  const picked = [...first, ...rest].slice(0, Math.max(1, count))
  return { ids: picked.map((r) => r.id), percent: picked.length ? picked.reduce((a, r) => a + r.p, 0) / picked.length : null, enough: picked.length >= count }
}
/** Theory marks needed for a target %, or null when even full marks fall short. */
export function theoryNeeded(target: number, r: CalcRow): number | null {
  const need = Math.max(0, Math.ceil((target / 100) * (r.theoryMax + r.internalMax) - (r.internal ?? 0) - 1e-9))
  return need > r.theoryMax ? null : need
}
