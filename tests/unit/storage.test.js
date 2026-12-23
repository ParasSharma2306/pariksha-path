import { describe, expect, test } from 'vitest'
import { decodeSlot, encodeSlot, readNewest, saveSlot } from '../../src/storage/slots'
import { checkFile, emptyState, migrate, NewerDataError, VERSION } from '../../src/storage/migrate'
import { Store } from '../../src/storage/store'

const disk = () => {
  const f = [new Uint8Array(), new Uint8Array()]
  const io = {
    read: (i) => f[i],
    write: (i, b) => {
      f[i] = b
    },
  }
  return { f, io }
}

describe('slots', () => {
  test('round trip, including Hindi and emoji', () =>
    expect(decodeSlot(encodeSlot({ seq: 7, json: '{"a":"हिंदी 🎒"}' }))).toEqual({ seq: 7, json: '{"a":"हिंदी 🎒"}' }))
  test('a write cut off at any byte never loses the previous save', () => {
    const { f, io } = disk()
    saveSlot(io, '{"n":1}', 0)
    saveSlot(io, '{"n":2}', 1)
    const older = f[0],
      full = encodeSlot({ seq: 3, json: '{"n":3}' })
    for (let cut = 0; cut < full.length; cut++) {
      f[0] = full.slice(0, cut)
      expect(readNewest(io)?.json).toBe('{"n":2}')
    }
    f[0] = full
    expect(readNewest(io)?.json).toBe('{"n":3}')
    f[0] = older
  })
  test('any single flipped byte is caught', () => {
    const b = encodeSlot({ seq: 12, json: '{"hello":"world"}' })
    for (let i = 0; i < b.length; i++) {
      const c = b.slice()
      c[i] ^= 1
      expect(decodeSlot(c)).toBeNull()
    }
  })
  test('saving recovers after a torn write', () => {
    const { f, io } = disk()
    saveSlot(io, 'a', 0)
    saveSlot(io, 'b', 1)
    f[1] = f[1].slice(0, 5)
    expect(readNewest(io)).toMatchObject({ json: 'a', seq: 1, damaged: true })
    expect(saveSlot(io, 'c', 1)).toEqual({ ok: true, seq: 2 })
    expect(readNewest(io)?.json).toBe('c')
  })
  test('a tab with an old copy cannot overwrite a newer one', () => {
    const { io } = disk()
    saveSlot(io, 'a', 0)
    expect(saveSlot(io, 'b', 1).ok).toBe(true)
    expect(saveSlot(io, 'stale', 1)).toEqual({ ok: false, latest: { seq: 2, json: 'b' } })
  })
})

describe('store', () => {
  const tab = (io) =>
    new Store(() => ({
      load: async () => {
        const s = readNewest(io)
        return { seq: s?.seq ?? 0, json: s?.json ?? null, damaged: false }
      },
      save: async (json, base) => saveSlot(io, json, base),
    }))
  test('two tabs writing at once keep both changes', async () => {
    const { io } = disk(),
      a = tab(io),
      b = tab(io)
    await a.start()
    await b.start()
    for (let i = 0; i < 20; i++) {
      a.update((s) => ({ ...s, chapters: { ...s.chapters, [`a${i}`]: { conf: 1 } } }))
      b.update((s) => ({ ...s, chapters: { ...s.chapters, [`b${i}`]: { conf: 2 } } }))
      await Promise.all([a.flush(), b.flush()])
    }
    await a.flush()
    await b.flush()
    expect(Object.keys(migrate(JSON.parse(readNewest(io).json)).chapters)).toHaveLength(40)
  })
  test('says so when storage is missing', async () => {
    const s = new Store(() => {
      throw new Error('no OPFS')
    })
    await s.start()
    expect(s.status).toBe('off')
    s.update((x) => ({ ...x, carriedOn: 'x' }))
    expect(s.status).toBe('off')
  })
  test('data from a newer version is left alone', async () => {
    const { io, f } = disk()
    saveSlot(io, JSON.stringify({ ...emptyState(), version: VERSION + 1 }), 0)
    const before = f[0],
      s = tab(io)
    await s.start()
    s.update((x) => ({ ...x, carriedOn: 'x' }))
    await s.flush()
    expect(s.status).toBe('off')
    expect(f[0]).toBe(before)
  })
})

test('a picked file with unreadable entries is refused, and an odd but readable one is not', () => {
  const ok = {
    ...emptyState(),
    mocks: [{ id: 'a', date: '' }],
    tasks: [{ id: 'b', date: '2026-12-01', title: '' }],
    exams: { x: null },
  }
  expect(checkFile(ok)).toBe(ok)
  for (const bad of [
    { mistakes: [null] },
    { tasks: [{ id: 'a' }] },
    { cards: ['x'] },
    { chapters: { a: 3 } },
    { reviews: [{ due: 4 }] },
  ])
    expect(() => checkFile({ ...emptyState(), ...bad })).toThrow(/damaged/)
})

describe('migrations', () => {
  test('run in order and keep progress', () => {
    const old = { ...emptyState(), version: 1, chapters: { a: { study: '2027-01-01' } } }
    const got = migrate(
      old,
      { 1: (s) => ({ ...s, step: ['one'] }), 2: (s) => ({ ...s, activity: { ran: s.step.length } }) },
      3,
    )
    expect(got.version).toBe(3)
    expect(got.chapters.a?.study).toBe('2027-01-01')
    expect(got.activity.ran).toBe(1)
  })
  test('every released version can reach the current one', () => {
    for (let v = 1; v <= VERSION; v++) expect(migrate({ ...emptyState(), version: v }).version).toBe(VERSION)
  })
  test('new fields get defaults, and bad files are refused', () => {
    expect(migrate({ version: 1, profile: { ready: true, class: 12, subjects: ['12-042'] } }).prefs.theme).toBe('auto')
    expect(() => migrate({ ...emptyState(), version: 99 })).toThrow(NewerDataError)
    for (const bad of [
      null,
      [],
      {},
      { version: 'x' },
      { ...emptyState(), tasks: {} },
      { ...emptyState(), profile: { subjects: 'x' } },
    ])
      expect(() => migrate(bad)).toThrow()
  })
})
