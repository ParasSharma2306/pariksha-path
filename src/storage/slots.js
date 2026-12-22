/** Two slot files per store. Writes go to the older slot, so a torn write can only damage a stale copy. */

const enc = new TextEncoder(),
  dec = new TextDecoder()
const table = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1
  return n >>> 0
})
export const crc32 = (b) => {
  let c = 0xffffffff
  for (const x of b) c = (c >>> 8) ^ table[(c ^ x) & 255]
  return (c ^ 0xffffffff) >>> 0
}

export function encodeSlot({ seq, json }) {
  const body = enc.encode(json)
  const seqBytes = enc.encode(`${seq}:`)
  const all = new Uint8Array(seqBytes.length + body.length)
  all.set(seqBytes)
  all.set(body, seqBytes.length)
  const head = enc.encode(`PPS1 ${seq} ${body.length} ${crc32(all)}\n`)
  const out = new Uint8Array(head.length + body.length)
  out.set(head)
  out.set(body, head.length)
  return out
}
export function decodeSlot(bytes) {
  const nl = bytes.subarray(0, 80).indexOf(10)
  if (nl < 0) return null
  const m = /^PPS1 (\d+) (\d+) (\d+)$/.exec(dec.decode(bytes.subarray(0, nl)))
  if (!m) return null
  const seq = Number(m[1]),
    body = bytes.subarray(nl + 1)
  if (body.length !== Number(m[2])) return null
  const seqBytes = enc.encode(`${seq}:`),
    all = new Uint8Array(seqBytes.length + body.length)
  all.set(seqBytes)
  all.set(body, seqBytes.length)
  return crc32(all) === Number(m[3]) ? { seq, json: dec.decode(body) } : null
}
export function readNewest(io) {
  const raw = [io.read(0), io.read(1)]
  const a = decodeSlot(raw[0]),
    b = decodeSlot(raw[1])
  const damaged = (!a && raw[0].length > 0) || (!b && raw[1].length > 0)
  if (a && (!b || a.seq > b.seq)) return { ...a, slot: 0, damaged }
  return b ? { ...b, slot: 1, damaged } : null
}
/** Refuses to write when another tab has saved since `baseSeq`, and hands back the newer copy. */
export function saveSlot(io, json, baseSeq) {
  const now = readNewest(io)
  if (now && now.seq !== baseSeq) return { ok: false, latest: { seq: now.seq, json: now.json } }
  const seq = (now?.seq ?? 0) + 1
  io.write(now?.slot === 0 ? 1 : 0, encodeSlot({ seq, json }))
  return { ok: true, seq }
}
