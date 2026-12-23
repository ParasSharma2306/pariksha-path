import { addDays, daysBetween, inDays } from './dates'
import { chapterDue, lastTouch } from './revision'
import { examined, mastery } from './subject'

/** Used only to rank chapters whose marks CBSE has not published. Never shown as a mark. */
export const NEUTRAL_MARKS = 6

/**
 * marks × low mastery × days since revision, boosted by mistakes and a nearer exam.
 * `due`: a chapter that is time to revise counts as partly forgotten, even if every step is ticked.
 */
export function taskScore(i) {
  if (i.daysToExam !== null && i.daysToExam < 0) return 0
  const marks = i.marks ?? NEUTRAL_MARKS
  const low = Math.max(1 - Math.min(1, Math.max(0, i.mastery)) + 0.05, i.due ? 0.4 : 0)
  const stale = 1 + Math.min(i.daysSinceRevision ?? 14, 30) / 15
  const mistakes = 1 + Math.min(i.mistakes, 5) * 0.15
  const exam = i.daysToExam === null ? 1 : 1 + 30 / (i.daysToExam + 10)
  return marks * low * stale * mistakes * exam
}

/** 8, 11, 18 and 80 to 89 start with a vowel sound. */
export const group = (n) => `${/^(8|11$|18$)/.test(String(n)) ? 'an' : 'a'} ${n}-mark group`

/** Most telling part first, because a small phone shows only two lines of it. */
export function reason(i) {
  const parts = []
  if (i.marks !== null) parts.push(i.sharedBy > 1 ? `In ${group(i.marks)}` : `Worth ${i.marks} marks`)
  else parts.push('Marks not published by CBSE')
  if (i.daysToExam !== null && i.daysToExam >= 0) parts.push(`exam ${inDays(i.daysToExam)}`)
  if (i.mistakes > 0) parts.push(`${i.mistakes} logged ${i.mistakes === 1 ? 'mistake' : 'mistakes'}`)
  if (i.mastery <= 0.001) parts.push('not started')
  else if (i.daysSinceRevision !== null)
    parts.push(i.daysSinceRevision === 0 ? 'last done today' : `last done ${inDays(-i.daysSinceRevision)}`)
  return parts.join(', ') + '.'
}

export const nextStep = (c) =>
  !c?.study
    ? { step: 'study', action: 'Study', minutes: 45 }
    : !c.pyq
      ? { step: 'pyq', action: 'PYQs on', minutes: 40 }
      : { step: 'rev', action: 'Revise', minutes: 25 }

export function suggestions(subjects, state, examDays, day) {
  const out = []
  for (const subject of subjects) {
    const daysToExam = examDays(subject.id)
    for (const c of examined(subject.chapters)) {
      const st = state.chapters[c.id]
      const own = subject.groups.find((g) => g.id === c.groupId)
      const last = lastTouch(st),
        due = chapterDue(st, daysToExam === null ? null : addDays(day, daysToExam))
      const input = {
        marks: own?.marks ?? null,
        sharedBy: own ? examined(own.chapters).length : 1,
        mastery: mastery(st),
        daysSinceRevision: last ? Math.max(0, daysBetween(last, day)) : null,
        mistakes: state.mistakes.filter((m) => m.chapterId === c.id).length,
        daysToExam,
        due: due !== null && due <= day,
      }
      const score = taskScore(input)
      if (score > 0)
        out.push({
          subject,
          chapterId: c.id,
          name: c.name,
          marks: input.marks,
          ...nextStep(st),
          why: reason(input),
          score,
        })
    }
  }
  return out.sort((a, b) => b.score - a.score)
}

/** The best three, without two from the same subject while another subject still has work. */
export function topThree(list) {
  const picked = []
  for (const s of list) if (picked.length < 3 && !picked.some((p) => p.subject.id === s.subject.id)) picked.push(s)
  for (const s of list) if (picked.length < 3 && !picked.includes(s)) picked.push(s)
  return picked
}
