import { abilities } from '../ai/abilities'
import { useAI } from '../ai/keys'
import { allowed, provider, PROVIDERS } from '../ai/providers'
import { openAI } from './ai-buttons'
import './pick.css'

const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`)
/** Can photos be read now? `why` says why not, in words, and `fix` names the button that changes it. */
export function useSight() {
  const ai = useAI(),
    p = ai.using ? provider(ai.using) : null
  if (!p)
    return {
      p: null,
      why: 'Photos are read by an AI company, with your own API key. You have not set one up yet.',
      fix: 'Set up a key',
    }
  if (abilities(p).images) return { p, why: null }
  const others = PROVIDERS.filter((x) => abilities(x).images && allowed(x, ai.adult)).map((x) => x.name)
  return {
    p,
    why: `${p.name} reads only text, so it cannot read photos.${others.length ? ` ${list(others)} can.` : ''}`,
    fix: 'Change provider',
  }
}
/** Shown in place of a photo button that cannot be used: the same button in grey, the reason, and the way to change it. */
export const CannotSee = ({ sight, label, onFix = () => openAI({ view: 'setup', back: true }), children }) => (
  <div className="cannot">
    <button type="button" disabled>
      {label}
    </button>
    <p>
      <small>{sight.why}</small>
      {children}
    </p>
    <button type="button" className="ghost" onClick={onFix}>
      {sight.fix}
    </button>
  </div>
)
