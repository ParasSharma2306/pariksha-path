import { confidence, tick } from '../app/actions'
import { nice } from '../engine/dates'
import { useAppState } from '../storage/store'
import { Icon } from '../ui/kit'
import { petals } from '../ui/petals'

const NAMES = { study: 'Study', pyq: 'PYQs', rev: 'Revision' }
const KEYS = Object.keys(NAMES)

/** The three steps of a chapter. `dates` also shows when each was done. */
export function Ticks({ c, dates }) {
  const st = useAppState().chapters[c.id]
  return (
    <div className="ticks" role="group" aria-label={`Progress in ${c.name}`}>
      {KEYS.map((k) => (
        <button
          key={k}
          aria-pressed={!!st?.[k]}
          title={st?.[k] ? `Ticked ${nice(st[k])}` : undefined}
          onClick={(e) => {
            if (!st?.[k] && KEYS.every((x) => x === k || st?.[x])) petals(e.currentTarget)
            tick(c.id, k)
          }}
        >
          <Icon name={st?.[k] ? 'check' : 'plus'} size={15} />
          <span>
            {NAMES[k]}
            {dates && st?.[k] && <small>{nice(st[k], { day: 'numeric', month: 'short' })}</small>}
          </span>
        </button>
      ))}
    </div>
  )
}
export function Feel({ c }) {
  const st = useAppState().chapters[c.id]
  return (
    <div role="group" aria-label={`Confidence in ${c.name}`}>
      {['Shaky', 'Okay', 'Sure'].map((name, i) => (
        <button
          key={name}
          aria-pressed={st?.conf === i + 1}
          aria-label={`${i + 1} of 3, ${name.toLowerCase()}`}
          onClick={() => confidence(c.id, i + 1)}
        >
          {name}
        </button>
      ))}
    </div>
  )
}
