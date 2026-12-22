import { daysBetween, inDays } from './dates'
import { examined, mastery, type Subject } from './subject'
import type { AppState } from './types'

export type ScoreInput = {
  marks: number | null
  sharedBy: number
  mastery: number
  daysSinceRevision: number | null
  mistakes: number
  daysToExam: number | null
}
/** Used only to rank chapters whose marks CBSE has not published. Never shown as a mark. */
export const NEUTRAL_MARKS = 6

/** marks × low mastery × days since revision, boosted by mistakes and a nearer exam. */
export function taskScore(i: ScoreInput): number {
  if (i.daysToExam !== null && i.daysToExam < 0) return 0
  const marks = i.marks ?? NEUTRAL_MARKS
  const low = 1 - Math.min(1, Math.max(0, i.mastery)) + 0.05
  const stale = 1 + Math.min(i.daysSinceRevision ?? 14, 30) / 15
  const mistakes = 1 + Math.min(i.mistakes, 5) * 0.15
  const exam = i.daysToExam === null ? 1 : 1 + 30 / (i.daysToExam + 10)
  return marks * low * stale * mistakes * exam
}

export function reason(i: ScoreInput): string {
  const parts: string[] = []
  if (i.marks !== null) parts.push(i.sharedBy > 1 ? `Part of a ${i.marks}-mark group` : `Worth ${i.marks} marks`)
  else parts.push('Marks not published by CBSE')
  if (i.mastery <= 0.001) parts.push('not started yet')
  else if (i.daysSinceRevision !== null) parts.push(i.daysSinceRevision === 0 ? 'last touched today' : `last touched ${inDays(-i.daysSinceRevision)}`)
  if (i.mistakes > 0) parts.push(`${i.mistakes} logged ${i.mistakes === 1 ? 'mistake' : 'mistakes'}`)
  if (i.daysToExam !== null && i.daysToExam >= 0) parts.push(`exam ${inDays(i.daysToExam)}`)
  return parts.join(', ') + '.'
}

export type Suggestion = { subject: Subject; chapterId: string; name: string; action: string; step: 'study' | 'pyq' | 'rev'; why: string; score: number; minutes: number }

export const nextStep = (c: { study?: string; pyq?: string } | undefined) =>
  !c?.study ? { step: 'study' as const, action: 'Study', minutes: 45 } : !c.pyq ? { step: 'pyq' as const, action: 'Do past questions on', minutes: 40 } : { step: 'rev' as const, action: 'Revise', minutes: 25 }

export function suggestions(subjects: Subject[], state: AppState, examDays: (id: string) => number | null, day: string): Suggestion[] {
  const out: Suggestion[] = []
  for (const subject of subjects) {
    const daysToExam = examDays(subject.id)
    for (const c of examined(subject.chapters)) {
      const st = state.chapters[c.id]
      const group = subject.groups.find((g) => g.id === c.groupId)
      const last = [st?.study, st?.pyq, st?.rev].filter((x): x is string => !!x).sort().at(-1)
      const input: ScoreInput = {
        marks: group?.marks ?? null, sharedBy: group ? examined(group.chapters).length : 1, mastery: mastery(st),
        daysSinceRevision: last ? Math.max(0, daysBetween(last, day)) : null,
        mistakes: state.mistakes.filter((m) => m.chapterId === c.id).length, daysToExam,
      }
      const score = taskScore(input)
      if (score > 0) out.push({ subject, chapterId: c.id, name: c.name, ...nextStep(st), why: reason(input), score })
    }
  }
  return out.sort((a, b) => b.score - a.score)
}

/** The best three, without two from the same subject while another subject still has work. */
export function topThree(list: Suggestion[]): Suggestion[] {
  const picked: Suggestion[] = []
  for (const s of list) if (picked.length < 3 && !picked.some((p) => p.subject.id === s.subject.id)) picked.push(s)
  for (const s of list) if (picked.length < 3 && !picked.includes(s)) picked.push(s)
  return picked
}
