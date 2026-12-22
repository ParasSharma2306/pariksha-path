import { useSyncExternalStore } from 'react'
import type { AppState } from '../engine/types'
import { openStorage, type Storage } from './client'
import { emptyState, migrate, NewerDataError } from './migrate'

export type SaveStatus = 'loading' | 'saved' | 'saving' | 'off' | 'error'
type Change = (s: AppState) => AppState

/**
 * Holds the state in memory and saves it through the worker.
 * Unsaved changes are kept as functions, so if another tab saved first they are replayed on its newer copy.
 */
export class Store {
  state = emptyState()
  status: SaveStatus = 'loading'
  problem = ''
  repaired = false
  private seq = 0
  private pending: Change[] = []
  private busy = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private listeners = new Set<() => void>()
  private channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('pariksha-state')

  constructor(private storage: () => Storage = () => openStorage('state')) {}
  private disk: Storage | null = null

  async start() {
    try {
      this.disk = this.storage()
      const got = await this.disk.load()
      if (got.json !== null) this.state = migrate(JSON.parse(got.json))
      this.seq = got.seq
      this.repaired = got.damaged
      this.status = 'saved'
      if (this.channel) this.channel.onmessage = () => void this.refresh()
    } catch (e) {
      this.disk = null
      this.status = 'off'
      this.problem = e instanceof NewerDataError ? e.message : ''
    }
    this.emit()
  }
  update = (change: Change) => {
    const next = change(this.state)
    if (next === this.state) return
    this.state = next
    if (this.disk) {
      this.pending.push(change)
      this.status = 'saving'
      clearTimeout(this.timer)
      this.timer = setTimeout(() => void this.flush(), 250)
    }
    this.emit()
  }
  async flush(): Promise<void> {
    if (this.busy || !this.disk || !this.pending.length) return
    this.busy = true
    clearTimeout(this.timer)
    try {
      for (let tries = 0; this.pending.length && tries < 20; tries++) {
        const sent = this.pending.length
        const r = await this.disk.save(JSON.stringify(this.state), this.seq)
        if (r.ok) { this.seq = r.seq; this.pending.splice(0, sent); this.channel?.postMessage(r.seq) }
        else this.rebase(r.latest.seq, r.latest.json)
      }
      this.status = this.pending.length ? 'saving' : 'saved'
      this.problem = ''
    } catch (e) {
      this.status = 'error'
      this.problem = e instanceof Error ? e.message : ''
      this.timer = setTimeout(() => void this.flush(), 5000)
    } finally { this.busy = false }
    this.emit()
  }
  private rebase(seq: number, json: string) {
    this.state = this.pending.reduce((s, f) => f(s), migrate(JSON.parse(json)))
    this.seq = seq
  }
  private async refresh() {
    if (this.busy || !this.disk) return
    try {
      const got = await this.disk.load()
      if (got.json !== null && got.seq > this.seq && !this.busy) { this.rebase(got.seq, got.json); this.emit() }
    } catch { /* the next save reports any real problem */ }
  }
  private emit() { for (const l of this.listeners) l() }
  subscribe = (l: () => void) => { this.listeners.add(l); return () => { this.listeners.delete(l) } }
}

export const store = new Store()
export const update = store.update
export const useAppState = () => useSyncExternalStore(store.subscribe, () => store.state)
export const useSaveStatus = () => useSyncExternalStore(store.subscribe, () => store.status)
