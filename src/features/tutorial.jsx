import { useEffect, useRef, useState } from 'react'
import { still } from '../app/nav'
import { seeStep, useAI } from '../ai/keys'
import { targetOf } from '../ai/target'
import { nice } from '../engine/dates'
import { Icon, Odo, Trip } from '../ui/kit'
import './tutorial.css'

const LOAD = {
  anthropic: () => import('../ai/tutorials/anthropic'),
  openai: () => import('../ai/tutorials/openai'),
  google: () => import('../ai/tutorials/google'),
  groq: () => import('../ai/tutorials/groq'),
  shared: () => import('../ai/tutorials/shared'),
}
/** The tutorials for one provider, in order: [id, tutorial, date checked]. Null while loading. */
export function useTutorials(p) {
  const [list, setList] = useState(null)
  useEffect(() => {
    let on = true
    Promise.all([LOAD[p.id](), LOAD.shared()])
      .then(([own, shared]) => {
        const all = [own.default, shared.default].flatMap(({ checked, ...x }) =>
          Object.entries(x).map(([id, t]) => [`${p.id}-${id}`, t, checked]),
        )
        if (on) setList(all)
      })
      .catch(() => on && setList([]))
    return () => {
      on = false
    }
  }, [p])
  return list
}

/** After this long without a tap, an arrow shows where to tap. */
const PAUSE = 3500
const Hand = () => (
  <svg className="hand" viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
    <path d="M4 2l15 11.500-6.600.900 3.900 7.300-3.300 1.700-3.800-7.400L4 20.500z" />
  </svg>
)

function Tap({ go, className = '', children, ...x }) {
  return (
    <button type="button" className={`sim-btn ${className}`} data-go={go ? '' : undefined} {...x}>
      {children}
      {go && <Hand />}
    </button>
  )
}
/** One part of a practice screen. Nothing here can be typed in. */
function Block({ b }) {
  if (b.h)
    return (
      <div className="row between">
        <h4>{b.h}</h4>
        {b.btn && <Tap go={b.go}>{b.btn}</Tap>}
      </div>
    )
  if (b.btn) return <Tap go={b.go}>{b.btn}</Tap>
  if (b.p) return <p>{b.p}</p>
  if (b.blank)
    return (
      <div className="sim-blank" aria-hidden="true">
        {Array.from({ length: b.blank }, (_, i) => (
          <i key={i} />
        ))}
      </div>
    )
  if (b.field)
    return (
      <div className="sim-field">
        <span className={b.quiet ? 'sr' : ''}>{b.field}</span>
        <b>{b.value}</b>
      </div>
    )
  if (b.pick)
    return (
      <div className="sim-pick" role="group" aria-label={b.pick}>
        {!b.quiet && <span>{b.pick}</span>}
        {b.from.map((x) => (
          <Tap key={x} go={b.go.includes(x)} aria-pressed={b.on === x}>
            {x}
          </Tap>
        ))}
      </div>
    )
  if (b.switch)
    return (
      <Tap go={b.go} className="sim-switch" role="switch" aria-checked={b.on}>
        <span>{b.switch}</span>
        <i aria-hidden="true" />
      </Tap>
    )
  if (b.key)
    return (
      <div className="sim-key">
        <code>practice-key-not-real</code>
        <Tap go={b.go}>Copy</Tap>
      </div>
    )
  if (b.money) return <Money {...b} />
  if (b.row)
    return (
      <div className="sim-row">
        <div>
          <b>{b.row}</b>
          {b.note && <small>{b.note}</small>}
        </div>
        {b.does?.map((x) => (
          <Tap key={x} go={b.go?.includes(x)}>
            {x}
          </Tap>
        ))}
        {b.bin && (
          <Tap go={b.go} aria-label="Delete">
            <svg viewBox="0 0 24 24" width="20" height="20" className="bin" aria-hidden="true">
              <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5" />
            </svg>
          </Tap>
        )}
      </div>
    )
  const items = b.tabs ?? b.menu
  return (
    <nav className={b.tabs ? 'sim-tabs' : b.go ? 'sim-menu' : 'sim-menu used'} aria-label={b.title ?? 'Top menu'}>
      {b.title && <span>{b.title}</span>}
      {items.map((x) => (
        <Tap key={x} go={b.go?.includes(x)} aria-current={b.on === x ? 'page' : undefined}>
          {x}
        </Tap>
      ))}
    </nav>
  )
}
/** A balance that rolls up to its new value. */
function Money({ money, from, to }) {
  const [now, setNow] = useState(from && !still() ? from : to)
  useEffect(() => {
    const t = setTimeout(() => setNow(to), 700)
    return () => clearTimeout(t)
  }, [to])
  return (
    <div className="sim-money">
      <span>{money}</span>
      <b>
        <Odo>{now}</Odo>
      </b>
    </div>
  )
}
function Screen({ step, onRight, onWrong, waiting, hint }) {
  const parts = (list) => list.map((b, i) => <Block key={i} b={b} />)
  const menu = step.blocks.filter((b) => b.menu),
    rest = step.blocks.filter((b) => !b.menu)
  return (
    <div
      className="sim"
      role="group"
      aria-label="Practice screen, not the real site"
      data-waiting={waiting || undefined}
      onClick={(e) => (e.target.closest('[data-go]') ? onRight() : onWrong())}
    >
      <p className="sim-note">Practice screen, not the real site</p>
      <p className="sim-url">
        <span className="sr">Address: </span>
        {step.url}
      </p>
      <div className="sim-page">
        {/* What is behind a dialog cannot be used, as on a real page. */}
        <div className={menu.length ? 'sim-body with-menu' : 'sim-body'} inert={!!step.dialog}>
          {parts(menu)}
          <div>{parts(rest)}</div>
        </div>
        {step.dialog && (
          <div className="sim-dialog" role="group" aria-label={step.dialog.title ?? step.dialog.about}>
            {step.dialog.title && <h4>{step.dialog.title}</h4>}
            {parts(step.dialog.blocks)}
          </div>
        )}
      </div>
      <p className="sim-more" role="status">
        {hint ? (
          <b key={hint.n}>Not that one. Tap {hint.target === 'the bin' ? hint.target : `“${hint.target}”`}.</b>
        ) : (
          'Only the parts you need are drawn. The real page has more on it.'
        )}
      </p>
    </div>
  )
}

const fill = (x, p) => JSON.parse(JSON.stringify(x).replaceAll('{name}', p.name).replaceAll('{company}', p.company))

export default function Tutorial({ id, p, list, onOpen, onBack }) {
  const i = list.findIndex(([x]) => x === id),
    [, raw, checked] = list[i],
    { title, steps } = fill(raw, p),
    next = list[i + 1]
  const ai = useAI(),
    kept = ai.seen[id] ?? 0,
    // A finished tutorial starts again from the beginning.
    [at, setAt] = useState(kept < steps.length ? kept : 0),
    [hint, setHint] = useState(null),
    [paused, setPaused] = useState(-1)
  const step = steps[at],
    target = targetOf(step),
    last = at === steps.length - 1,
    waiting = !!target && (still() || !!hint || paused === at)
  const line = useRef(null)
  const move = (n) => {
    setHint(null)
    setAt(n)
    seeStep(id, n)
  }
  const on = () => {
    if (!last) return move(at + 1)
    seeStep(id, steps.length)
    onBack()
  }
  // Each step is read out, and the next Tab goes into its screen.
  useEffect(() => {
    line.current?.focus({ preventScroll: true })
    line.current?.closest('dialog')?.scrollTo(0, 0)
  }, [at])
  useEffect(() => {
    const t = setTimeout(() => setPaused(at), PAUSE)
    return () => clearTimeout(t)
  }, [at])
  return (
    <div className="tut" data-text={step.blocks ? undefined : ''}>
      <div className="tut-say">
        <div className="paper-trip">
          <Trip value={(at + 1) / steps.length} label={`Step ${at + 1} of ${steps.length}`} />
          <small aria-hidden="true">
            {at + 1} of {steps.length}
          </small>
        </div>
        <h3 ref={line} tabIndex={-1}>
          <span className="sr">
            {title}, step {at + 1} of {steps.length}.{' '}
          </span>
          {step.say}
        </h3>
        {step.more && <p>{step.more}</p>}
        {step.text && <p>{step.text}</p>}
        {step.list && (
          <ul>
            {step.list.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
        {step.check && <small>We could not see this page ourselves, so there is no practice screen for it.</small>}
        {step.open && (
          <a className="button" href={step.open} target="_blank" rel="noreferrer">
            Open the real page
          </a>
        )}
      </div>
      {step.blocks && (
        <Screen
          key={at}
          step={step}
          waiting={waiting}
          hint={hint}
          onRight={on}
          onWrong={() => target && setHint({ n: (hint?.n ?? 0) + 1, target })}
        />
      )}
      <div className="tut-foot">
        <div className="row">
          <button disabled={at === 0} onClick={() => move(at - 1)}>
            Back
          </button>
          <button className={target ? '' : 'main'} onClick={on}>
            {last ? 'Finish' : target ? 'Skip this step' : 'Next'}
          </button>
          {at > 0 && (
            <button className="ghost" onClick={() => move(0)}>
              Start again
            </button>
          )}
        </div>
        {last && next && (
          <button
            onClick={() => {
              seeStep(id, steps.length)
              onOpen(next[0])
            }}
          >
            Next: {next[1].title}
          </button>
        )}
        <small>
          Checked on {nice(checked, { day: 'numeric', month: 'long', year: 'numeric' })}
          {step.source && (
            <>
              {' '}
              with{' '}
              <a href={step.source} target="_blank" rel="noreferrer">
                {p.company}’s own page
              </a>
            </>
          )}
          . Pages can change.
        </small>
      </div>
    </div>
  )
}

/** The list of tutorials for a provider. */
export function TutorialList({ p, list, onOpen }) {
  const { seen } = useAI()
  if (!list) return <p className="empty">Loading</p>
  if (!list.length) return <p className="empty">The tutorials could not load. Connect to the internet once.</p>
  return (
    <section>
      <h4>Learn how, with practice screens</h4>
      <ol className="tuts">
        {list.map(([id, t]) => {
          const n = seen[id] ?? 0
          return (
            <li key={id}>
              <button onClick={() => onOpen(id)}>
                <span>
                  {t.title}
                  {t.optional && <small>Not needed for free use of {p.name}</small>}
                </span>
                <small>
                  {n >= t.steps.length ? 'Done' : n ? `Step ${n + 1} of ${t.steps.length}` : `${t.steps.length} steps`}
                </small>
                <Icon name={n >= t.steps.length ? 'check' : 'right'} size={18} />
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
