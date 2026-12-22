import { addDays, daysBetween, today } from '../engine/dates'
import { uid } from '../engine/planner'
import { firstDue } from '../engine/revision'
import { noEdits } from '../engine/subject'
import { store, update } from '../storage/store'
import { toast } from '../ui/toast'

export const active = (s, day) => ({ ...s, activity: { ...s.activity, [day]: (s.activity[day] ?? 0) + 1 } })
export const patch = (x) => update((s) => ({ ...s, ...x }))

export function tick(id, key) {
  const day = today()
  update((s) => {
    const c = s.chapters[id] ?? {}
    const next = { ...s, chapters: { ...s.chapters, [id]: { ...c, [key]: c[key] ? undefined : day } } }
    return c[key] ? next : active(next, day)
  })
}
export const revisedToday = (id) => {
  const day = today()
  update((s) => active({ ...s, chapters: { ...s.chapters, [id]: { ...s.chapters[id], rev: day } } }, day))
}
export function allDone(id) {
  const day = today()
  update((s) => {
    const c = s.chapters[id] ?? {},
      full = c.study && c.pyq && c.rev
    const v = full ? { conf: c.conf } : { conf: c.conf, study: c.study ?? day, pyq: c.pyq ?? day, rev: c.rev ?? day }
    const n = { ...s, chapters: { ...s.chapters, [id]: v } }
    return full ? n : active(n, day)
  })
}
export const confidence = (id, conf) =>
  update((s) => ({
    ...s,
    chapters: { ...s.chapters, [id]: { ...s.chapters[id], conf: s.chapters[id]?.conf === conf ? undefined : conf } },
  }))
export const edit = (subjectId, fn) =>
  update((s) => ({ ...s, edits: { ...s.edits, [subjectId]: fn(s.edits[subjectId] ?? noEdits()) } }))

export const addTask = (t) => {
  const id = uid()
  update((s) => ({ ...s, tasks: [...s.tasks, { ...t, id, done: false }] }))
}
export const editTask = (id, x) =>
  update((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...x } : t)) }))
export const toggleTask = (id) => {
  const day = today()
  update((s) => {
    const t = s.tasks.find((x) => x.id === id)
    if (!t) return s
    const n = { ...s, tasks: s.tasks.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }
    return t.done ? n : active(n, day)
  })
}
/** Deletes from a list in the saved state, and offers to put it back in the same place. */
export function remove(key, id, what) {
  const at = store.state[key].findIndex((x) => x.id === id),
    item = store.state[key][at]
  if (!item) return
  update((s) => ({ ...s, [key]: s[key].filter((x) => x.id !== id) }))
  toast(`${what} deleted.`, () =>
    update((s) =>
      s[key].some((x) => x.id === id) ? s : { ...s, [key]: [...s[key].slice(0, at), item, ...s[key].slice(at)] },
    ),
  )
}

/** A logged mistake also joins the revision queue. */
export function logMistakes(list, examOf) {
  const day = today()
  const made = list.map(({ label, ref, ...m }) => ({
    m: { ...m, ...(ref && { ref }), id: uid(), date: day },
    label,
    ref,
    rid: uid(),
  }))
  update((s) => {
    const reviews = made
      .filter((x) => x.m.chapterId)
      .map((x) => ({
        id: x.rid,
        subjectId: x.m.subjectId,
        chapterId: x.m.chapterId,
        label: x.label || x.m.note || 'Question you missed',
        ref: x.ref,
        stage: 0,
        due: firstDue(day, examOf(x.m.subjectId)),
        missedOn: day,
      }))
    return active(
      { ...s, mistakes: [...s.mistakes, ...made.map((x) => x.m)], reviews: [...s.reviews, ...reviews] },
      day,
    )
  })
}

/* ---------- timer ---------- */
export const newTimer = (focus, rest, link = {}) => ({
  id: uid(),
  phase: 'focus',
  focus,
  rest,
  endsAt: null,
  left: focus * 60_000,
  ...link,
})
export const setTimer = (t) => patch({ timer: t })
export const startTimer = (t) => {
  const now = Date.now()
  setTimer({ ...t, endsAt: now + t.left })
}
export const pauseTimer = () => {
  const now = Date.now()
  update((s) =>
    s.timer?.endsAt ? { ...s, timer: { ...s.timer, left: Math.max(0, s.timer.endsAt - now), endsAt: null } } : s,
  )
}

/** Ends the current phase. Focus time of a minute or more is logged once, even with two tabs open. */
export function endPhase(id, now = Date.now()) {
  const day = today(),
    nextId = uid()
  update((s) => {
    const t = s.timer
    if (!t || t.id !== id) return s
    const left = t.endsAt ? Math.max(0, t.endsAt - now) : t.left
    const minutes = Math.min(t.focus, Math.round((t.focus * 60_000 - left) / 60_000))
    const { subjectId, chapterId, taskId } = t
    const timer =
      t.phase === 'focus'
        ? { ...t, id: nextId, phase: 'break', endsAt: null, left: t.rest * 60_000 }
        : { ...t, id: nextId, phase: 'focus', endsAt: null, left: t.focus * 60_000 }
    if (t.phase === 'break' || minutes < 1) return { ...s, timer }
    return active(
      { ...s, timer, sessions: [...s.sessions, { id: t.id, date: day, minutes, subjectId, chapterId, taskId }] },
      day,
    )
  })
}
export const daysSince = (d) => (d ? daysBetween(d, today()) : null)
export const tomorrow = () => addDays(today(), 1)
