import { patch } from '../app/actions'
import { install, installed, isApple, useInstall } from '../app/install'
import { setNav } from '../app/nav'
import { resolveTheme, THEMES } from '../app/theme'
import { emptyState } from '../storage/migrate'
import { store, useAppState } from '../storage/store'
import { Dialog, Switch } from '../ui/kit'

export default function Settings() {
  const p = useAppState().prefs,
    prompt = useInstall(),
    set = (x) => patch({ prefs: { ...store.state.prefs, ...x } })
  return (
    <Dialog title="Theme and settings" onClose={() => setNav({ dialog: null })}>
      <div className="stack">
        <div className="themes" role="group" aria-label="Theme">
          <button aria-pressed={p.theme === 'auto'} onClick={() => set({ theme: 'auto', accent: null })}>
            Match my phone
          </button>
          {THEMES.map((t) => (
            <button
              key={t.id}
              aria-pressed={p.theme === t.id}
              onClick={() => set({ theme: t.id, accent: null })}
              style={{ background: t.card, color: t.ink, borderColor: t.accent }}
            >
              <i style={{ background: t.ground }} />
              <i style={{ background: t.cap }} />
              {t.name}
            </button>
          ))}
        </div>
        <label className="field">
          <span>Main colour</span>
          <input
            type="color"
            value={p.accent ?? resolveTheme(p.theme).accent}
            onChange={(e) => set({ accent: e.target.value })}
          />
          <small>We adjust it a little if text would be hard to read.</small>
        </label>
        <Switch
          label="Moving road"
          on={p.motion}
          set={(motion) => set({ motion })}
          hint="The road on Today rolls towards you. Off when your device asks for less motion."
        />
        <Switch label="Highlight on hover" on={p.hover} set={(hover) => set({ hover })} />
        <Switch
          label="Low-power mode"
          on={p.lowPower}
          set={(lowPower) => set({ lowPower })}
          hint="Turns off all movement and shadows."
        />
        <button onClick={() => set(emptyState().prefs)}>Reset theme</button>
        {!installed() &&
          (prompt ? (
            <button className="main" onClick={install}>
              Install the app
            </button>
          ) : (
            isApple() && (
              <p>
                To install: tap Share, then Add to Home Screen. The installed app keeps its own data, so move your
                progress with a backup file.
              </p>
            )
          ))}
      </div>
    </Dialog>
  )
}
