import { useSyncExternalStore } from 'react'

let saved = null
const ls = new Set()
const set = (p) => {
  saved = p
  for (const l of ls) l()
}
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  set(e)
})
addEventListener('appinstalled', () => set(null))
export const useInstall = () =>
  useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => {
        ls.delete(l)
      }
    },
    () => saved,
  )
export const install = () => {
  const p = saved
  set(null)
  void p?.prompt()
}
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
export const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
