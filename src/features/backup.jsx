import { useState } from 'react'
import { saveFile } from '../app/file'
import { today } from '../engine/dates'
import { checkFile, migrate } from '../storage/migrate'
import { store, update } from '../storage/store'
import { toast } from '../ui/toast'

/** AI tests are kept apart from the study data, so they are loaded only when a backup is made or restored. */
const aiTests = () => import('../storage/tests')

/** Study data and the text of AI tests. Never a photo and never a key. */
async function backupText() {
  const tests = await aiTests()
    .then(async ({ shelf, forBackup }) => {
      await shelf.start()
      return shelf.view.tests.map(forBackup)
    })
    .catch(() => [])
  return JSON.stringify(tests.length ? { ...store.state, aiTests: tests } : store.state)
}
export async function downloadBackup() {
  const day = today()
  update((s) => ({ ...s, lastBackup: day }))
  saveFile(`pariksha-path-${day}.json`, await backupText(), 'application/json')
}
/** Browsers refuse to share a .json file, so this one is called .txt. The content is the same. */
const asText = (text) => new File([text], `pariksha-path-${today()}.txt`, { type: 'text/plain' })
export const canSend = () => {
  try {
    return !!navigator.canShare?.({ files: [asText('x')] })
  } catch {
    return false
  }
}
/** Opens the phone's own share sheet. The student picks where the file goes. */
export async function sendBackup() {
  const day = today()
  try {
    await navigator.share({ files: [asText(await backupText())] })
    update((s) => ({ ...s, lastBackup: day }))
  } catch (e) {
    if (e.name !== 'AbortError') toast('Could not send it. Download the backup instead.')
  }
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
        state = checkFile(migrate(file)),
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
        <input
          type="file"
          accept=".json,.txt,application/json,text/plain"
          onChange={(e) => void read(e.target.files?.[0])}
        />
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
