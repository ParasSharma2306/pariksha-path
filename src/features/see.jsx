import { useAI } from '../ai/keys'
import { provider } from '../ai/providers'
import { openAI } from './ai-buttons'
import './pick.css'

/** Can photos be read now? Every provider reads them, so only a key can be missing. `why` says so, in words. */
export function useSight() {
  const ai = useAI(),
    p = ai.using ? provider(ai.using) : null
  return {
    p,
    why: p ? null : 'Photos are read by an AI company, with your own API key. You have not set one up yet.',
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
      Set up a key
    </button>
  </div>
)
