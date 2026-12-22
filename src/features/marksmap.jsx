import { useMemo, useRef, useState } from 'react'
import { tick } from '../app/actions'
import { useData } from '../app/data'
import { suggestions } from '../engine/score'
import { averageMastery, examined, level, LEVELS, mastery, subjectProgress } from '../engine/subject'
import { treemap } from '../engine/treemap'
import { useAppState } from '../storage/store'
import { Dialog, Icon, Seg, useWide } from '../ui/kit'
import { useWidth, wrap } from '../ui/measure'

const NAME = '600 14px system-ui, sans-serif'
const HEAD = 26,
  LINE = 18,
  ROAD = 9,
  PAD = 8
const fit = (list, w, h) =>
  treemap(
    list.map((g) => g.marks),
    w,
    h,
  ).map((r, i) => {
    const lines = r.w < 76 ? null : wrap(list[i].name, NAME, r.w - PAD * 2 - 4),
      room = r.h - 4 - PAD * 2 - ROAD - HEAD - (lines?.length ?? 0) * LINE
    return { ...r, g: list[i], room, fits: !!lines && room >= 0 }
  })
/** Sizes tiles by marks. Every name must be readable. Squaring the marks keeps the biggest units in. */
function layout(groups, w, shape) {
  // Only the nine biggest are tried as tiles, which keeps this quick.
  const able = groups.slice(0, 9),
    sets = []
  for (let bits = 1; bits < 1 << able.length; bits++) {
    const list = able.filter((_, i) => bits & (1 << i))
    if (list.length > 1) sets.push({ list, weight: list.reduce((a, g) => a + g.marks ** 2, 0) })
  }
  sets.sort((a, b) => b.weight - a.weight)
  for (const { list } of sets)
    for (const k of [1, 0.9, 0.8]) {
      const h = w * shape * k,
        tiles = fit(list, w, h)
      if (tiles.every((t) => t.fits)) return { tiles, h, rest: groups.filter((g) => !list.includes(g)) }
    }
  return { tiles: [], h: 0, rest: groups }
}
/** Tiles and rows. `of(group)` gives how much is done, 0 to 1. */
export function MapTiles({ groups, of, onPick, picked, shape }) {
  const box = useRef(null),
    w = useWidth(box)
  const key = groups.map((g) => g.name + g.marks).join()
  const plan = useMemo(() => (w ? layout(groups, w, shape) : { tiles: [], h: 0, rest: [] }), [key, w, shape])
  // Progress changes often, sizes do not, so tiles look up the current group.
  const live = (g) => groups.find((x) => x.id === g.id) ?? g
  const { h } = plan,
    tiles = plan.tiles.map((t) => ({ ...t, g: live(t.g) })),
    rest = plan.rest.map(live)
  const face = (g) => {
    const m = of(g)
    return { m, l: level(m), pct: `${Math.round(m * 100)}%` }
  }
  return (
    <div className="map-box" ref={box}>
      <div className="map" style={{ height: h }}>
        {tiles.map(({ g, room, ...r }) => {
          const x = face(g),
            list = examined(g.chapters),
            more = Math.floor((room - 4) / 17)
          return (
            <button
              key={g.id}
              className="tile"
              data-level={x.l}
              aria-pressed={picked === undefined ? undefined : picked === g}
              style={{ left: r.x, top: r.y, width: r.w, height: r.h, '--m': x.m }}
              onClick={() => onPick(g)}
              aria-label={`${g.name}: ${g.marks} marks${list.length > 1 ? ` shared by ${list.length} chapters` : ''}, ${LEVELS[x.l]}, ${x.pct}`}
            >
              <span>
                <b>
                  {g.marks}
                  {r.w > 130 && <small> marks</small>}
                  <strong>
                    {x.l === 4 && <Icon name="check" size={14} />}
                    {x.pct}
                  </strong>
                </b>
                <em>{g.name}</em>
                {list.length > 1 && r.w > 170 && more > 0 && (
                  <u style={{ WebkitLineClamp: Math.min(more, 5) }}>{list.map((c) => c.name).join(', ')}</u>
                )}
              </span>
            </button>
          )
        })}
      </div>
      {rest.length > 0 && <GroupRows groups={rest} face={face} onPick={onPick} picked={picked} />}
    </div>
  )
}
function GroupRows({ groups, face, onPick, picked }) {
  return (
    <ul className="group-rows">
      {groups.map((g) => {
        const x = face(g)
        return (
          <li key={g.id}>
            <button
              className="list-row"
              aria-pressed={picked === undefined ? undefined : picked === g}
              onClick={() => onPick(g)}
            >
              <b className="km">{g.marks ?? '–'}</b>
              <span>
                {g.name}
                {g.marks === null && <small>Marks not published</small>}
              </span>
              <small>{x.pct}</small>
              <i className="lane" style={{ '--v': x.m }} />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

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
  const of = (g) => averageMastery(g.chapters, state)
  const face = (g) => ({ m: of(g), pct: `${Math.round(of(g) * 100)}%` })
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
          <MapTiles
            groups={groups}
            of={of}
            shape={wide ? 0.62 : 1.02}
            picked={wide ? open : undefined}
            onPick={(g) => setPicked(g.id)}
          />
        ) : (
          <GroupRows groups={groups} face={face} picked={wide ? open : undefined} onPick={(g) => setPicked(g.id)} />
        )}
        {known && (
          <p className="fine">
            More marks, bigger tile. The yellow line moves along as you study, practise and revise. Marks given to a
            whole unit are never split between its chapters.
          </p>
        )}
      </section>
      {open &&
        (wide ? (
          <aside className="panel" aria-label={`Next steps in ${open.name}`}>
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
