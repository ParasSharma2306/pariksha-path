import { readNewest, saveSlot, type SaveResult, type SlotIO } from './slots'

export type Request = { id: number; store: string } & ({ op: 'load' } | { op: 'save'; json: string; baseSeq: number })
export type LoadResult = { seq: number; json: string | null; damaged: boolean }
export type Reply = { id: number } & ({ value: LoadResult | SaveResult } | { error: string })

const handleFor = async (dir: FileSystemDirectoryHandle, name: string) => (await dir.getFileHandle(name, { create: true })).createSyncAccessHandle()

/** Opens both slots, runs `fn`, and always closes them. The Web Lock keeps other tabs out meanwhile. */
const withStore = <T>(store: string, fn: (io: SlotIO) => T): Promise<T> =>
  navigator.locks.request(`pariksha-${store}`, async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('pariksha', { create: true })
    const a = await handleFor(dir, `${store}.0`)
    try {
      const b = await handleFor(dir, `${store}.1`)
      try {
        const h = [a, b] as const
        return fn({
          read(i) { const buf = new Uint8Array(h[i].getSize()); h[i].read(buf, { at: 0 }); return buf },
          write(i, bytes) {
            h[i].truncate(0)
            if (h[i].write(bytes, { at: 0 }) !== bytes.length) throw new Error('The browser is out of storage space')
            h[i].flush()
          },
        })
      } finally { b.close() }
    } finally { a.close() }
  }) as Promise<T>

self.onmessage = async (e: MessageEvent<Request>) => {
  const m = e.data
  try {
    const value = m.op === 'load'
      ? await withStore(m.store, (io): LoadResult => { const s = readNewest(io); return { seq: s?.seq ?? 0, json: s?.json ?? null, damaged: s?.damaged ?? (io.read(0).length + io.read(1).length > 0) } })
      : await withStore(m.store, (io) => saveSlot(io, m.json, m.baseSeq))
    self.postMessage({ id: m.id, value } satisfies Reply)
  } catch (err) {
    self.postMessage({ id: m.id, error: err instanceof Error ? err.message : String(err) } satisfies Reply)
  }
}
