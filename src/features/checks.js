import { update } from '../storage/store'

/** The student's own checklist, or the one from the pack until they change it. */
export const checksOf = (s, state) =>
  state.checks[s.id] ??
  (s.pack?.checklists ?? []).flatMap((l) =>
    l.items.map((i) => ({ id: `${l.id}/${i.id}`, text: i.text, kind: l.kind, done: false })),
  )
export const setChecks = (s, fn) => update((st) => ({ ...st, checks: { ...st.checks, [s.id]: fn(checksOf(s, st)) } }))
