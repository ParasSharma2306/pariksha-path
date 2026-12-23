import { addDays, daysBetween } from './dates'
import { interval, INTERVALS } from './revision'

export const SITTING = 20
/** A card nobody has answered yet is due now. */
export const cardDue = (card, learn, day) => !learn[card.id] || learn[card.id].due <= day
/** Cards the student made or has met. Ready-made cards are not pushed at anyone who never opened them. */
export const ownCards = (cards, state) =>
  cards.filter((c) => state.learn[c.id] || state.cards.some((o) => o.id === c.id))
/** Cards to go through now: those already met first, the oldest at the front, then new ones. */
export const dueCards = (cards, learn, day) =>
  cards
    .filter((c) => cardDue(c, learn, day))
    .sort((a, b) => (learn[a.id]?.due ?? '9').localeCompare(learn[b.id]?.due ?? '9'))
/** A known card waits 1, 3, 7, then 21 days each time. A missed one starts again, and stays due until it is known. */
export function answerCard(now, knew, day, exam) {
  if (!knew) return { stage: -1, due: day }
  const stage = Math.min((now?.stage ?? -1) + 1, INTERVALS.length - 1)
  return { stage, due: addDays(day, interval(stage, exam ? daysBetween(day, exam) : null)) }
}
/**
 * Reads many cards at once, one on each line, with the two sides split by a tab or by ::
 * A tab is what a spreadsheet or another card app puts there.
 */
export function readCards(text) {
  const cards = [],
    bad = []
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue
    const at = raw.includes('\t') ? raw.indexOf('\t') : raw.indexOf('::'),
      front = raw.slice(0, Math.max(0, at)).trim(),
      back = raw.slice(at + (raw.includes('\t') ? 1 : 2)).trim()
    if (at > 0 && front && back) cards.push({ front: front.slice(0, 300), back: back.slice(0, 1000) })
    else bad.push(raw.trim())
  }
  return { cards, bad }
}
