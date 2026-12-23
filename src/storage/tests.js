import { useSyncExternalStore } from 'react'
import { connect } from './client'

/**
 * AI tests. Each has its own pair of files, apart from the study data, so a long test never slows a tick
 * and a damaged one cannot touch anything else. Photos are kept in a folder and never go into a backup.
 */
const PREFIX = 'test-'
export const VERSION = 1

const list = (x) => Array.isArray(x)
const map = (x) => typeof x === 'object' && x !== null && !list(x)
const str = (x) => typeof x === 'string'
const goodQuestion = (q) =>
  map(q) &&
  Number.isInteger(q.n) &&
  Number.isFinite(q.marks) &&
  [q.question, q.chapter].every(str) &&
  (list(q.options)
    ? q.options.every(str) && Number.isInteger(q.answer)
    : str(q.answer) && list(q.points) && q.points.every((p) => map(p) && str(p.text) && Number.isFinite(p.marks)))
/** A question of a paper from outside, before the student has confirmed it. */
const goodAsked = (q) =>
  map(q) &&
  Number.isInteger(q.n) &&
  str(q.question) &&
  str(q.chapter) &&
  (q.marks === null || Number.isFinite(q.marks)) &&
  list(q.points) &&
  q.points.every((p) => map(p) && str(p.text) && Number.isFinite(p.marks))
const STAGES = ['making', 'ready', 'running', 'hand-in', 'gather', 'photos', 'confirm', 'check', 'marking', 'done']
/** A saved or restored test in full, or null if it is damaged or from a newer version. */
export function readTest(x) {
  if (!map(x) || x.v !== VERSION || !str(x.id) || !/^[a-z0-9-]{4,40}$/i.test(x.id)) return null
  if (!list(x.questions) || !x.questions.every(goodQuestion) || !list(x.slots) || !x.slots.every(map)) return null
  if (!list(x.chapters) || !x.chapters.every((c) => map(c) && str(c.id) && str(c.name))) return null
  if (!str(x.subject) || !STAGES.includes(x.stage) || !Number.isFinite(x.at)) return null
  const marks = map(x.marks) ? x.marks : {}
  if (!Object.values(marks).every((m) => map(m) && list(m.points) && m.points.every((p) => Number.isFinite(p.got))))
    return null
  return {
    ...x,
    marks,
    answers: map(x.answers) ? x.answers : {},
    review: map(x.review) ? x.review : {},
    pages: list(x.pages) ? x.pages : [],
    ...(x.asked !== undefined && { asked: list(x.asked) && x.asked.every(goodAsked) ? x.asked : [] }),
    used: { requests: 0, dollars: 0, ...(map(x.used) && x.used) },
  }
}
/** What a backup holds: the questions, answers and marks. No photos, and no trace of them. */
export const forBackup = ({ pages: _, sheet: __, from: ____, ...doc }) => ({
  ...doc,
  // A test that was waiting for its photos goes back to the step before them.
  stage: ['photos', 'confirm', 'check'].includes(doc.stage) ? (doc.own ? 'gather' : 'hand-in') : doc.stage,
  answers: Object.fromEntries(Object.entries(doc.answers).map(([n, { drawn: ___, ...a }]) => [n, a])),
})

export class Shelf {
  all = new Map()
  /** "off" when this browser keeps nothing, "error" when a save failed. */
  status = 'loading'
  /** Photos that could not be written, and every photo when storage is off. */
  spare = new Map()
  seqs = new Map()
  dirty = new Set()
  listeners = new Set()
  view = { status: 'loading', tests: [], unsaved: 0 }
  ask = null
  started = null

  constructor(open = connect) {
    this.open = open
  }
  start() {
    return (this.started ??= this.load())
  }
  async load() {
    try {
      this.ask = this.open()
      const { stores, folders } = await this.ask({ op: 'names', prefix: PREFIX })
      for (const store of stores) {
        const got = await this.ask({ op: 'load', store })
        let doc = null
        try {
          doc = readTest(JSON.parse(got.json))
        } catch {
          /* damaged: left on disk and not shown */
        }
        if (!doc || PREFIX + doc.id !== store) continue
        this.all.set(doc.id, doc)
        this.seqs.set(doc.id, got.seq)
      }
      // Photos whose test is gone or marked, for example after a crash while deleting.
      for (const f of folders)
        if (!stores.includes(PREFIX + f) || this.all.get(f)?.stage === 'done')
          await this.ask({ op: 'dropPhoto', folder: f }).catch(() => {})
      this.status = 'saved'
    } catch {
      this.ask = null
      this.status = 'off'
    }
    this.emit()
  }
  /** Reads one test again, in case another tab changed or deleted it. */
  async reload(id) {
    if (!this.ask || this.dirty.has(id)) return
    try {
      const got = await this.ask({ op: 'load', store: PREFIX + id }),
        doc = got.json === null ? null : readTest(JSON.parse(got.json))
      if (this.dirty.has(id)) return
      if (doc) this.all.set(id, doc)
      else if (got.json === null) this.all.delete(id)
      this.seqs.set(id, got.seq)
      this.emit()
    } catch {
      /* the copy in memory is still good */
    }
  }
  emit() {
    this.view = {
      status: this.status,
      tests: [...this.all.values()].sort((a, b) => b.at - a.at),
      unsaved: this.spare.size,
    }
    for (const l of this.listeners) l()
  }
  get = (id) => this.all.get(id)
  put(doc) {
    // Photos are needed only until there are marks.
    if (doc.stage === 'done' && doc.pages?.length) {
      doc = { ...doc, pages: [], sheet: undefined }
      void this.dropPhotos(doc.id)
    }
    const old = this.all.get(doc.id),
      // Typing is saved in small groups. A step, such as submitting, and a change of photos are saved at once.
      step = old?.stage !== doc.stage || old?.pages !== doc.pages
    this.all.set(doc.id, doc)
    this.dirty.add(doc.id)
    if (this.ask) {
      clearTimeout(this.timer)
      if (step) void this.flush()
      else this.timer = setTimeout(() => void this.flush(), 300)
    }
    this.emit()
  }
  /** Nothing happens if the test was deleted meanwhile, so late replies cannot bring it back. */
  change(id, fn) {
    const doc = this.all.get(id),
      next = doc && fn(doc)
    if (next && next !== doc) this.put(next)
  }
  /** Saves run one after another. Resolves to false if something is not on the device. */
  flush() {
    return (this.saving = (this.saving ?? Promise.resolve()).then(() => this.write()))
  }
  async write() {
    if (!this.ask) return false
    clearTimeout(this.timer)
    try {
      for (const id of [...this.dirty]) {
        this.dirty.delete(id)
        const doc = this.all.get(id)
        if (!doc) continue
        try {
          const json = JSON.stringify(doc),
            save = () => this.ask({ op: 'save', store: PREFIX + id, json, baseSeq: this.seqs.get(id) ?? 0 })
          let r = await save()
          if (!r.ok) {
            // Only one tab may open a test, so the copy here is the one being worked on.
            this.seqs.set(id, r.latest.seq)
            r = await save()
          }
          if (!r.ok) throw new Error('busy')
          this.seqs.set(id, r.seq)
        } catch (e) {
          this.dirty.add(id)
          throw e
        }
      }
      if (this.status !== 'saved') {
        this.status = 'saved'
        this.emit()
      }
      return true
    } catch {
      this.status = 'error'
      this.emit()
      clearTimeout(this.timer)
      this.timer = setTimeout(() => void this.flush(), 5000)
      return false
    }
  }
  async remove(id) {
    this.all.delete(id)
    this.dirty.delete(id)
    this.emit()
    await this.saving
    this.seqs.delete(id)
    await this.dropPhotos(id)
    await this.ask?.({ op: 'drop', store: PREFIX + id }).catch(() => {})
  }
  /** Puts restored tests in place of the ones here. */
  async replace(docs) {
    await this.start()
    for (const id of [...this.all.keys()]) await this.remove(id)
    for (const d of docs) this.put(d)
    return this.flush()
  }

  /* ---------- photos ---------- */

  /** Resolves to false if the photo is only in memory. */
  async putPhoto(id, name, blob) {
    this.spare.set(`${id}/${name}`, blob)
    const saved = await this.writePhoto(id, name, blob)
    this.emit()
    return saved
  }
  async writePhoto(id, name, blob) {
    if (!this.ask) return false
    try {
      await this.ask({ op: 'putPhoto', folder: id, name, bytes: new Uint8Array(await blob.arrayBuffer()) })
      this.spare.delete(`${id}/${name}`)
      return true
    } catch {
      return false
    }
  }
  async photo(id, name) {
    const here = this.spare.get(`${id}/${name}`)
    if (here || !this.ask) return here ?? null
    const bytes = await this.ask({ op: 'getPhoto', folder: id, name }).catch(() => null)
    return bytes?.length ? new Blob([bytes], { type: name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg' }) : null
  }
  /** The test is saved first. If the app closes in between, no page points to a photo that is gone. */
  async dropPhoto(id, name) {
    this.spare.delete(`${id}/${name}`)
    this.emit()
    await this.flush()
    await this.ask?.({ op: 'dropPhoto', folder: id, name }).catch(() => {})
  }
  async dropPhotos(id) {
    for (const k of [...this.spare.keys()]) if (k.startsWith(`${id}/`)) this.spare.delete(k)
    this.emit()
    await this.flush()
    await this.ask?.({ op: 'dropPhoto', folder: id }).catch(() => {})
  }
  subscribe = (l) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }
}

export const shelf = new Shelf()
export const useShelf = () => useSyncExternalStore(shelf.subscribe, () => shelf.view)
if (typeof addEventListener === 'function' && typeof document !== 'undefined') {
  const save = () => void shelf.flush()
  addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save()
  })
}
