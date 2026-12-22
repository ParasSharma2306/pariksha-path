import { askJSON } from './call.js'

const MINUTE = 60_000
/** The longest the app waits by itself. After that it stops, and the student can go on later. */
export const LONGEST_WAIT = 90
const sleep = (ms, signal) =>
  new Promise((ok) => {
    if (signal?.aborted) return ok()
    const t = setTimeout(ok, ms)
    signal?.addEventListener('abort', () => (clearTimeout(t), ok()), { once: true })
  })

/** When each company was last asked, so a second test cannot break the limit either. */
const past = new Map()
/** How long to hold the next request so it stays inside a company's limits. */
export function holdFor(able, sent, tokens, now) {
  const recent = sent.filter((x) => now - x.at < MINUTE),
    gap = recent.length ? recent.at(-1).at + able.gap - now : 0
  if (!able.minute) return Math.max(0, gap)
  let total = recent.reduce((a, x) => a + x.tokens, 0) + tokens,
    until = 0
  for (const x of recent) {
    if (total <= able.minute) break
    total -= x.tokens
    until = x.at + MINUTE - now
  }
  return Math.max(0, gap, until)
}

/**
 * Asks one request at a time, slowly enough for the company's limits.
 * Waits out a short limit, and tries once more when a company is busy.
 */
export function steady(
  p,
  key,
  able,
  { signal, onWait = () => {}, onDone = () => {}, send = askJSON, wait = sleep } = {},
) {
  const sent = past.get(p.id) ?? past.set(p.id, []).get(p.id)
  const hold = async (ms, why) => {
    if (ms <= 0) return
    if (ms > 1500) onWait({ until: Date.now() + ms, why })
    await wait(ms, signal)
    onWait(null)
  }
  return async (job) => {
    // A free plan may count the room asked for, so do not ask for more than a minute allows.
    const max = able.minute ? Math.min(job.max, Math.round(able.minute * 0.65)) : job.max,
      guess = Math.ceil((job.system.length + job.text.length) / 3.5) + Math.round(max / 2)
    for (let limits = 0, busy = 0; ;) {
      await hold(holdFor(able, sent, guess, Date.now()), 'pace')
      if (signal?.aborted) return { problem: 'stopped' }
      const mark = { at: Date.now(), tokens: guess }
      sent.push(mark)
      while (sent.length > 200) sent.shift()
      const got = await send(p, key, { ...job, max }, { signal })
      if (got.used?.input) mark.tokens = got.used.input + got.used.output
      onDone(got)
      if (got.problem === 'limit' && limits < 3) {
        const seconds = got.seconds ?? 15 * 2 ** limits
        limits++
        if (seconds <= LONGEST_WAIT) {
          await hold(seconds * 1000 + 300, 'limit')
          continue
        }
      }
      if (got.problem === 'busy' && busy++ < 1) {
        await hold(4000, 'busy')
        continue
      }
      return got
    }
  }
}
