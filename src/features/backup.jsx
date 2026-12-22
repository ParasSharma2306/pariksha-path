import { useState } from 'react'
import { today } from '../engine/dates'
import { migrate } from '../storage/migrate'
import { store, update } from '../storage/store'

export function downloadBackup() {
  const day = today()
  update((s) => ({ ...s, lastBackup: day }))
  const url = URL.createObjectURL(new Blob([JSON.stringify(store.state)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `pariksha-path-${day}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
export function ImportBackup() {
  const [got, setGot] = useState(null),
    [msg, setMsg] = useState('')
  const read = async (f) => {
    setGot(null)
    setMsg('')
    if (!f) return
    try {
      setGot(migrate(JSON.parse(await f.text())))
    } catch (e) {
      setMsg(e instanceof SyntaxError ? 'This file is not a Pariksha Path backup.' : e.message)
    }
  }
  return (
    <div className="stack">
      <label className="field">
        <span>Choose a backup file</span>
        <input type="file" accept=".json,application/json" onChange={(e) => void read(e.target.files?.[0])} />
      </label>
      {got && (
        <div className="notice">
          <p>
            This backup has {got.profile.subjects.length} subjects, {Object.keys(got.chapters).length} chapters with
            progress and {got.tasks.length} tasks. It will replace everything on this device.
          </p>
          <button
            className="main"
            onClick={() => {
              update(() => ({ ...got, timer: null }))
              setGot(null)
              setMsg('Backup restored.')
            }}
          >
            Replace with this backup
          </button>
        </div>
      )}
      {msg && <p role="status">{msg}</p>}
    </div>
  )
}
