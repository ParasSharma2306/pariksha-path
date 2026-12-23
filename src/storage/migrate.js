export const VERSION = 1
export const emptyState = () => ({
  version: VERSION,
  profile: { ready: false, class: 10, stream: '', subjects: [], dailyMinutes: 120, weekendMinutes: null },
  custom: [],
  names: {},
  edits: {},
  exams: {},
  chapters: {},
  notes: {},
  learn: {},
  tasks: [],
  sessions: [],
  activity: {},
  carriedOn: '',
  checks: {},
  cards: [],
  mistakes: [],
  reviews: [],
  mocks: [],
  calc: { count: 5, target: 80, must: null, rows: {} },
  second: { picks: [], date: null },
  timer: null,
  prefs: { theme: 'auto', accent: null, motion: true, hover: true, lowPower: false },
  lastBackup: null,
})
/** `migrations[n]` turns version n into n + 1. Add one whenever the format changes, with a test. */
export const migrations = {}

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x)
export class NewerDataError extends Error {}

/** Any saved or imported data comes through here. Throws rather than guess. */
export function migrate(input, steps = migrations, target = VERSION) {
  if (!isObject(input) || !Number.isInteger(input.version)) throw new Error('This is not a Pariksha Path file.')
  let s = input
  if (s.version > target) throw new NewerDataError('This data was saved by a newer version. Reload the page to update.')
  while (s.version < target) {
    const v = s.version,
      step = steps[v]
    if (!step) throw new Error(`No way to update data from version ${v}.`)
    s = { ...step(s), version: v + 1 }
  }
  // Fill in fields that did not exist yet, and reject any of the wrong shape.
  const base = emptyState(),
    out = { ...base }
  for (const [k, def] of Object.entries(base)) {
    const got = s[k]
    if (got === undefined) continue
    if (Array.isArray(def) !== Array.isArray(got) || (isObject(def) && !isObject(got)))
      throw new Error(`The "${k}" part of this file is damaged.`)
    out[k] = isObject(def) && ['profile', 'calc', 'second', 'prefs'].includes(k) ? { ...def, ...got } : got
  }
  const p = out.profile
  if (!Array.isArray(p.subjects) || !p.subjects.every((x) => typeof x === 'string'))
    throw new Error('The subject list in this file is damaged.')
  return out
}

/**
 * A stricter check for a file the student picks: every entry must be readable, or a screen could break
 * after it has replaced good data. It asks for no more than the screens need. Saved data is not checked this way, because it must always open.
 */
export function checkFile(state) {
  const lists = {
    custom: [],
    tasks: ['date'],
    sessions: ['date'],
    cards: [],
    mistakes: ['date'],
    reviews: ['due'],
    mocks: ['date'],
  }
  const bad = (k) => new Error(`The "${k}" part of this file is damaged.`)
  for (const [k, days] of Object.entries(lists))
    for (const x of state[k]) if (!isObject(x) || days.some((d) => typeof x[d] !== 'string')) throw bad(k)
  for (const k of ['edits', 'exams', 'chapters'])
    for (const x of Object.values(state[k])) if (!isObject(x) && x !== null) throw bad(k)
  for (const x of Object.values(state.notes)) if (typeof x !== 'string') throw bad('notes')
  for (const x of Object.values(state.learn)) if (!isObject(x) || typeof x.due !== 'string') throw bad('learn')
  return state
}
