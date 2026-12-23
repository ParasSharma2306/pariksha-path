import { NEUTRAL_MARKS } from './score'
import { examined, mastery } from './subject'

/** What is left before one exam: chapters to look at again, mistakes, and questions that are due. */
export function eve(subject, state, day, examDate) {
  const mistakes = state.mistakes.filter((m) => m.subjectId === subject.id)
  const rows = examined(subject.chapters).map((c) => {
    const st = state.chapters[c.id],
      m = mastery(st),
      marks = subject.groups.find((g) => g.id === c.groupId)?.marks ?? null,
      missed = mistakes.filter((x) => x.chapterId === c.id).length
    return {
      id: c.id,
      name: c.name,
      marks,
      mastery: m,
      missed,
      today: st?.rev === day,
      // Marks that could still be lost, more so where mistakes were made.
      score: (marks ?? NEUTRAL_MARKS) * (1.05 - m) * (1 + Math.min(missed, 5) * 0.3),
    }
  })
  rows.sort((a, b) => b.score - a.score)
  const until = examDate && examDate >= day ? examDate : day
  return {
    weak: rows.filter((r) => r.mastery > 0.001 && (r.mastery < 0.9 || r.missed || r.today)),
    fresh: rows.filter((r) => r.mastery <= 0.001),
    mistakes: [...mistakes].sort((a, b) => b.marks - a.marks || (a.date < b.date ? 1 : -1)),
    due: state.reviews
      .filter((r) => r.subjectId === subject.id && r.due <= until)
      .sort((a, b) => (a.due < b.due ? -1 : 1)),
  }
}
