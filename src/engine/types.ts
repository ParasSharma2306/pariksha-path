export type Source = { url: string | null; page?: number; verifiedOn: string | null; status: 'verified' | 'unverified' }
export type Assessed = 'full' | 'partial' | 'none'
export type PackChapter = { id: string; name: string; assessed: Assessed; note?: string }
export type PackUnit = { id: string; name: string; weightGroup: string | null; chapters: PackChapter[]; source: Source }
export type ChecklistKind = 'practical' | 'viva' | 'project' | 'internal'
export type Card = { id: string; chapterId: string; kind: 'formula' | 'definition'; front: string; back: string; reviewers: string[] }
export type SectionType = 'mcq' | 'very-short' | 'short' | 'case' | 'long'
export type Section = { name: string; type: SectionType; count: number; marks: number }
export type WrittenQuestion = {
  id: string; version: number; chapterId: string; type: SectionType; difficulty: Difficulty; marks: number
  question: string; answer: string; distractors?: string[]; steps: Step[]; author: string; reviewers: string[]
}
export type Pack = {
  id: string; class: number; code: string | null; name: string; short: string; note?: string
  theory: { marks: number | null; minutes: number | null; source: Source }
  other: { kind: 'practical' | 'project' | 'internal'; marks: number | null; source: Source }[]
  countsInAggregate: boolean
  weightGroups: { id: string; marks: number | null; source: Source }[]
  units: PackUnit[]
  checklists: { id: string; kind: ChecklistKind; title: string; items: { id: string; text: string }[]; source: Source }[]
  cards: Card[]
  papers: { label: string; url: string }[]
  blueprint?: { source: Source; sections: Section[] }
  questions: WrittenQuestion[]
}
export type PackInfo = { id: string; class: number; code: string | null; name: string; short: string; url: string }

export type Difficulty = 'easy' | 'moderate' | 'difficult' | 'boss'
export const DIFFICULTIES: Difficulty[] = ['easy', 'moderate', 'difficult', 'boss']
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Easy', moderate: 'Moderate', difficult: 'Difficult', boss: 'Boss' }
export type Step = { text: string; marks: number }

export type ChapterState = { study?: string; pyq?: string; rev?: string; conf?: 1 | 2 | 3 }
export type Task = { id: string; date: string; title: string; subjectId?: string; chapterId?: string; minutes: number; done: boolean; carriedFrom?: string }
export type FocusSession = { id: string; date: string; minutes: number; subjectId?: string; chapterId?: string; taskId?: string }
export type ReasonId = 'silly' | 'units' | 'diagram' | 'misread' | 'concept' | 'formula' | 'time' | 'presentation' | 'other'
export const REASONS: { id: ReasonId; label: string }[] = [
  { id: 'silly', label: 'Silly mistake' }, { id: 'units', label: 'Missing units' }, { id: 'diagram', label: 'Diagram or labels' },
  { id: 'misread', label: "Didn't read the question" }, { id: 'concept', label: 'Concept not clear' }, { id: 'formula', label: 'Forgot the formula' },
  { id: 'time', label: 'Ran out of time' }, { id: 'presentation', label: 'Steps or presentation' }, { id: 'other', label: 'Something else' },
]
export type QuestionRef = { g: string; v: number; s: number; d: Difficulty }
export type Mistake = { id: string; date: string; subjectId: string; chapterId?: string; reason: ReasonId; marks: number; note: string }
export type ReviewItem = { id: string; subjectId: string; chapterId: string; label: string; ref?: QuestionRef; stage: number; due: string; missedOn: string }
export type Mock = { id: string; group: string; date: string; subjectId: string; got: number; max: number }
export type CheckItem = { id: string; text: string; kind: ChecklistKind; due?: string; done: boolean }
export type SubjectEdits = {
  names: Record<string, string>
  removed: string[]
  units: { id: string; name: string }[]
  chapters: { id: string; name: string; unitId: string }[]
}
export type CustomSubject = { id: string; name: string; code: string | null; class: number }
export type ExamEntry = { date: string; start: string; minutes: number }
export type TimerState = { id: string; phase: 'focus' | 'break'; focus: number; rest: number; endsAt: number | null; left: number; subjectId?: string; chapterId?: string; taskId?: string }
export type Prefs = { theme: string; accent: string | null; motion: boolean; hover: boolean; lowPower: boolean }

export type AppState = {
  version: number
  profile: { ready: boolean; class: number; stream: string; subjects: string[]; dailyMinutes: number }
  custom: CustomSubject[]
  names: Record<string, string>
  edits: Record<string, SubjectEdits>
  exams: Record<string, ExamEntry | null>
  chapters: Record<string, ChapterState>
  tasks: Task[]
  sessions: FocusSession[]
  activity: Record<string, number>
  carriedOn: string
  checks: Record<string, CheckItem[]>
  cards: { id: string; chapterId: string; front: string; back: string }[]
  mistakes: Mistake[]
  reviews: ReviewItem[]
  mocks: Mock[]
  calc: { count: number; target: number; must: string | null; rows: Record<string, { theory: number | null; internal: number | null }> }
  second: { picks: string[]; date: string | null }
  timer: TimerState | null
  prefs: Prefs
  lastBackup: string | null
}
