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
const coming = new Map()

/** Fetches a pack and keeps a copy for offline use. An older cached copy is used if the network fails. */
export function loadPack(id) {
  if (loaded.has(id)) return Promise.resolve(loaded.get(id))
  // Asked for twice at once, it is still fetched once.
  if (!coming.has(id))
    coming.set(
      id,
      fetchPack(id).finally(() => coming.delete(id)),
    )
  return coming.get(id)
}
async function fetchPack(id) {
  const info = PACKS.find((p) => p.id === id)
  if (!info) return null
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
  // The subjects of the last load that finished, whether or not every one of them arrived.
  const [tried, setTried] = useState(null)
  const [day, setDay] = useState(today)
  const wanted = state.profile.subjects
  const key = wanted.join()
  useEffect(() => {
    let live = true
    const go = () =>
      void Promise.all(wanted.map(loadPack)).then(() => {
        if (live) setTried([...wanted])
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
    const isCustom = (id) => state.custom.some((c) => c.id === id),
      have = (id) => loaded.has(id) || isCustom(id),
      ready = !!tried && (tried.join() === key || wanted.every(have))
    // While new subjects load, show the ones that were there before, and not a list that is half full.
    const subjects = wanted
      .filter((id) => have(id) && (ready || tried?.includes(id)))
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
      missing: ready ? wanted.filter((id) => !have(id)) : [],
      exam,
      examDays: (id) => {
        const e = exam(id)
        return e ? daysBetween(day, e.date) : null
      },
      subject: (id) => (id ? byId.get(id) : undefined),
      chapterName: (id) => (id ? names.get(id) : undefined),
    }
  }, [state, day, tried, key])
  return <Ctx value={value}>{children}</Ctx>
}
