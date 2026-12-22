export const noEdits = () => ({ names: {}, removed: [], units: [], chapters: [] })

/** Lays the student's own edits over a pack. The pack itself never changes. */
export function buildSubject(id, pack, state) {
  const e = state.edits[id] ?? noEdits()
  const custom = state.custom.find((c) => c.id === id)
  const gone = new Set(e.removed)
  const name = (key, fallback) => e.names[key] ?? fallback
  const base = [
    ...(pack?.units ?? []).map((u) => ({
      id: u.id,
      name: u.name,
      groupId: u.weightGroup,
      custom: false,
      own: u.chapters,
    })),
    ...e.units.map((u) => ({ id: u.id, name: u.name, groupId: null, custom: true, own: [] })),
  ]
  const units = base
    .filter((u) => !gone.has(u.id))
    .map((u) => ({
      id: u.id,
      name: name(u.id, u.name),
      groupId: u.groupId,
      custom: u.custom,
      chapters: [
        ...u.own.map((c) => ({ ...c, custom: false })),
        ...e.chapters
          .filter((c) => c.unitId === u.id)
          .map((c) => ({ id: c.id, name: c.name, assessed: 'full', custom: true })),
      ]
        .filter((c) => !gone.has(c.id))
        .map((c) => ({ ...c, name: name(c.id, c.name), unitId: u.id, groupId: u.groupId })),
    }))
  const groups = (pack?.weightGroups ?? [])
    .map((g) => {
      const us = units.filter((u) => u.groupId === g.id)
      const chapters = us.flatMap((u) => u.chapters)
      const assessed = chapters.filter((c) => c.assessed !== 'none')
      return {
        id: g.id,
        marks: g.marks,
        units: us,
        chapters,
        name: assessed.length === 1 ? assessed[0].name : us.map((u) => u.name).join(' + '),
      }
    })
    .filter((g) => g.chapters.length)
  return {
    id,
    pack,
    units,
    groups,
    custom: !pack,
    name: state.names[id] ?? pack?.short ?? custom?.name ?? id,
    full: pack?.name ?? custom?.name ?? id,
    code: pack?.code ?? custom?.code ?? null,
    class: pack?.class ?? custom?.class ?? state.profile.class,
    chapters: units.flatMap((u) => u.chapters),
    theoryMarks: pack?.theory.marks ?? null,
    internalMarks: (pack?.other ?? []).reduce((a, o) => a + (o.marks ?? 0), 0),
    cards: [
      ...(pack?.cards ?? []),
      ...state.cards
        .map((c) => ({ ...c, kind: 'formula', reviewers: ['you'] }))
        .filter((c) => units.some((u) => u.chapters.some((x) => x.id === c.chapterId))),
    ],
  }
}

/** 0 to 1. The three ticks add up to 1. Marking a chapter shaky or okay lowers it, so it is suggested again. */
export const mastery = (c) =>
  !c ? 0 : ((c.study ? 0.4 : 0) + (c.pyq ? 0.35 : 0) + (c.rev ? 0.25 : 0)) * ({ 1: 0.75, 2: 0.9 }[c.conf] ?? 1)

export const examined = (chapters) => chapters.filter((c) => c.assessed !== 'none')
export const averageMastery = (chapters, state) => {
  const list = examined(chapters)
  return list.length ? list.reduce((a, c) => a + mastery(state.chapters[c.id]), 0) / list.length : 0
}
/** Weighted by marks where CBSE publishes them, otherwise a plain average. */
export function subjectProgress(s, state) {
  const known = s.groups.length > 0 && s.groups.every((g) => g.marks !== null)
  const extra = s.units.filter((u) => u.custom).flatMap((u) => u.chapters)
  if (!known || extra.length) return averageMastery(s.chapters, state)
  const total = s.groups.reduce((a, g) => a + g.marks, 0)
  return total ? s.groups.reduce((a, g) => a + g.marks * averageMastery(g.chapters, state), 0) / total : 0
}
export const LEVELS = ['Not started', 'Started', 'Getting there', 'Strong', 'Solid']
export const level = (m) => (m <= 0.001 ? 0 : m < 0.4 ? 1 : m < 0.7 ? 2 : m < 0.9 ? 3 : 4)
