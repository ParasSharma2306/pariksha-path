import { readNewest, saveSlot } from './slots'

const handleFor = async (dir, name) => (await dir.getFileHandle(name, { create: true })).createSyncAccessHandle()
const home = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('pariksha', { create: true })
/** Photos have their own folder for each test, so they can all go at once and never mix with the study data. */
const photos = async () => (await home()).getDirectoryHandle('photos', { create: true })
const gone = (e) => {
  if (e?.name !== 'NotFoundError') throw e
}

/** Opens both slots, runs `fn`, and always closes them. The Web Lock keeps other tabs out meanwhile. */
const withStore = (store, fn) =>
  navigator.locks.request(`pariksha-${store}`, async () => {
    const dir = await home()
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

const load = (store) =>
  withStore(store, (io) => {
    const s = readNewest(io)
    return {
      seq: s?.seq ?? 0,
      json: s?.json ?? null,
      damaged: s?.damaged ?? io.read(0).length + io.read(1).length > 0,
    }
  })

const OPS = {
  load: (m) => load(m.store),
  save: (m) => withStore(m.store, (io) => saveSlot(io, m.json, m.baseSeq)),
  /** The names of all stores that start with `prefix`, and of the photo folders. */
  async names({ prefix }) {
    const dir = await home(),
      stores = new Set(),
      folders = []
    for await (const [name, h] of dir.entries())
      if (h.kind === 'file' && name.startsWith(prefix)) stores.add(name.replace(/\.[01]$/, ''))
    for await (const name of (await photos()).keys()) folders.push(name)
    return { stores: [...stores], folders }
  },
  drop: ({ store }) =>
    navigator.locks.request(`pariksha-${store}`, async () => {
      const dir = await home()
      for (const i of [0, 1]) await dir.removeEntry(`${store}.${i}`).catch(gone)
    }),
  async putPhoto({ folder, name, bytes }) {
    const dir = await (await photos()).getDirectoryHandle(folder, { create: true }),
      h = await handleFor(dir, name)
    try {
      h.truncate(0)
      if (h.write(bytes, { at: 0 }) !== bytes.length) throw new Error('The browser is out of storage space')
      h.flush()
    } finally {
      h.close()
    }
  },
  async getPhoto({ folder, name }) {
    try {
      const dir = await (await photos()).getDirectoryHandle(folder)
      return new Uint8Array(await (await (await dir.getFileHandle(name)).getFile()).arrayBuffer())
    } catch (e) {
      gone(e)
      return null
    }
  },
  /** One photo, or the whole folder when no name is given. */
  async dropPhoto({ folder, name }) {
    try {
      const all = await photos()
      if (name) await (await all.getDirectoryHandle(folder)).removeEntry(name)
      else await all.removeEntry(folder, { recursive: true })
    } catch (e) {
      gone(e)
    }
  },
}

self.onmessage = async (e) => {
  const m = e.data
  try {
    self.postMessage({ id: m.id, value: await OPS[m.op](m) })
  } catch (err) {
    self.postMessage({ id: m.id, error: err instanceof Error ? err.message : String(err) })
  }
}
