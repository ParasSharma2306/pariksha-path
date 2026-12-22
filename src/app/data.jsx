import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import packs from 'virtual:packs'
import main from '../../exams/2027-main.json'
import { daysBetween, today } from '../engine/dates'
import { buildSubject } from '../engine/subject'
import { useAppState } from '../storage/store'

export const PACKS = packs
export const OFFICIAL = main.papers
export const EXAM_SOURCE = main.source
const CACHE = 'packs-v1'
const loaded = new Map()

/** Fetches a pack and keeps a copy for offline use. An older cached copy is used if the network fails. */
export async function loadPack(id) {
  const info = PACKS.find((p) => p.id === id)
  if (!info) return null
  if (loaded.has(id)) return loaded.get(id)
  const cache = 'caches' in self ? await caches.open(CACHE).catch(() => null) : null
  const key = `/pack-cache/${id}`
  const old = await cache?.match(key)
  let pack = null
  if (old && old.headers.get('x-pack-url') === info.url) pack = await old.json()
  else {
    try {
      const res = await fetch(info.url)
      if (!res.ok) throw new Error(String(res.status))
      const body = await res.text()
      pack = JSON.parse(body)
      await cache
        ?.put(key, new Response(body, { headers: { 'content-type': 'application/json', 'x-pack-url': info.url } }))
        .catch(() => undefined)
    } catch {
      pack = old ? await old.json() : null
    }
  }
  if (pack) loaded.set(id, pack)
  return pack
}

export const officialExam = (cls, code) => (code ? OFFICIAL.find((e) => e.class === cls && e.code === code) : undefined)
export const examFor = (s, state) => {
  const own = state.exams[s.id]
  if (own !== undefined) return own
  const e = officialExam(s.class, s.code)
  return e ? { date: e.date, start: e.start, minutes: e.minutes } : null
}

const Ctx = createContext(null)
export const useData = () => useContext(Ctx)

export function DataProvider({ children }) {
  const state = useAppState()
  const [version, bump] = useState(0)
  const [ready, setReady] = useState(false)
  const [day, setDay] = useState(today)
  const wanted = state.profile.subjects
  const key = wanted.join()
  useEffect(() => {
    let live = true
    const go = () =>
      void Promise.all(wanted.map(loadPack)).then(() => {
        if (live) {
          bump((n) => n + 1)
          setReady(true)
        }
      })
    go()
    addEventListener('online', go)
    return () => {
      live = false
      removeEventListener('online', go)
    }
  }, [key])
  useEffect(() => {
    const check = () => setDay(today())
    const t = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  const value = useMemo(() => {
    const isCustom = (id) => state.custom.some((c) => c.id === id)
    const subjects = wanted
      .filter((id) => loaded.has(id) || isCustom(id))
      .map((id) => buildSubject(id, loaded.get(id) ?? null, state))
    const byId = new Map(subjects.map((s) => [s.id, s]))
    const names = new Map(subjects.flatMap((s) => s.chapters.map((c) => [c.id, c.name])))
    const exam = (id) => {
      const s = byId.get(id)
      return s ? examFor(s, state) : null
    }
    return {
      subjects,
      day,
      ready,
      missing: wanted.filter((id) => !loaded.has(id) && !isCustom(id)),
      exam,
      examDays: (id) => {
        const e = exam(id)
        return e ? daysBetween(day, e.date) : null
      },
      subject: (id) => (id ? byId.get(id) : undefined),
      chapterName: (id) => (id ? names.get(id) : undefined),
    }
  }, [state, version, day, ready, key])
  return <Ctx value={value}>{children}</Ctx>
}
