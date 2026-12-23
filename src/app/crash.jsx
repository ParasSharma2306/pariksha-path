import { Component } from 'react'
import { downloadBackup } from '../features/backup'
import { store } from '../storage/store'

/** A part of the app that was not kept for offline use, or that is gone after a new release. */
const notLoaded = (e) => /import|module|chunk|preload/i.test(`${e?.name} ${e?.message}`)

/** Shown in place of a part that broke. The study data is separate from the screen, so it can still be saved. */
export class Crash extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) {
    return { error }
  }
  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <section className="crash card stack" role="alert">
        <h2>{notLoaded(error) ? 'This part could not be loaded' : 'Something went wrong'}</h2>
        <p>
          {notLoaded(error)
            ? 'You may be offline, or the app was just updated. Your progress is safe.'
            : 'This screen stopped working. Your saved progress is still on this device. Download a backup first if you are worried.'}
        </p>
        <div className="row">
          <button
            className="main"
            onClick={async () => {
              await store.flush()
              location.reload()
            }}
          >
            Reload
          </button>
          <button onClick={() => void downloadBackup()}>Download my backup</button>
          {this.props.onClose && <button onClick={this.props.onClose}>Close</button>}
        </div>
      </section>
    )
  }
}
