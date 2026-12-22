import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './app/App'
import { DataProvider } from './app/data'
import { applyTheme } from './app/theme'
import { store } from './storage/store'
import './styles.css'
import './motion.css'

applyTheme(store.state.prefs)
void store.start().then(() => {
  applyTheme(store.state.prefs)
  createRoot(document.getElementById('root')).render(
    <DataProvider>
      <App />
    </DataProvider>,
  )
})
const save = () => void store.flush()
addEventListener('pagehide', save)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) save()
})
if (import.meta.env.PROD) registerSW({ immediate: true })
