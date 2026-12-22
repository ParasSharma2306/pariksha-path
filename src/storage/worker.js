import { readNewest, saveSlot } from './slots'

const handleFor = async (dir, name) => (await dir.getFileHandle(name, { create: true })).createSyncAccessHandle()

/** Opens both slots, runs `fn`, and always closes them. The Web Lock keeps other tabs out meanwhile. */
const withStore = (store, fn) =>
  navigator.locks.request(`pariksha-${store}`, async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('pariksha', { create: true })
    const a = await handleFor(dir, `${store}.0`)
    try {
      const b = await handleFor(dir, `${store}.1`)
      try {
        const h = [a, b]
        return fn({
          read(i) {
            const buf = new Uint8Array(h[i].getSize())
            h[i].read(buf, { at: 0 })
            return buf
          },
          write(i, bytes) {
            h[i].truncate(0)
            if (h[i].write(bytes, { at: 0 }) !== bytes.length) throw new Error('The browser is out of storage space')
            h[i].flush()
          },
        })
      } finally {
        b.close()
      }
    } finally {
      a.close()
    }
  })

self.onmessage = async (e) => {
  const m = e.data
  try {
    const value =
      m.op === 'load'
        ? await withStore(m.store, (io) => {
            const s = readNewest(io)
            return {
              seq: s?.seq ?? 0,
              json: s?.json ?? null,
              damaged: s?.damaged ?? io.read(0).length + io.read(1).length > 0,
            }
          })
        : await withStore(m.store, (io) => saveSlot(io, m.json, m.baseSeq))
    self.postMessage({ id: m.id, value })
  } catch (err) {
    self.postMessage({ id: m.id, error: err instanceof Error ? err.message : String(err) })
  }
}
