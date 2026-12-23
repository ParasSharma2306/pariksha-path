/** The biggest PDF taken. The companies allow 50 MB or more, but a phone on mobile data does not enjoy sending that. */
export const MOST_BYTES = 10 * 1024 * 1024
/** Pages of a PDF read in one request. The whole file is sent each time, because it cannot be split here. */
export const PDF_AT_ONCE = 4

const latin = (b) => new TextDecoder('latin1').decode(b)
async function inflate(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  return latin(new Uint8Array(await new Response(s).arrayBuffer()))
}
/** Newer PDFs keep their page list inside compressed objects, so those are opened too. */
async function insides(bytes, text) {
  const out = []
  for (const m of text.matchAll(/\/Type\s*\/ObjStm[\s\S]{0,300}?stream\r?\n/g)) {
    const from = m.index + m[0].length,
      to = text.indexOf('endstream', from)
    if (to < 0) continue
    // A line break before "endstream" is not part of the data, and some readers refuse it.
    for (const cut of [0, 1, 2])
      try {
        out.push(await inflate(bytes.subarray(from, to - cut)))
        break
      } catch {
        /* try again without the line break */
      }
  }
  return out.join('\n')
}

/** Counts the pages. Resolves to { count } or { problem }: "pdf" for a file that cannot be read, or "locked". */
export async function lookAtPDF(bytes) {
  const raw = latin(bytes)
  if (!raw.slice(0, 1024).includes('%PDF-')) return { problem: 'pdf' }
  if (/\/Encrypt\s+\d+\s+\d+\s+R|\/Encrypt\s*<</.test(raw)) return { problem: 'locked' }
  const all = `${raw}\n${await insides(bytes, raw)}`,
    // The top of the page tree holds the total.
    totals = [
      ...all.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)/g),
      ...all.matchAll(/\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages\b/g),
    ].map((m) => Number(m[1])),
    count = totals.length ? Math.max(...totals) : (all.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length
  return count ? { count } : { problem: 'pdf' }
}
