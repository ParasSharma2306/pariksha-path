import { useState } from 'react'
import { tick } from '../app/actions'
import { useData } from '../app/data'
import { suggestions } from '../engine/score'
import { averageMastery, examined, level, LEVELS, mastery, subjectProgress } from '../engine/subject'
import { treemap } from '../engine/treemap'
import { useAppState } from '../storage/store'
import { Dialog, Icon, Seg, useWide } from '../ui/kit'

export function MarksMap({ subject: s }) {
  const state = useAppState(),
    { examDays, day } = useData(),
    wide = useWide()
  const [view, setView] = useState('map'),
    [picked, setPicked] = useState(null)
  const groups = s.groups.filter((g) => examined(g.chapters).length).sort((a, b) => (b.marks ?? 0) - (a.marks ?? 0))
  const known = groups.length > 0 && groups.every((g) => g.marks !== null)
  if (!groups.length)
    return (
      <p className="empty">
        {s.custom
          ? 'The Marks Map needs marks published by CBSE, so it is not available for subjects you add yourself.'
          : 'Not available yet.'}
      </p>
    )
  const H = wide ? 62 : 122
  const rects = known
    ? treemap(
        groups.map((g) => g.marks),
        100,
        H,
      )
    : []
  const sum = (g) => {
    const m = averageMastery(g.chapters, state)
    return { m, l: level(m), pct: `${Math.round(m * 100)}%` }
  }
  // On a PC the side panel always shows something useful: the group holding the best next step.
  const best = wide ? suggestions([s], state, examDays, day)[0] : null
  const open =
    groups.find((g) => g.id === picked) ??
    (wide ? (groups.find((g) => g.chapters.some((c) => c.id === best?.chapterId)) ?? groups[0]) : null)
  return (
    <div className="map-page">
      <section aria-label={`Marks Map for ${s.name}`}>
        <div className="row between">
          <p className="map-sum">
            <b>{Math.round(subjectProgress(s, state) * 100)}%</b> ready
            {known && ` across ${groups.reduce((a, g) => a + g.marks, 0)} marks`}
          </p>
          {known && (
            <div className="small-seg">
              <Seg
                label="Marks Map view"
                value={view}
                onChange={setView}
                options={[
                  ['map', 'Map'],
                  ['list', 'List'],
                ]}
              />
            </div>
          )}
        </div>
        {!known && (
          <p className="notice">
            CBSE has not published marks for each unit of this subject, so the units are listed without sizes.
          </p>
        )}
        {known && view === 'map' ? (
          <>
            <div className="map" style={{ aspectRatio: `100 / ${H}` }}>
              {groups.map((g, i) => {
                const r = rects[i],
                  x = sum(g),
                  list = examined(g.chapters)
                return (
                  <button
                    key={g.id}
                    className="tile"
                    data-level={x.l}
                    aria-pressed={wide ? open === g : undefined}
                    style={{
                      left: `${r.x}%`,
                      top: `${(r.y / H) * 100}%`,
                      width: `${r.w}%`,
                      height: `${(r.h / H) * 100}%`,
                      '--m': x.m,
                    }}
                    onClick={() => setPicked(g.id)}
                    aria-label={`${g.name}: ${g.marks} marks${list.length > 1 ? ` shared by ${list.length} chapters` : ''}, ${LEVELS[x.l]}, ${x.pct}`}
                  >
                    <span>
                      <b>
                        {g.marks}
                        <small> marks</small>
                      </b>
                      <em lang="en">{g.name}</em>
                      {list.length > 1 && <u>{list.map((c) => c.name).join(', ')}</u>}
                      <strong>
                        {x.l === 4 ? <Icon name="check" size={15} /> : null}
                        {x.pct}
                      </strong>
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="fine">
              Bigger tiles carry more marks. They fill up as you study, practise and revise. Marks given to a whole unit
              are never split between its chapters.
            </p>
          </>
        ) : (
          <ul className="plain">
            {groups.map((g) => {
              const x = sum(g)
              return (
                <li key={g.id}>
                  <button className="list-row" onClick={() => setPicked(g.id)}>
                    <span>
                      <b>{g.name}</b>
                      <small>
                        {LEVELS[x.l]}, {x.pct}
                      </small>
                    </span>
                    <b>{g.marks === null ? 'Marks not published' : `${g.marks} marks`}</b>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      {open &&
        (wide ? (
          <aside className="card" aria-label={`Next steps in ${open.name}`}>
            <h2>{open.name}</h2>
            <GroupSteps subject={s} group={open} />
          </aside>
        ) : (
          <Dialog title={open.name} onClose={() => setPicked(null)}>
            <GroupSteps subject={s} group={open} />
          </Dialog>
        ))}
    </div>
  )
}

function GroupSteps({ subject, group }) {
  const state = useAppState(),
    { examDays, day } = useData()
  const ids = new Set(group.chapters.map((c) => c.id)),
    list = suggestions([subject], state, examDays, day).filter((x) => ids.has(x.chapterId))
  return (
    <>
      <p>
        {group.marks === null
          ? 'Marks not published by CBSE.'
          : `${group.marks} marks${examined(group.chapters).length > 1 ? ' for all of these together' : ''}.`}{' '}
        Best to do next, in order:
      </p>
      <ol className="plain">
        {list.map((x) => (
          <li key={x.chapterId} className="next">
            <div>
              <b>{x.name}</b>
              <small>{x.why}</small>
              <small>{Math.round(mastery(state.chapters[x.chapterId]) * 100)}% done</small>
            </div>
            <button className="soft" onClick={() => tick(x.chapterId, x.step)}>
              {x.step === 'study' ? 'Studied' : x.step === 'pyq' ? 'PYQs done' : 'Revised'}
            </button>
          </li>
        ))}
      </ol>
      {!list.length && <p className="empty">This paper is over, or there is nothing left here.</p>}
    </>
  )
}
