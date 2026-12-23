import { useState } from 'react'
import { patch } from '../app/actions'
import { useData } from '../app/data'
import { go, setNav } from '../app/nav'
import { THEMES } from '../app/theme'
import { store } from '../storage/store'
import { Dialog } from '../ui/kit'
import { downloadBackup } from './backup'
import { openAI } from './ai-buttons'
import { drive } from './timer'

export default function Palette() {
  const { subjects } = useData(),
    [q, setQ] = useState(''),
    [at, setAt] = useState(0)
  const close = () => setNav({ dialog: null })
  const all = [
    ...[
      ['Today', 'today', 'day'],
      ['Week planner', 'today', 'week'],
      ['Exam timetable', 'today', 'exams'],
      ['Marks Map', 'syllabus', 'map'],
      ['Chapters', 'syllabus', 'chapters'],
      ['Cards', 'syllabus', 'cards'],
      ['Practicals and projects', 'syllabus', 'projects'],
      ['Practice', 'practice', ''],
      ['Mistake log', 'progress', 'mistakes'],
      ['Mock marks', 'progress', 'mocks'],
      ['Marks calculator', 'progress', 'marks'],
      ['Backup and restore', 'progress', 'backup'],
    ].map(([name, tab, seg]) => ({ name, hint: 'Go to', run: () => go(tab, seg || undefined) })),
    { name: 'About and privacy', hint: 'Go to', run: () => go('about') },
    {
      name: 'Start 25 minutes of focus',
      hint: 'Do',
      run: () => drive(25),
    },
    { name: 'AI help', hint: 'Do', run: () => openAI() },
    { name: 'Download backup', hint: 'Do', run: downloadBackup },
    { name: 'Share my progress', hint: 'Do', run: () => setNav({ dialog: 'share' }) },
    { name: 'Theme and settings', hint: 'Do', run: () => setNav({ dialog: 'settings' }) },
    ...THEMES.map((t) => ({
      name: t.name,
      hint: 'Theme',
      run: () => patch({ prefs: { ...store.state.prefs, theme: t.id, accent: null } }),
    })),
    ...subjects.flatMap((s) => [
      { name: s.name, hint: 'Subject', run: () => go('syllabus', undefined, { subject: s.id }) },
      { name: `Night before ${s.name}`, hint: 'Do', run: () => setNav({ dialog: 'eve', eve: s.id }) },
      ...s.chapters.map((c) => ({
        name: c.name,
        hint: s.name,
        run: () => go('syllabus', 'chapters', { subject: s.id }),
      })),
    ]),
  ]
  const words = q.toLowerCase().split(/\s+/).filter(Boolean),
    list = all.filter((c) => words.every((w) => `${c.name} ${c.hint}`.toLowerCase().includes(w))).slice(0, 12),
    on = Math.min(at, list.length - 1)
  const run = (c) => {
    if (c) {
      close()
      c.run()
    }
  }
  return (
    <Dialog title="Search and commands" onClose={close}>
      <input
        data-autofocus
        role="combobox"
        aria-expanded="true"
        aria-controls="cmds"
        aria-activedescendant={list.length ? `cmd-${on}` : undefined}
        aria-label="Search pages, chapters and actions"
        placeholder="Search pages, chapters and actions"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setAt(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setAt((on + 1) % Math.max(1, list.length))
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            setAt((on - 1 + list.length) % Math.max(1, list.length))
          }
          if (e.key === 'Enter') {
            e.preventDefault()
            run(list[on])
          }
        }}
      />
      <ul id="cmds" role="listbox" aria-label="Results" className="cmds">
        {list.map((c, i) => (
          <li
            key={`${c.hint}${c.name}${i}`}
            id={`cmd-${i}`}
            role="option"
            aria-selected={i === on}
            onClick={() => run(c)}
          >
            <span>{c.name}</span>
            <small>{c.hint}</small>
          </li>
        ))}
      </ul>
      {!list.length && <p className="empty">Nothing found.</p>}
    </Dialog>
  )
}
