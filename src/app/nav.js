import { useEffect, useRef, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

export const TABS = ['today', 'syllabus', 'practice', 'progress']
const read = () => {
  const p = location.pathname.split('/')[1]
  return p === 'about' || (__SHOW_UNREVIEWED__ && p === 'review') || TABS.includes(p) ? p : 'today'
}
const root = document.documentElement

let nav = {
  page: read(),
  seg: {},
  subject: null,
  dialog: null,
  // What a dialog is about.
  ai: null,
  eve: null,
  chapter: null,
  study: null,
  sit: null,
  // What a form starts with.
  log: null,
  card: null,
  quick: null,
}
const ls = new Set()
export const setNav = (x) => {
  nav = { ...nav, ...x }
  for (const l of ls) l()
}
/** True when nothing should move: the device asks for less motion, or low-power mode is on. */
export const still = () =>
  root.dataset.low === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden
/** Which way the next view slides in, so moving right through the tabs feels like driving on. */
export const head = (from, to) => {
  root.dataset.dir = to < from ? 'back' : 'on'
}
/** Repaints the whole screen as a circle growing from where you tapped. */
export function reveal(e, change) {
  if (!document.startViewTransition || still()) return change()
  const r = e.currentTarget.getBoundingClientRect(),
    [x, y] = [r.x + r.width / 2, r.y + r.height / 2]
  root.style.setProperty('--at', `${x}px ${y}px`)
  root.style.setProperty('--far', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`)
  document.startViewTransition(() => flushSync(change)).ready.catch(() => undefined)
}

export const openChapter = (chapter) => setNav({ dialog: 'chapter', chapter })

/** Addresses only ever name a page, so analytics cannot see subjects or marks. */
export function go(page, seg, more = {}) {
  head(TABS.indexOf(nav.page), TABS.indexOf(page))
  if (read() !== page || location.pathname === '/')
    history[history.state?.layer ? 'replaceState' : 'pushState'](null, '', `/${page}`)
  setNav({ ...more, page, dialog: null, seg: seg && page !== 'about' ? { ...nav.seg, [page]: seg } : nav.seg })
  scrollTo(0, 0)
}

/*
 * The Back button first closes whatever is open on top of the page.
 * One extra history entry, with the same address, stands for everything that is open.
 */
const layers = []
let leaving = false
if (history.state?.layer) history.replaceState(null, '')
const cover = () => history.pushState({ layer: 1 }, '')
function open(close) {
  const layer = { close }
  layers.push(layer)
  if (!history.state?.layer) cover()
  return () => {
    const i = layers.indexOf(layer)
    if (i < 0) return
    layers.splice(i, 1)
    // Wait, in case one sheet is being swapped for another.
    setTimeout(() => {
      if (layers.length || !history.state?.layer) return
      leaving = true
      history.back()
    })
  }
}
export function useBack(on, close) {
  const latest = useRef(close)
  latest.current = close
  useEffect(() => (on ? open(() => latest.current()) : undefined), [on])
}
addEventListener('popstate', () => {
  if (leaving) {
    leaving = false
    if (layers.length) cover()
  } else if (layers.length) {
    layers.pop().close()
    if (layers.length) cover()
  } else if (read() !== nav.page) {
    head(TABS.indexOf(nav.page), TABS.indexOf(read()))
    setNav({ page: read(), dialog: null })
  }
})
export const useNav = () =>
  useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => {
        ls.delete(l)
      }
    },
    () => nav,
  )
export const useSeg = (tab, first) => [
  useNav().seg[tab] ?? first,
  (s) => {
    setNav({ seg: { ...nav.seg, [tab]: s } })
    scrollTo(0, 0)
  },
]
