import { useSyncExternalStore } from 'react'
import { today } from '../engine/dates'
import { allowed, provider } from './providers'

/**
 * AI settings and keys. They live in their own place in this browser, away from the study data,
 * so a backup file, a challenge link or another part of the app can never pick them up.
 */
export const PLACE = 'pariksha-ai'
/** The exact words a person ticks before a key can be saved. */
export const CONSENT =
  'I’m using my own API key, not someone else’s. My provider allows my age, and if I’m under 18 my parent or guardian has agreed. Use may cost money. AI answers can be wrong.'

const blank = () => ({ adult: null, using: null, keys: {}, used: { day: '', n: 0 }, seen: {} })
const isKey = (k) => typeof k === 'string' && k.length > 0
/** Keeps only what we know, and only keys for providers this person may use. */
export function clean(x) {
  const out = blank()
  if (typeof x?.adult !== 'boolean') return out
  out.adult = x.adult
  for (const [id, k] of Object.entries(x.keys ?? {})) {
    const p = provider(id)
    if (p && allowed(p, x.adult) && isKey(k)) out.keys[id] = k
  }
  out.using = x.using in out.keys ? x.using : (Object.keys(out.keys)[0] ?? null)
  if (typeof x.used?.day === 'string' && Number.isInteger(x.used?.n)) out.used = { day: x.used.day, n: x.used.n }
  for (const [id, n] of Object.entries(x.seen ?? {})) if (Number.isInteger(n) && n > 0) out.seen[id] = n
  return out
}

let now = null
const ls = new Set()
function load() {
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(PLACE))
  } catch {
    return blank()
  }
  const out = clean(saved)
  // A key for a company the app no longer offers is deleted, not only ignored.
  if (Object.keys(saved?.keys ?? {}).length > Object.keys(out.keys).length)
    try {
      localStorage.setItem(PLACE, JSON.stringify(out))
    } catch {
      // The browser would not save. The next change tries again.
    }
  return out
}
const get = () => (now ??= load())
/** Returns false if the browser would not keep it. The app then works until the page is closed. */
function put(x) {
  now = clean(x)
  let ok = true
  try {
    if (now.adult === null) localStorage.removeItem(PLACE)
    else localStorage.setItem(PLACE, JSON.stringify(now))
  } catch {
    ok = false
  }
  for (const l of ls) l()
  return ok
}
if (typeof addEventListener === 'function')
  addEventListener('storage', (e) => {
    if (e.key !== PLACE && e.key !== null) return
    now = load()
    for (const l of ls) l()
  })

export const useAI = () =>
  useSyncExternalStore((l) => {
    ls.add(l)
    return () => ls.delete(l)
  }, get)
/** Changing to "under 18" also deletes keys for providers that need an adult. */
export const setAdult = (adult) => put({ ...get(), adult })
export const saveKey = (id, key) => put({ ...get(), using: id, keys: { ...get().keys, [id]: key.trim() } })
export const use = (id) => put({ ...get(), using: id })
export function deleteKey(id) {
  const { [id]: _, ...keys } = get().keys
  put({ ...get(), keys, using: get().using === id ? null : get().using })
}
export const forgetAI = () => put(blank())
export const countOne = () => {
  const day = today(),
    { used } = get()
  put({ ...get(), used: { day, n: used.day === day ? used.n + 1 : 1 } })
}
/** How far a tutorial was followed. */
export const seeStep = (id, n) => put({ ...get(), seen: { ...get().seen, [id]: n } })
export const usedToday = (ai) => (ai.used.day === today() ? ai.used.n : 0)
export const keyOf = (id) => get().keys[id]
