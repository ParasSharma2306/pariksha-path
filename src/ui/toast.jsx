import { useEffect, useSyncExternalStore } from 'react'

let now = null,
  n = 0
const ls = new Set()
const set = (x) => {
  now = x
  for (const l of ls) l()
}
/** A short message at the foot of the screen. `undo` adds a button that takes the change back. */
export const toast = (text, undo) => set({ text, undo, id: ++n })
const watch = (l) => {
  ls.add(l)
  return () => {
    ls.delete(l)
  }
}
export function Toaster() {
  const t = useSyncExternalStore(watch, () => now)
  useEffect(() => {
    if (!t) return
    const id = setTimeout(() => set(null), t.undo ? 7000 : 3200)
    return () => clearTimeout(id)
  }, [t])
  return (
    <div className="toaster" role="status">
      {t && (
        <p className="toast" key={t.id}>
          <span>{t.text}</span>
          {t.undo && (
            <button
              onClick={() => {
                t.undo()
                set(null)
              }}
            >
              Undo
            </button>
          )}
        </p>
      )}
    </div>
  )
}
