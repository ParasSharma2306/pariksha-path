import type { SaveResult } from './slots'
import type { LoadResult, Reply, Request } from './worker'

export interface Storage { load(): Promise<LoadResult>; save(json: string, baseSeq: number): Promise<SaveResult> }
type Body = { op: 'load' } | { op: 'save'; json: string; baseSeq: number }

/** Typed door to the storage worker. Rejects when OPFS is missing, so the app can say so. */
export function openStorage(store: string): Storage {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  const waiting = new Map<number, { ok: (v: never) => void; no: (e: Error) => void }>()
  let next = 1
  worker.onmessage = (e: MessageEvent<Reply>) => {
    const w = waiting.get(e.data.id)
    waiting.delete(e.data.id)
    if ('error' in e.data) w?.no(new Error(e.data.error))
    else w?.ok(e.data.value as never)
  }
  worker.onerror = () => { for (const w of waiting.values()) w.no(new Error('Storage could not start')); waiting.clear() }
  const ask = <T>(body: Body) => new Promise<T>((ok, no) => {
    const id = next++
    waiting.set(id, { ok: ok as (v: never) => void, no })
    worker.postMessage({ id, store, ...body } as Request)
  })
  return { load: () => ask<LoadResult>({ op: 'load' }), save: (json, baseSeq) => ask<SaveResult>({ op: 'save', json, baseSeq }) }
}
