import type { AppState, Assessed, Card, ChapterState, Pack, SubjectEdits } from './types'

export type Chapter = { id: string; name: string; assessed: Assessed; note?: string; unitId: string; groupId: string | null; custom: boolean }
export type Unit = { id: string; name: string; groupId: string | null; chapters: Chapter[]; custom: boolean }
export type Group = { id: string; name: string; marks: number | null; units: Unit[]; chapters: Chapter[] }
export type Subject = {
  id: string; name: string; full: string; code: string | null; class: number; custom: boolean; pack: Pack | null
  units: Unit[]; groups: Group[]; chapters: Chapter[]; theoryMarks: number | null; internalMarks: number; cards: Card[]
}
export const noEdits = (): SubjectEdits => ({ names: {}, removed: [], units: [], chapters: [] })

/** Lays the student's own edits over a pack. The pack itself never changes. */
export function buildSubject(id: string, pack: Pack | null, state: AppState): Subject {
  const e = state.edits[id] ?? noEdits()
  const custom = state.custom.find((c) => c.id === id)
  const gone = new Set(e.removed)
  const name = (key: string, fallback: string) => e.names[key] ?? fallback
  const base = [
    ...(pack?.units ?? []).map((u) => ({ id: u.id, name: u.name, groupId: u.weightGroup, custom: false, own: u.chapters })),
    ...e.units.map((u) => ({ id: u.id, name: u.name, groupId: null, custom: true, own: [] })),
  ]
  const units: Unit[] = base.filter((u) => !gone.has(u.id)).map((u) => ({
    id: u.id, name: name(u.id, u.name), groupId: u.groupId, custom: u.custom,
    chapters: [
      ...u.own.map((c) => ({ ...c, custom: false })),
      ...e.chapters.filter((c) => c.unitId === u.id).map((c) => ({ id: c.id, name: c.name, assessed: 'full' as const, custom: true })),
    ].filter((c) => !gone.has(c.id)).map((c) => ({ ...c, name: name(c.id, c.name), unitId: u.id, groupId: u.groupId })),
  }))
  const groups: Group[] = (pack?.weightGroups ?? []).map((g) => {
    const us = units.filter((u) => u.groupId === g.id)
    const chapters = us.flatMap((u) => u.chapters)
    const assessed = chapters.filter((c) => c.assessed !== 'none')
    return { id: g.id, marks: g.marks, units: us, chapters, name: assessed.length === 1 ? assessed[0]!.name : us.map((u) => u.name).join(' + ') }
  }).filter((g) => g.chapters.length)
  return {
    id, pack, units, groups, custom: !pack,
    name: state.names[id] ?? pack?.short ?? custom?.name ?? id,
    full: pack?.name ?? custom?.name ?? id,
    code: pack?.code ?? custom?.code ?? null,
    class: pack?.class ?? custom?.class ?? state.profile.class,
    chapters: units.flatMap((u) => u.chapters),
    theoryMarks: pack?.theory.marks ?? null,
    internalMarks: (pack?.other ?? []).reduce((a, o) => a + (o.marks ?? 0), 0),
    cards: [
      ...(pack?.cards ?? []),
      ...state.cards.map((c) => ({ ...c, kind: 'formula' as const, reviewers: ['you'] })).filter((c) => units.some((u) => u.chapters.some((x) => x.id === c.chapterId))),
    ],
  }
}

/** 0 to 1. Ticks make up 85%, confidence the last 15%. */
export const mastery = (c: ChapterState | undefined) =>
  !c ? 0 : (c.study ? 0.35 : 0) + (c.pyq ? 0.3 : 0) + (c.rev ? 0.2 : 0) + (c.conf ? (c.conf - 1) * 0.075 : 0)

export const examined = (chapters: Chapter[]) => chapters.filter((c) => c.assessed !== 'none')
export const averageMastery = (chapters: Chapter[], state: AppState) => {
  const list = examined(chapters)
  return list.length ? list.reduce((a, c) => a + mastery(state.chapters[c.id]), 0) / list.length : 0
}
/** Weighted by marks where CBSE publishes them, otherwise a plain average. */
export function subjectProgress(s: Subject, state: AppState) {
  const known = s.groups.length > 0 && s.groups.every((g) => g.marks !== null)
  const extra = s.units.filter((u) => u.custom).flatMap((u) => u.chapters)
  if (!known || extra.length) return averageMastery(s.chapters, state)
  const total = s.groups.reduce((a, g) => a + g.marks!, 0)
  return total ? s.groups.reduce((a, g) => a + g.marks! * averageMastery(g.chapters, state), 0) / total : 0
}
export const LEVELS = ['Not started', 'Started', 'Getting there', 'Strong', 'Solid'] as const
export const level = (m: number) => (m <= 0.001 ? 0 : m < 0.4 ? 1 : m < 0.7 ? 2 : m < 0.9 ? 3 : 4)
