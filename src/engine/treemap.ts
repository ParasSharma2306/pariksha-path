export type Rect = { x: number; y: number; w: number; h: number }
/** Squarified treemap. Input must be sorted large to small. Areas are exactly proportional. */
export function treemap(values: number[], width: number, height: number): Rect[] {
  const total = values.reduce((a, b) => a + b, 0)
  if (!total) return []
  const area = values.map((v) => (v / total) * width * height)
  const out: Rect[] = []
  let box: Rect = { x: 0, y: 0, w: width, h: height }, i = 0
  const worst = (row: number[], side: number) => { const s = row.reduce((a, b) => a + b, 0); return Math.max(...row.map((v) => Math.max((side * side * v) / (s * s), (s * s) / (side * side * v)))) }
  while (i < area.length) {
    const side = Math.min(box.w, box.h), row = [area[i]!]
    while (i + row.length < area.length && worst([...row, area[i + row.length]!], side) <= worst(row, side)) row.push(area[i + row.length]!)
    const depth = row.reduce((a, b) => a + b, 0) / side
    let at = 0
    for (const v of row) {
      const len = v / depth
      out.push(box.w >= box.h ? { x: box.x, y: box.y + at, w: depth, h: len } : { x: box.x + at, y: box.y, w: len, h: depth })
      at += len
    }
    box = box.w >= box.h ? { x: box.x + depth, y: box.y, w: box.w - depth, h: box.h } : { x: box.x, y: box.y + depth, w: box.w, h: box.h - depth }
    i += row.length
  }
  return out
}
