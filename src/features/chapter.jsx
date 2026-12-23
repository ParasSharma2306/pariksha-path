import { useEffect, useRef, useState } from 'react'
import { addTask, revisedToday, setNoteFor } from '../app/actions'
import { useData } from '../app/data'
import { go, setNav, useNav } from '../app/nav'
import { cardDue } from '../engine/cards'
import { REASONS } from '../engine/constants'
import { daysBetween, inDays, mins, nice } from '../engine/dates'
import { chapterDue, lastTouch } from '../engine/revision'
import { group, nextStep } from '../engine/score'
import { examined, mastery } from '../engine/subject'
import { store, useAppState } from '../storage/store'
import { Dialog, Icon } from '../ui/kit'
import { toast } from '../ui/toast'
import { ReviewList } from './reviews'
import { Feel, Ticks } from './ticks'
import { drive } from './timer'
import './sheets.css'

const LINK = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]]/g
/** Saved a moment after the last key, and when the sheet closes. */
function Note({ id, name }) {
  const [text, setText] = useState(() => store.state.notes[id] ?? ''),
    latest = useRef(text)
  latest.current = text
  useEffect(() => {
    const t = setTimeout(() => setNoteFor(id, text), 500)
    return () => clearTimeout(t)
  }, [id, text])
  useEffect(() => () => setNoteFor(id, latest.current), [id])
  const links = [...new Set(text.match(LINK) ?? [])].slice(0, 8)
  return (
    <section>
      <label className="field">
        <h3>My notes</h3>
        <textarea
          rows={Math.min(10, Math.max(3, text.split('\n').length + 1))}
          maxLength={5000}
          aria-label={`My notes on ${name}`}
          placeholder="What to remember, a page number, a link to a video"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      {links.length > 0 && (
        <ul className="plain note-links">
          {links.map((l) => (
            <li key={l}>
              <a href={l} target="_blank" rel="noreferrer">
                {l.replace(/^https?:\/\/(www\.)?/, '')}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Everything about one chapter in one place: steps, when to see it again, notes, mistakes and cards. */
export default function ChapterSheet() {
  const { chapter: id } = useNav(),
    state = useAppState(),
    { subjects, exam, examDays, day } = useData()
  const s = subjects.find((x) => x.chapters.some((c) => c.id === id)),
    c = s?.chapters.find((x) => x.id === id)
  if (!c) return null
  const st = state.chapters[id],
    g = s.groups.find((x) => x.id === c.groupId),
    left = examDays(s.id),
    ids = { subjectId: s.id, chapterId: id },
    inExam = c.assessed !== 'none',
    due = inExam ? chapterDue(st, exam(s.id)?.date ?? null) : null,
    last = lastTouch(st),
    todo = nextStep(st),
    planned = state.tasks.some((t) => t.chapterId === id && t.date === day && !t.done),
    mistakes = state.mistakes.filter((m) => m.chapterId === id).reverse(),
    again = state.reviews.filter((r) => r.chapterId === id && r.due <= day),
    cards = s.cards.filter((x) => x.chapterId === id),
    cardsDue = cards.filter((x) => cardDue(x, state.learn, day)).length,
    time = state.sessions.filter((x) => x.chapterId === id).reduce((a, x) => a + x.minutes, 0)
  const about = [
    !inExam
      ? !c.note && 'Not in the board exam'
      : !g || g.marks === null
        ? 'Marks not published'
        : examined(g.chapters).length > 1
          ? `In ${group(g.marks)}`
          : `${g.marks} marks`,
    inExam && left !== null && left >= 0 && `exam ${inDays(left)}`,
    `${Math.round(mastery(st) * 100)}% done`,
    time > 0 && `${mins(time)} of focus`,
  ].filter(Boolean)
  return (
    <Dialog title={c.name} onClose={() => setNav({ dialog: null })} wide>
      <div className="stack chapter-sheet">
        <p>
          <b>{s.name}.</b> {c.note && `${c.note} `}
          {about.join(', ')}.
        </p>
        <Ticks c={c} dates />
        <div className="conf">
          <Feel c={c} />
        </div>
        {due && (
          <div className="again row between" data-due={due <= day}>
            <p>
              <b>{due <= day ? 'Time to revise.' : `Revise again ${inDays(daysBetween(day, due))}.`}</b>{' '}
              <small>Last done {inDays(-daysBetween(last, day))}.</small>
            </p>
            <button
              className="soft"
              disabled={st.rev === day}
              onClick={() => {
                revisedToday(id)
                toast('Marked as revised today.')
              }}
            >
              {st.rev === day ? 'Revised today' : 'I revised it'}
            </button>
          </div>
        )}
        <div className="quick">
          <button className="main" onClick={() => drive(null, ids)}>
            <Icon name="play" size={18} />
            Start focus
          </button>
          <button
            disabled={planned}
            onClick={() => {
              addTask({
                date: day,
                title: `${todo.action} ${c.name}`,
                ...ids,
                step: todo.step,
                minutes: todo.minutes,
              })
              toast(`Added to today’s plan, ${todo.minutes} min.`)
            }}
          >
            {planned ? 'In today’s plan' : 'Add to today'}
          </button>
          <button onClick={() => go('progress', 'mistakes', { log: ids })}>Log a mistake</button>
        </div>
        <Note key={id} id={id} name={c.name} />
        {again.length > 0 && (
          <section>
            <h3>Try again</h3>
            <ReviewList list={again} />
          </section>
        )}
        {mistakes.length > 0 && (
          <section>
            <h3>Mistakes here</h3>
            <ul className="lines">
              {mistakes.slice(0, 5).map((m) => (
                <li key={m.id}>
                  <div>
                    <b>{m.note || REASONS.find((r) => r.id === m.reason)?.label}</b>
                    <small>
                      {nice(m.date)}
                      {m.note && `, ${REASONS.find((r) => r.id === m.reason)?.label.toLowerCase()}`}, {m.marks}{' '}
                      {m.marks === 1 ? 'mark' : 'marks'} lost
                    </small>
                  </div>
                </li>
              ))}
            </ul>
            {mistakes.length > 5 && <p className="fine">And {mistakes.length - 5} more in the mistake log.</p>}
          </section>
        )}
        <section className="row between">
          <h3>
            Cards{' '}
            {cards.length > 0 && (
              <small>
                {cards.length}
                {cardsDue > 0 && `, ${cardsDue} due`}
              </small>
            )}
          </h3>
          {cards.length > 0 ? (
            <button className="soft" onClick={() => setNav({ dialog: 'study', study: ids })}>
              Study cards
            </button>
          ) : (
            <button className="soft" onClick={() => go('syllabus', 'cards', { subject: s.id, card: id })}>
              Add a card
            </button>
          )}
        </section>
      </div>
    </Dialog>
  )
}
