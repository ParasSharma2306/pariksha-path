import { useState } from 'react'
import { today } from '../engine/dates'
import { migrate } from '../storage/migrate'
import { store, update } from '../storage/store'

/** AI tests are kept apart from the study data, so they are loaded only when a backup is made or restored. */
const aiTests = () => import('../storage/tests')

/** Study data and the text of AI tests. Never a photo and never a key. */
export async function downloadBackup() {
  const day = today()
  update((s) => ({ ...s, lastBackup: day }))
  const tests = await aiTests()
    .then(async ({ shelf, forBackup }) => {
      await shelf.start()
      return shelf.view.tests.map(forBackup)
    })
    .catch(() => [])
  const file = tests.length ? { ...store.state, aiTests: tests } : store.state
  const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }))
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
      const file = JSON.parse(await f.text()),
        state = migrate(file),
        // A file without them leaves the tests on this device alone.
        tests = Array.isArray(file.aiTests) ? file.aiTests.map((await aiTests()).readTest).filter(Boolean) : null
      setGot({ state, tests })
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
            This backup has {got.state.profile.subjects.length} subjects, {Object.keys(got.state.chapters).length}{' '}
            chapters with progress and {got.state.tasks.length} tasks. It will replace everything on this device.
            {got.tests && ` It also has ${got.tests.length} AI ${got.tests.length === 1 ? 'test' : 'tests'}.`}
          </p>
          <button
            className="main"
            onClick={async () => {
              if (got.tests) await (await aiTests()).shelf.replace(got.tests)
              update(() => ({ ...got.state, timer: null }))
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
