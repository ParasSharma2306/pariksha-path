import { useEffect, useSyncExternalStore } from 'react'

/**
 * What must not be interrupted: a test, a running timer, photos being added and requests to an AI company.
 * Nothing reloads the page while anything is held here, in this tab or in another one.
 */
const LOCK = 'pariksha-busy'
const on = new Set(),
  ls = new Set()
let release = null
export function hold(what, yes) {
  if (yes === on.has(what)) return
  if (yes) on.add(what)
  else on.delete(what)
  if (on.size && !release) {
    let let_go
    const done = new Promise((ok) => (let_go = ok))
    release = let_go
    navigator.locks?.request(LOCK, { mode: 'shared' }, () => done).catch(() => {})
  } else if (!on.size && release) {
    release()
    release = null
  }
  for (const l of ls) l()
}
export const isBusy = () => on.size > 0
export async function busyAnywhere() {
  if (isBusy()) return true
  const all = await navigator.locks?.query().catch(() => null)
  return !!all?.held.some((l) => l.name === LOCK)
}
export const useIsBusy = () =>
  useSyncExternalStore((l) => {
    ls.add(l)
    return () => ls.delete(l)
  }, isBusy)
/** Held for as long as the part is on screen and `yes` is true. */
export const useBusy = (what, yes = true) =>
  useEffect(() => {
    hold(what, yes)
    return () => hold(what, false)
  }, [what, yes])
