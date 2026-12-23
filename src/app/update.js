import { useSyncExternalStore } from 'react'
import { store } from '../storage/store'
import { busyAnywhere } from './busy'

/**
 * New releases. The new version is downloaded and then waits. It starts when the student presses "Update now",
 * or by itself the next time the app is opened after every tab was closed. The page never reloads on its own.
 */
let state = { ready: false },
  reg = null,
  asked = false
const ls = new Set()
const put = (x) => {
  state = { ...state, ...x }
  for (const l of ls) l()
}
export const useUpdate = () =>
  useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => ls.delete(l)
    },
    () => state,
  )

const HOUR = 3_600_000
export async function watchUpdates() {
  const sw = navigator.serviceWorker
  if (!sw) return
  // On the first visit there is no old version, so taking control is not an update.
  let controlled = !!sw.controller
  sw.addEventListener('controllerchange', () => {
    if (asked) return location.reload()
    // Another tab updated. This one still runs the old code, so it offers the same button.
    if (controlled) put({ ready: true })
    controlled = true
  })
  try {
    reg = await sw.register('/sw.js')
  } catch {
    return
  }
  const look = (w) => w && sw.controller && put({ ready: true })
  look(reg.waiting)
  reg.addEventListener('updatefound', () => {
    const w = reg.installing
    w?.addEventListener('statechange', () => w.state === 'installed' && look(w))
  })
  let last = Date.now()
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || Date.now() - last < HOUR) return
    last = Date.now()
    reg.update().catch(() => {})
  })
}
/** Resolves to false, and does nothing, if a test, timer or request is going on in any tab. */
export async function updateNow() {
  if (await busyAnywhere()) return false
  await store.flush()
  asked = true
  if (reg?.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' })
  else location.reload()
  return true
}
