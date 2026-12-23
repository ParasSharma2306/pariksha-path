import { useState } from 'react'
import { allDone, edit, patch, remove } from '../app/actions'
import { useData } from '../app/data'
import { openChapter, setNav, useNav, useSeg } from '../app/nav'
import { cardDue, readCards } from '../engine/cards'
import { nice } from '../engine/dates'
import { uid } from '../engine/planner'
import { averageMastery } from '../engine/subject'
import { group } from '../engine/score'
import { store, update, useAppState } from '../storage/store'
import { Bar, Dialog, Empty, Field, Icon, Seg, SubjectSelect } from '../ui/kit'
import { petals } from '../ui/petals'
import { Rest } from '../ui/rest'
import { toast } from '../ui/toast'
import { checksOf, setChecks } from './checks'
import { MarksMap } from './marksmap'
import { SubjectPicker } from './setup'
import { Feel, Ticks } from './ticks'

const drop = (o, id) => {
  const { [id]: _, ...rest } = o
  return rest
}

function ChapterRow({ c, onEdit }) {
  const state = useAppState(),
    st = state.chapters[c.id]
  const all = !!(st?.study && st.pyq && st.rev)
  return (
    <li className="chapter" data-all={all}>
      <div className="row between">
        <div>
          <button className="chapter-name" onClick={() => openChapter(c.id)}>
            {c.name}
            {state.notes[c.id] && <i>Note</i>}
          </button>
          {c.assessed !== 'full' && (
            <small>
              {c.assessed === 'none' ? 'Not in the board exam. ' : 'Partly in the board exam. '}
              {c.note}
            </small>
          )}
        </div>
        <button className="icon" aria-label={`Edit ${c.name}`} onClick={onEdit}>
          <Icon name="more" />
        </button>
      </div>
      <Ticks c={c} />
      <div className="conf">
        <Feel c={c} />
        <button
          aria-pressed={all}
          aria-label={`All done: ${c.name}`}
          onClick={(e) => {
            if (!all) petals(e.currentTarget)
            allDone(c.id)
          }}
        >
          {all ? 'Clear' : 'All done'}
        </button>
      </div>
    </li>
  )
}
function DueDate({ value, onChange }) {
  const [open, setOpen] = useState(false)
  if (!value && !open)
    return (
      <button className="soft" onClick={() => setOpen(true)}>
        Set due date
      </button>
    )
  return (
    <label className="due">
      Due <input type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />
    </label>
  )
}

function EditDialog({ s, what, onClose }) {
  const initial =
    what.kind === 'chapter' ? what.c.name : what.kind === 'unit' ? what.u.name : what.kind === 'subject' ? s.name : ''
  const [name, setName] = useState(initial),
    [unit, setUnit] = useState(what.kind === 'add' ? (what.unitId ?? s.units[0]?.id ?? 'new') : 'new'),
    [newUnit, setNewUnit] = useState(''),
    [sure, setSure] = useState(false)
  const id = what.kind === 'chapter' ? what.c.id : what.kind === 'unit' ? what.u.id : ''
  const rename = () => {
    const v = name.trim()
    if (!v) return
    if (what.kind === 'subject') patch({ names: { ...store.state.names, [s.id]: v } })
    else edit(s.id, (e) => ({ ...e, names: { ...e.names, [id]: v } }))
    onClose()
  }
  const remove = () => {
    if (what.kind === 'subject')
      update((x) => ({ ...x, profile: { ...x.profile, subjects: x.profile.subjects.filter((y) => y !== s.id) } }))
    else edit(s.id, (e) => ({ ...e, removed: [...e.removed, id] }))
    onClose()
  }
  if (what.kind === 'add' || what.kind === 'paste') {
    const lines = parseSyllabus(name),
      count = lines.reduce((a, g) => a + g.chapters.length, 0)
    const add = () => {
      const fresh = uid(),
        stamp = lines.map((g) => ({
          ...g,
          id: g.name ? uid() : unit === 'new' ? fresh : unit,
          rows: g.chapters.map((n) => ({ id: `c-${uid()}`, name: n })),
        }))
      edit(s.id, (e) => ({
        ...e,
        units: [
          ...e.units,
          ...stamp.filter((g) => g.name).map((g) => ({ id: g.id, name: g.name })),
          ...(unit === 'new' && stamp.some((g) => !g.name && g.rows.length)
            ? [{ id: fresh, name: newUnit.trim() || 'My chapters' }]
            : []),
        ],
        chapters: [...e.chapters, ...stamp.flatMap((g) => g.rows.map((r) => ({ ...r, unitId: g.id })))],
      }))
      onClose()
    }
    return (
      <Dialog title={what.kind === 'add' ? 'Add chapters' : 'Paste a syllabus'} onClose={onClose}>
        <div className="stack">
          <Field
            label="One chapter on each line"
            hint="End a line with a colon to start a new unit, for example “Algebra:”."
          >
            <textarea rows={what.kind === 'add' ? 3 : 9} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Add to unit">
            <select value={unit} onChange={(e) => setUnit(e.target.value)}>
              {s.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
              <option value="new">A new unit</option>
            </select>
          </Field>
          {unit === 'new' && (
            <Field label="Name of the new unit">
              <input value={newUnit} onChange={(e) => setNewUnit(e.target.value)} placeholder="My chapters" />
            </Field>
          )}
          <button className="main" disabled={!count && !lines.some((g) => g.name)} onClick={add}>
            Add {count} {count === 1 ? 'chapter' : 'chapters'}
          </button>
        </div>
      </Dialog>
    )
  }
  return (
    <Dialog title={`Edit ${what.kind}`} onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          rename()
        }}
      >
        <Field label="Name">
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="row">
          <button className="main">Save</button>
          {sure ? (
            <button type="button" className="danger" onClick={remove}>
              Yes, remove it
            </button>
          ) : (
            <button type="button" onClick={() => setSure(true)}>
              Remove {what.kind}
            </button>
          )}
        </div>
        {sure && (
          <p>
            {what.kind === 'subject'
              ? 'Its progress is kept, in case you add the subject again.'
              : 'You can bring it back with “Restore the original list”.'}
          </p>
        )}
      </form>
    </Dialog>
  )
}
/** Splits pasted text by line. Bullets and numbering are dropped. A line ending in a colon names a unit. */
export function parseSyllabus(text) {
  const out = [{ name: '', chapters: [] }]
  for (const raw of text.split(/\r?\n/)) {
    const line = raw
      .replace(/^\s*(?:[-*•–]|\(?\d{1,2}[.)]|(?:chapter|ch|unit)\.?\s*\d{1,2}\s*[:.-])\s*/i, '')
      .trim()
      .slice(0, 120)
    if (!line) continue
    if (line.endsWith(':')) out.push({ name: line.slice(0, -1).trim(), chapters: [] })
    else out.at(-1).chapters.push(line)
  }
  return out.filter((g) => g.name || g.chapters.length)
}

function Cards({ s }) {
  const state = useAppState(),
    own = state.cards,
    { day } = useData(),
    nav = useNav()
  const [q, setQ] = useState(''),
    [many, setMany] = useState(false),
    [text, setText] = useState(''),
    [f, setF] = useState({
      chapterId: s.chapters.some((c) => c.id === nav.card) ? nav.card : (s.chapters[0]?.id ?? ''),
      front: '',
      back: '',
    })
  const list = s.cards.filter((c) => !q || c.chapterId === q),
    due = list.filter((c) => cardDue(c, state.learn, day)).length,
    read = readCards(text)
  const add = (cards) =>
    update((x) => ({ ...x, cards: [...x.cards, ...cards.map((c) => ({ ...c, chapterId: f.chapterId }))] }))
  return (
    <section className="stack split">
      <div className="stack">
        {list.length > 0 && (
          <div className="study-now">
            <p>
              <b>{due ? `${due} ${due === 1 ? 'card is' : 'cards are'} due.` : 'Nothing is due.'}</b> A card you know
              waits longer each time.
            </p>
            <button
              className="main"
              onClick={() => setNav({ dialog: 'study', study: { subjectId: s.id, chapterId: q || undefined } })}
            >
              Study cards
            </button>
          </div>
        )}
        <Field label="Show cards from">
          <select value={q} onChange={(e) => setQ(e.target.value)}>
            <option value="">All chapters</option>
            {s.chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        {!list.length && (
          <Rest>
            Ready-made cards are not available yet. They appear once two people have checked them. You can add your own.
          </Rest>
        )}
        <ul className="cards">
          {list.map((c) => {
            const mine = own.some((o) => o.id === c.id)
            return (
              <li key={c.id} className="box">
                <details>
                  <summary>{c.front}</summary>
                  <p>{c.back}</p>
                  {!mine && c.reviewers.length < 2 && <small className="tag">Unreviewed</small>}
                  {mine && <button onClick={() => remove('cards', c.id, 'Card')}>Delete card</button>}
                </details>
              </li>
            )
          })}
        </ul>
      </div>
      {s.chapters.length > 0 && (
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (many) {
              if (!read.cards.length) return
              add(read.cards.map((c) => ({ ...c, id: uid() })))
              toast(`${read.cards.length} ${read.cards.length === 1 ? 'card' : 'cards'} added.`)
              // Lines that could not be read stay, to be put right.
              return setText(read.bad.join('\n'))
            }
            const card = { front: f.front.trim(), back: f.back.trim(), id: uid() }
            if (!card.front || !card.back) return
            add([card])
            toast('Card added.')
            setF({ ...f, front: '', back: '' })
          }}
        >
          <h3>Add your own cards</h3>
          <Seg
            label="How many cards"
            value={many ? 'many' : 'one'}
            onChange={(v) => setMany(v === 'many')}
            options={[
              ['one', 'One card'],
              ['many', 'Paste many'],
            ]}
          />
          <Field label="Chapter">
            <select value={f.chapterId} onChange={(e) => setF({ ...f, chapterId: e.target.value })}>
              {s.chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          {many ? (
            <>
              <Field
                label="One card on each line"
                hint="Put :: between the front and the back. Two columns copied from a spreadsheet work too."
              >
                <textarea
                  rows={7}
                  value={text}
                  placeholder={'Unit of force :: newton, N\nFormula of slaked lime :: Ca(OH)₂'}
                  onChange={(e) => setText(e.target.value)}
                />
              </Field>
              {read.bad.length > 0 && (
                <p role="status">
                  {read.bad.length} {read.bad.length === 1 ? 'line has' : 'lines have'} no :: yet.
                </p>
              )}
              <button className="main" disabled={!read.cards.length}>
                Add {read.cards.length} {read.cards.length === 1 ? 'card' : 'cards'}
              </button>
            </>
          ) : (
            <>
              <Field label="Front">
                <input value={f.front} onChange={(e) => setF({ ...f, front: e.target.value })} />
              </Field>
              <Field label="Back">
                <textarea rows={2} value={f.back} onChange={(e) => setF({ ...f, back: e.target.value })} />
              </Field>
              <button className="main">Add card</button>
            </>
          )}
        </form>
      )}
    </section>
  )
}
const KINDS = { practical: 'Practical', viva: 'Viva', project: 'Project', internal: 'Internal assessment' }
function Checklists({ s }) {
  const state = useAppState(),
    list = checksOf(s, state),
    [text, setText] = useState(''),
    [kind, setKind] = useState('project')
  const set = (id, x) => setChecks(s, (l) => l.map((c) => (c.id === id ? { ...c, ...x } : c)))
  return (
    <section className="stack split">
      <div className="stack">
        {!list.length && <Empty>No checklist from CBSE is stored for this subject. Add your own items here.</Empty>}
        {Object.keys(KINDS)
          .filter((k) => list.some((c) => c.kind === k))
          .map((k) => (
            <div key={k} className="card">
              <h3>{KINDS[k]}</h3>
              <ul className="plain">
                {list
                  .filter((c) => c.kind === k)
                  .map((c) => (
                    <li key={c.id} className="check">
                      <label className="tick">
                        <input
                          type="checkbox"
                          checked={c.done}
                          aria-label={`Done: ${c.text}`}
                          onChange={() => set(c.id, { done: !c.done })}
                        />
                      </label>
                      <div>
                        <textarea
                          className="grow"
                          rows={Math.max(1, Math.ceil(c.text.length / 34))}
                          aria-label="Checklist item"
                          value={c.text}
                          onChange={(e) => set(c.id, { text: e.target.value })}
                        />
                        <DueDate value={c.due} onChange={(due) => set(c.id, { due })} />
                      </div>
                      <button
                        className="icon"
                        aria-label={`Remove ${c.text}`}
                        onClick={() => setChecks(s, (l) => l.filter((x) => x.id !== c.id))}
                      >
                        <Icon name="close" />
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
      </div>
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault()
          const t = text.trim(),
            id = uid()
          if (t) {
            setChecks(s, (l) => [...l, { id, text: t, kind, done: false }])
            setText('')
          }
        }}
      >
        <h3>Add an item</h3>
        <div className="grid2">
          <Field label="Item">
            <input value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <Field label="Type">
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              {Object.entries(KINDS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <button className="main">Add item</button>
      </form>
    </section>
  )
}
function ManageSubjects({ onClose }) {
  const state = useAppState(),
    [cls, setCls] = useState(String(state.profile.class)),
    [name, setName] = useState('')
  const set = (subjects) => update((s) => ({ ...s, profile: { ...s.profile, subjects } }))
  const mine = state.custom.filter((c) => !state.profile.subjects.includes(c.id))
  return (
    <Dialog title="Your subjects" onClose={onClose} wide>
      <div className="stack">
        <Seg
          label="Class"
          value={cls}
          onChange={setCls}
          options={['9', '10', '11', '12'].map((c) => [c, `Class ${c}`])}
        />
        <SubjectPicker cls={Number(cls)} value={state.profile.subjects} onChange={set} />
        {mine.length > 0 && (
          <div className="row">
            {mine.map((c) => (
              <button key={c.id} onClick={() => set([...state.profile.subjects, c.id])}>
                Add back {c.name}
              </button>
            ))}
          </div>
        )}
        <form
          className="row end"
          onSubmit={(e) => {
            e.preventDefault()
            const v = name.trim(),
              id = `my-${uid()}`
            if (!v) return
            update((s) => ({
              ...s,
              custom: [...s.custom, { id, name: v, code: null, class: Number(cls) }],
              profile: { ...s.profile, subjects: [...s.profile.subjects, id] },
            }))
            setNav({ subject: id })
            setName('')
            onClose()
          }}
        >
          <Field label="Another subject or language">
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <button className="main">Add</button>
        </form>
      </div>
    </Dialog>
  )
}

export function Syllabus() {
  const state = useAppState(),
    { subjects, ready } = useData(),
    nav = useNav()
  const [seg, setSeg] = useSeg('syllabus', 'map'),
    [what, setWhat] = useState(null),
    [manage, setManage] = useState(false),
    [closed, setClosed] = useState([])
  const s = subjects.find((x) => x.id === nav.subject) ?? subjects[0]
  const src = s?.pack?.theory.source
  return (
    <>
      {manage && <ManageSubjects onClose={() => setManage(false)} />}
      {!s ? (
        ready && (
          <Empty>
            No subjects yet.{' '}
            <button className="main" onClick={() => setManage(true)}>
              Subjects
            </button>
          </Empty>
        )
      ) : (
        <>
          <div className="picker">
            <SubjectSelect subjects={subjects} value={s.id} onChange={(subject) => setNav({ subject })} />
            <button className="manage" aria-label="Subjects" onClick={() => setManage(true)}>
              <Icon name="plus" size={18} />
              <span>Subjects</span>
            </button>
          </div>
          <Seg
            views
            label="Syllabus views"
            value={seg}
            onChange={setSeg}
            options={[
              ['map', 'Marks Map'],
              ['chapters', 'Chapters'],
              ['cards', 'Cards'],
              ['projects', s.class > 10 ? 'Practicals' : 'Projects'],
            ]}
          />
          {s.pack?.note && <p className="notice">{s.pack.note}</p>}
          {seg === 'map' && <MarksMap key={s.id} subject={s} />}
          {seg === 'cards' && <Cards key={s.id} s={s} />}
          {seg === 'projects' && <Checklists key={s.id} s={s} />}
          {seg === 'chapters' && (
            <>
              <div className="row tools">
                <button onClick={() => setClosed(closed.length ? [] : s.units.map((u) => u.id))}>
                  {closed.length ? 'Expand all' : 'Collapse all'}
                </button>
                <button onClick={() => setWhat({ kind: 'add' })}>Add chapters</button>
                <button onClick={() => setWhat({ kind: 'paste' })}>Paste syllabus</button>
                <button onClick={() => setWhat({ kind: 'subject' })}>Edit subject</button>
              </div>
              {!s.units.length && <Empty>No chapters yet. Add them one by one, or paste the whole list.</Empty>}
              <div className="units">
                {s.units.map((u) => {
                  const g = s.groups.find((x) => x.id === u.groupId),
                    shared = g && g.units.length > 1,
                    v = averageMastery(u.chapters, state),
                    open = !closed.includes(u.id)
                  return (
                    <section key={u.id} className="box unit">
                      <div className="row between">
                        <button
                          className="unit-head"
                          aria-expanded={open}
                          onClick={() => setClosed(open ? [...closed, u.id] : closed.filter((x) => x !== u.id))}
                        >
                          <Icon name="right" size={18} />
                          <span>
                            <b>{u.name}</b>
                            <small>
                              {g
                                ? g.marks === null
                                  ? 'Marks not published'
                                  : shared
                                    ? `Part of ${group(g.marks)}`
                                    : `${g.marks} marks`
                                : u.custom
                                  ? 'Added by you'
                                  : 'Not in the written paper'}
                              , {Math.round(v * 100)}% done
                            </small>
                          </span>
                        </button>
                        <button
                          className="icon"
                          aria-label={`Edit unit ${u.name}`}
                          onClick={() => setWhat({ kind: 'unit', u })}
                        >
                          <Icon name="more" />
                        </button>
                      </div>
                      <Bar value={v} label={u.name} />
                      {open && (
                        <ul className="plain">
                          {u.chapters.map((c) => (
                            <ChapterRow key={c.id} c={c} onEdit={() => setWhat({ kind: 'chapter', c })} />
                          ))}
                        </ul>
                      )}
                      {open && (
                        <button className="ghost" onClick={() => setWhat({ kind: 'add', unitId: u.id })}>
                          <Icon name="plus" />
                          Add a chapter here
                        </button>
                      )}
                    </section>
                  )
                })}
              </div>
              {state.edits[s.id] && s.pack && (
                <button onClick={() => patch({ edits: drop(store.state.edits, s.id) })}>
                  Restore the original list
                </button>
              )}
            </>
          )}
          {src?.url && (
            <p className="fine">
              Chapters and marks:{' '}
              <a href={src.url} target="_blank" rel="noreferrer">
                CBSE curriculum 2026-27
              </a>
              {src.verifiedOn &&
                `, checked on ${nice(src.verifiedOn, { day: 'numeric', month: 'short', year: 'numeric' })}`}
              .
            </p>
          )}
          {what && <EditDialog s={s} what={what} onClose={() => setWhat(null)} />}
        </>
      )}
    </>
  )
}
