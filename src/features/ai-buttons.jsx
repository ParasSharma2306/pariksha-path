import { setNav } from '../app/nav'
import { copyText } from '../ai/prompts'
import { toast } from '../ui/toast'

/** `say` shows the result. Inside a dialog a toast would be hidden behind it. */
export async function copyForAI(action, ask, say = toast) {
  try {
    await navigator.clipboard.writeText(copyText(action, ask))
    say('Copied. Paste it into any AI app.')
  } catch {
    say('Copying is blocked in this browser.')
  }
}
export const openAI = (x = {}) => setNav({ dialog: 'ai', ai: x })

/** Under a question or a mistake. Copying needs no key and sends nothing. `ask` is a function, called on a tap. */
export const AIButtons = ({ ask, action, about, photo }) => (
  <div className="row ai-row no-print">
    <button className="ghost" aria-label={`Copy for AI: ${about}`} onClick={() => void copyForAI(action, ask())}>
      Copy for AI
    </button>
    <button className="ghost" aria-label={`AI help: ${about}`} onClick={() => openAI({ ask: ask(), action })}>
      AI help
    </button>
    {photo && (
      <button
        className="ghost"
        aria-label={`Mark from a photo: ${about}`}
        onClick={() => openAI({ ask: ask(), action: 'photo' })}
      >
        Mark from a photo
      </button>
    )}
  </div>
)
