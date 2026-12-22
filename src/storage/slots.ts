/** Two slot files per store. Writes go to the older slot, so a torn write can only damage a stale copy. */
export interface SlotIO { read(slot: 0 | 1): Uint8Array; write(slot: 0 | 1, bytes: Uint8Array): void }
export type Slot = { seq: number; json: string }

const enc = new TextEncoder(), dec = new TextDecoder()
const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n >>> 0 })
export const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = (c >>> 8) ^ table[(c ^ x) & 255]!; return (c ^ 0xffffffff) >>> 0 }

export function encodeSlot({ seq, json }: Slot): Uint8Array {
  const body = enc.encode(json)
  const seqBytes = enc.encode(`${seq}:`)
  const all = new Uint8Array(seqBytes.length + body.length); all.set(seqBytes); all.set(body, seqBytes.length)
  const head = enc.encode(`PPS1 ${seq} ${body.length} ${crc32(all)}\n`)
  const out = new Uint8Array(head.length + body.length); out.set(head); out.set(body, head.length)
  return out
}
export function decodeSlot(bytes: Uint8Array): Slot | null {
  const nl = bytes.subarray(0, 80).indexOf(10)
  if (nl < 0) return null
  const m = /^PPS1 (\d+) (\d+) (\d+)$/.exec(dec.decode(bytes.subarray(0, nl)))
  if (!m) return null
  const seq = Number(m[1]), body = bytes.subarray(nl + 1)
  if (body.length !== Number(m[2])) return null
  const seqBytes = enc.encode(`${seq}:`), all = new Uint8Array(seqBytes.length + body.length)
  all.set(seqBytes); all.set(body, seqBytes.length)
  return crc32(all) === Number(m[3]) ? { seq, json: dec.decode(body) } : null
}
export function readNewest(io: SlotIO): (Slot & { slot: 0 | 1; damaged: boolean }) | null {
  const raw = [io.read(0), io.read(1)] as const
  const a = decodeSlot(raw[0]), b = decodeSlot(raw[1])
  const damaged = (!a && raw[0].length > 0) || (!b && raw[1].length > 0)
  if (a && (!b || a.seq > b.seq)) return { ...a, slot: 0, damaged }
  return b ? { ...b, slot: 1, damaged } : null
}
export type SaveResult = { ok: true; seq: number } | { ok: false; latest: Slot }
/** Refuses to write when another tab has saved since `baseSeq`, and hands back the newer copy. */
export function saveSlot(io: SlotIO, json: string, baseSeq: number): SaveResult {
  const now = readNewest(io)
  if (now && now.seq !== baseSeq) return { ok: false, latest: { seq: now.seq, json: now.json } }
  const seq = (now?.seq ?? 0) + 1
  io.write(now?.slot === 0 ? 1 : 0, encodeSlot({ seq, json }))
  return { ok: true, seq }
}
