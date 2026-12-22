/** The only way to reach the storage worker. Rejects when OPFS is missing, so the app can say so. */
export function openStorage(store) {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
  const waiting = new Map()
  let next = 1
  worker.onmessage = (e) => {
    const w = waiting.get(e.data.id)
    waiting.delete(e.data.id)
    if ('error' in e.data) w?.no(new Error(e.data.error))
    else w?.ok(e.data.value)
  }
  worker.onerror = () => {
    for (const w of waiting.values()) w.no(new Error('Storage could not start'))
    waiting.clear()
  }
  const ask = (body) =>
    new Promise((ok, no) => {
      const id = next++
      waiting.set(id, { ok: ok, no })
      worker.postMessage({ id, store, ...body })
    })
  return { load: () => ask({ op: 'load' }), save: (json, baseSeq) => ask({ op: 'save', json, baseSeq }) }
}
