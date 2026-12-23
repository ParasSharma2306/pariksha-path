import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { Crash } from './app/crash'
import { DataProvider } from './app/data'
import { applyTheme } from './app/theme'
import { watchUpdates } from './app/update'
import { store } from './storage/store'
import './styles.css'
import './motion.css'

applyTheme(store.state.prefs)
void store.start().then(() => {
  applyTheme(store.state.prefs)
  createRoot(document.getElementById('root')).render(
    <Crash>
      <DataProvider>
        <App />
      </DataProvider>
    </Crash>,
  )
})
const save = () => void store.flush()
addEventListener('pagehide', save)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) save()
})
if (import.meta.env.PROD) void watchUpdates()
