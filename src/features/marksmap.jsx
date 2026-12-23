import { useId, useMemo, useRef, useState } from 'react'
import { doStep } from '../app/actions'
import { useData } from '../app/data'
import { openChapter } from '../app/nav'
import { suggestions } from '../engine/score'
import { averageMastery, examined, level, LEVELS, mastery, subjectProgress } from '../engine/subject'
import { treemap } from '../engine/treemap'
import { useAppState } from '../storage/store'
import { AutoTop } from '../ui/auto'
import { Dialog, Icon, Odo, Seg, useWide } from '../ui/kit'
import { petals } from '../ui/petals'
import { useWidth, wrap } from '../ui/measure'

const NAME = '600 14px system-ui, sans-serif'
const HEAD = 26,
  LINE = 18,
  /** Half the width of the road between two plots, and the extra road round the outside. */
  ROAD = 5,
  EDGE = 3,
  PAD = 8
const fit = (list, w, h) =>
  treemap(
    list.map((g) => g.marks),
    w,
    h,
  ).map((r, i) => {
    const lines = r.w < 80 ? null : wrap(list[i].name, NAME, r.w - ROAD * 2 - PAD * 2 - 2),
      room = r.h - ROAD * 2 - PAD * 2 - HEAD - (lines?.length ?? 0) * LINE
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
/** The road round one plot, as a path that starts at its top left corner. */
const ring = ({ x, y, w, h }) => {
  const [l, t, r, b, c] = [x + 2.5, y + 2.5, x + w - 2.5, y + h - 2.5, 7]
  return `M${l + c} ${t}H${r - c}Q${r} ${t} ${r} ${t + c}V${b - c}Q${r} ${b} ${r - c} ${b}H${l + c}Q${l} ${b} ${l} ${b - c}V${t + c}Q${l} ${t} ${l + c} ${t}`
}
/**
 * The paper as a map seen from above: each group is a plot sized by its marks, with roads between.
 * The road round a plot turns yellow as it is covered. `of(group)` gives how much, 0 to 1.
 * You are parked at the plot `here`, the best one to work on next.
 */
export function MapTiles({ groups, of, onPick, picked, shape, here }) {
  const box = useRef(null),
    w = useWidth(box),
    id = useId()
  const key = groups.map((g) => g.name + g.marks).join()
  const plan = useMemo(() => (w ? layout(groups, w - EDGE * 2, shape) : { tiles: [], h: 0, rest: [] }), [w, shape, key])
  // Progress changes often, sizes do not, so tiles look up the current group.
  const live = (g) => groups.find((x) => x.id === g.id) ?? g
  const { h } = plan,
    tiles = plan.tiles.map((t) => ({ ...t, x: t.x + EDGE, y: t.y + EDGE, g: live(t.g) })),
    rest = plan.rest.map(live),
    you = tiles.find((t) => t.g.id === here)
  const face = (g) => {
    const m = of(g)
    return { m, l: level(m), pct: `${Math.round(m * 100)}%` }
  }
  return (
    <div className="map-box" ref={box}>
      {h > 0 && (
        <div className="map" style={{ height: h + EDGE * 2 }} key={key}>
          {tiles.map(({ g, room, ...r }, i) => {
            const x = face(g),
              list = examined(g.chapters),
              more = Math.floor((room - 4) / 17)
            return (
              <button
                key={g.id}
                className="tile"
                data-level={x.l}
                aria-pressed={picked === undefined ? undefined : picked === g}
                style={{
                  ...{ left: r.x + ROAD, top: r.y + ROAD, width: r.w - ROAD * 2, height: r.h - ROAD * 2 },
                  ...{ '--m': x.m, '--i': i, '--turn': `${[90, 0, 118, 62, 0, 90][i % 6]}deg` },
                }}
                onClick={(e) => onPick(g, e.currentTarget)}
                aria-label={`${g.name}: ${g.marks} marks${list.length > 1 ? ` shared by ${list.length} chapters` : ''}, ${LEVELS[x.l]}, ${x.pct}`}
              >
                <span>
                  <b>
                    {g.marks}
                    {r.w > (x.l === 4 ? 158 : 134) && <small> marks</small>}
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
          <svg className="lanes" width={w} height={h + EDGE * 2} aria-hidden="true">
            {/* Each stretch of road is drawn once, as the right or bottom side of a plot. */}
            <path
              className="lane-dash"
              d={tiles
                .map(
                  (t) =>
                    (t.x + t.w < w - EDGE - 1 ? `M${t.x + t.w} ${t.y + 9}V${t.y + t.h - 7}` : '') +
                    (t.y + t.h < h + EDGE - 1 ? `M${t.x + 9} ${t.y + t.h}H${t.x + t.w - 7}` : ''),
                )
                .join('')}
            />
            {tiles.map((t) => {
              const { m } = face(t.g)
              return (
                <path
                  key={t.g.id}
                  className="lane-done"
                  d={ring(t)}
                  pathLength="1"
                  style={{ strokeDashoffset: 1 - m, opacity: m ? 1 : 0 }}
                />
              )
            })}
            {you && (
              <g
                key={`${id}${here}`}
                className="you-here"
                style={{ offsetPath: `path("${ring(you)}")`, offsetDistance: `${Math.max(3, face(you.g).m * 100)}%` }}
              >
                <g transform="scale(1.300)">
                  <AutoTop />
                </g>
              </g>
            )}
          </svg>
        </div>
      )}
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
              onClick={(e) => onPick(g, e.currentTarget)}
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
  // Where the best next step is. On a PC the side panel shows it until another plot is picked.
  const best = suggestions([s], state, examDays, day)[0],
    here = groups.find((g) => g.chapters.some((c) => c.id === best?.chapterId))
  const open = groups.find((g) => g.id === picked) ?? (wide ? (here ?? groups[0]) : null)
  return (
    <div className="map-page">
      <section aria-label={`Marks Map for ${s.name}`}>
        <div className="row between">
          <p className="map-sum">
            <b>
              <Odo>{Math.round(subjectProgress(s, state) * 100)}</Odo>%
            </b>{' '}
            ready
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
            here={here?.id}
            shape={wide ? 0.62 : 1.02}
            picked={wide ? open : undefined}
            onPick={(g) => setPicked(g.id)}
          />
        ) : (
          <GroupRows groups={groups} face={face} picked={wide ? open : undefined} onPick={(g) => setPicked(g.id)} />
        )}
        {known && (
          <p className="fine">
            More marks, bigger plot. The road round a plot turns yellow as you study, practise and revise it.
            {here && ' The auto waits at your best next step.'} Marks given to a whole unit are never split between its
            chapters.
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
              <button className="chapter-name" onClick={() => openChapter(x.chapterId)}>
                {x.name}
              </button>
              <small>{x.why}</small>
              <small>{Math.round(mastery(state.chapters[x.chapterId]) * 100)}% done</small>
            </div>
            <button
              className="soft"
              disabled={x.step === 'rev' && state.chapters[x.chapterId]?.rev === day}
              onClick={(e) => {
                const c = state.chapters[x.chapterId] ?? {}
                if (['study', 'pyq', 'rev'].every((k) => k === x.step || c[k])) petals(e.currentTarget)
                doStep(x.chapterId, x.step)
              }}
            >
              {x.step === 'study' ? 'Studied' : x.step === 'pyq' ? 'PYQs done' : 'Revised'}
            </button>
          </li>
        ))}
      </ol>
      {!list.length && <p className="empty">This paper is over, or there is nothing left here.</p>}
    </>
  )
}
