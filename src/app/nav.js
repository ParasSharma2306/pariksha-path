import { useSyncExternalStore } from 'react'

export const TABS = ['today', 'syllabus', 'practice', 'progress']
const read = () => {
  const p = location.pathname.split('/')[1]
  return p === 'about' || TABS.includes(p) ? p : 'today'
}

let nav = { page: read(), seg: {}, subject: null, dialog: null, quick: null }
const ls = new Set()
export const setNav = (x) => {
  nav = { ...nav, ...x }
  for (const l of ls) l()
}
/** Addresses only ever name a page, so analytics cannot see subjects or marks. */
export function go(page, seg, more = {}) {
  if (read() !== page || location.pathname === '/') history.pushState(null, '', `/${page}`)
  setNav({ ...more, page, dialog: null, seg: seg && page !== 'about' ? { ...nav.seg, [page]: seg } : nav.seg })
  scrollTo(0, 0)
}
addEventListener('popstate', () => setNav({ page: read(), dialog: null }))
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
