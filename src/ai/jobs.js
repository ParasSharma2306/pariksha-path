import { useSyncExternalStore } from 'react'
import { hold as busy } from '../app/busy'
import { countOne, keyOf } from './keys'
import { abilities } from './abilities'
import { cost, provider } from './providers'
import { MOST, toMake } from './estimate'
import { fillTest, finished } from './make-test'
import { markTest, onePoint } from './mark-test'
import { planPoints, toConfirm } from './own-paper'
import { photoToSend } from './photos'
import { readPages, toCheck } from './read-pages'
import { steady } from './steady'
import { shelf } from '../storage/tests'

/**
 * Work that goes on while the student looks at another tab of the app.
 * One job for each test: { kind, wait } while it runs, { kind, problem } after it stopped early.
 */
let jobs = {}
const ls = new Set(),
  stops = new Map()
const put = (id, x) => {
  jobs = { ...jobs, [id]: x }
  busy(
    'ai-job',
    Object.values(jobs).some((j) => j && !('problem' in j)),
  )
  for (const l of ls) l()
}
export const useJob = (id) =>
  useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => ls.delete(l)
    },
    () => jobs[id] ?? null,
  )
export const isBusy = (id) => !!jobs[id] && !('problem' in jobs[id])
export const stop = (id) => stops.get(id)?.abort()
export const forget = (id) => {
  stop(id)
  put(id, null)
}

/* One tab works on a test at a time. Two could overwrite each other's answers or pay twice. */
const held = new Map()
export async function hold(id) {
  if (held.has(id)) return true
  const mine = !navigator.locks
    ? true
    : await new Promise((ok) => {
        navigator.locks
          .request(`pariksha-open-${id}`, { ifAvailable: true }, (lock) => {
            ok(!!lock)
            return lock && new Promise((release) => held.set(id, release))
          })
          .catch(() => ok(true))
      })
  if (mine && !isBusy(id)) await shelf.reload(id)
  return mine
}
export const letGo = (id) => {
  if (isBusy(id)) return
  held.get(id)?.()
  held.delete(id)
}

const WORK = {
  make: fillTest,
  // Only a paper that came without a marking scheme has questions with no points.
  mark: async (x) => {
    const problem = await planPoints(x)
    if (problem) return problem
    // What is left without points was not answered.
    x.change((d) => onePoint(d))
    return markTest(x)
  },
  read: readPages,
}
/** What follows once every page is read. A paper from outside has its questions confirmed first. */
export const afterReading = (doc) => (doc.own ? toConfirm(doc) : toCheck(doc))

/** Resolves to true when the work is finished. What was done before a problem is already saved. */
export async function start(id, kind, using) {
  if (isBusy(id)) return false
  const p = provider(using),
    key = p && keyOf(p.id),
    able = p && abilities(p)
  if (!key) return false
  // Asked to copy a page it cannot see, a model could make up an answer. So nothing is sent.
  if (kind === 'read' && !able.images) {
    put(id, { kind, problem: 'sight' })
    return false
  }
  const c = new AbortController(),
    doc = () => shelf.get(id),
    change = (fn) => shelf.change(id, fn)
  stops.set(id, c)
  put(id, { kind, wait: null })
  const send = steady(p, key, able, {
    signal: c.signal,
    onWait: (wait) => isBusy(id) && put(id, { kind, wait }),
    onDone: ({ problem, used }) => {
      if (problem === 'offline') return
      countOne()
      change((d) => ({
        ...d,
        used: {
          requests: d.used.requests + 1,
          dollars: d.used.dollars + cost(p, used?.input ?? 0, used?.output ?? 0),
        },
      }))
    },
  })
  // A new test has a fixed most, so a model that keeps failing cannot run up a bill.
  const most = kind === 'make' ? (doc().most ?? toMake(p, doc().slots, doc().hindi).requests * MOST) : Infinity
  let problem
  try {
    problem = await WORK[kind]({
      doc,
      change,
      able,
      picture: (page) =>
        photoToSend(
          id,
          doc()?.pages.find((x) => x.id === page),
        ),
      ask: async (job) => (doc() && doc().used.requests < most ? send(job) : { problem: doc() ? 'cap' : 'stopped' }),
    })
  } catch {
    problem = 'other'
  }
  stops.delete(id)
  if (!doc()) {
    put(id, null)
    return false
  }
  // At the most, a test with some questions is finished, only shorter.
  if (problem === 'cap' && doc().questions.length) problem = null
  if (kind === 'make' && !problem) change(finished)
  // With a failed page the student decides: try it again, take it again or go on without it.
  if (kind === 'read' && !problem) change((d) => (d.pages.every((x) => x.state === 'done') ? afterReading(d) : d))
  if (kind === 'mark' && !problem) change((d) => ({ ...d, stage: 'done' }))
  await shelf.flush()
  put(id, problem ? { kind, problem } : null)
  return !problem
}
