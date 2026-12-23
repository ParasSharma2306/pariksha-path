import { averageMastery, examined, mastery, subjectProgress } from './subject'
import { streak } from './planner'

/**
 * The numbers on the progress picture. No name, class, marks, mistakes or dates.
 * A subject the student named could say anything, so it is only "Other subject". CBSE subjects keep CBSE's name.
 */
export function shareData(subjects, state, day) {
  const chapters = subjects.flatMap((s) => examined(s.chapters))
  const rows = subjects.map((s) => ({
    name: s.pack ? s.pack.short : 'Other subject',
    value: s.pack ? subjectProgress(s, state) : averageMastery(s.chapters, state),
  }))
  return {
    covered: subjects.length ? subjects.reduce((a, s) => a + subjectProgress(s, state), 0) / subjects.length : 0,
    chapters: chapters.length,
    solid: chapters.filter((c) => mastery(state.chapters[c.id]) >= 0.7).length,
    streak: streak(state.activity, day),
    hours: Math.round(state.sessions.reduce((a, x) => a + x.minutes, 0) / 60),
    subjects: rows.sort((a, b) => b.value - a.value),
  }
}
