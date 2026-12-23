import { useState } from 'react'
import { patch } from '../app/actions'
import { note, setNote } from '../app/device'
import { install, installed, isApple, useInstall } from '../app/install'
import { reveal, setNav } from '../app/nav'
import { resolveTheme, THEMES } from '../app/theme'
import { emptyState } from '../storage/migrate'
import { store, useAppState } from '../storage/store'
import { Dialog, Switch } from '../ui/kit'
import { useAI } from '../ai/keys'
import { provider } from '../ai/providers'
import { openAI } from './ai-buttons'

function Postcard({ t }) {
  const id = `card-${t.id}`
  return (
    <svg viewBox="0 0 120 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor={t.high} />
        <stop offset="1" stopColor={t.sky} />
      </linearGradient>
      <path d="M0 0h120v40H0z" fill={`url(#${id})`} />
      <circle cx="78" cy="29" r="9" fill={t.dark && t.id !== 'dusk' ? '#f3ecd2' : t.cap} />
      <path
        d="M0 40V30q16-10 32-2t30-5 30 6 28-7v18z"
        style={{ fill: `color-mix(in srgb, ${t.ground} 45%, ${t.sky})` }}
      />
      <path d="M0 37q60-5 120 0v27H0z" fill={t.ground} />
      <path d="M68 36h5l24 28H46z" fill={t.asphalt} stroke={t.id === 'contrast' ? '#fff' : 'none'} />
      <path d="M70.500 38L72 64" stroke="#fff" strokeWidth="1.800" strokeDasharray="4 4" />
      <path d="M14 58V41q0-7 9-7t9 7v17z" fill="#fff" />
      <path d="M14 43v-2q0-7 9-7t9 7v2z" fill={t.cap} />
    </svg>
  )
}

export default function Settings() {
  const p = useAppState().prefs,
    ai = useAI(),
    prompt = useInstall(),
    [flat, setFlat] = useState(() => note('flat')),
    set = (x) => patch({ prefs: { ...store.state.prefs, ...x } })
  return (
    <Dialog title="Theme and settings" onClose={() => setNav({ dialog: null })}>
      <div className="stack">
        <div className="themes" role="group" aria-label="Theme">
          <button
            className="auto-theme"
            aria-pressed={p.theme === 'auto'}
            onClick={(e) => reveal(e, () => set({ theme: 'auto', accent: null }))}
          >
            Match my device
          </button>
          {THEMES.map((t) => (
            <button
              key={t.id}
              aria-pressed={p.theme === t.id}
              onClick={(e) => reveal(e, () => set({ theme: t.id, accent: null }))}
              style={{ background: t.card, color: t.ink }}
            >
              <Postcard t={t} />
              <span>{t.name}</span>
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
          hint="Turns off all movement, 3D and shadows."
        />
        {flat && !p.lowPower && (
          <div className="row between">
            <p>The 3D road is off, because it was too slow on this device.</p>
            <button
              onClick={() => {
                setNote('flat', undefined)
                setFlat(false)
              }}
            >
              Try 3D again
            </button>
          </div>
        )}
        <button onClick={() => set(emptyState().prefs)}>Reset theme</button>
        <button onClick={() => openAI({ view: 'setup' })}>
          AI help: {ai.using ? `on, with ${provider(ai.using).name}` : 'off'}
        </button>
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
