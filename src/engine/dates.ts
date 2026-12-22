const DAY = 86_400_000
const pad = (n: number) => String(n).padStart(2, '0')
/** Dates are plain YYYY-MM-DD strings in the student's own time zone. */
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => iso(new Date())
const utc = (s: string) => Date.parse(`${s}T00:00:00Z`)
export const addDays = (s: string, n: number) => new Date(utc(s) + n * DAY).toISOString().slice(0, 10)
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / DAY)
export const weekStart = (s: string) => addDays(s, -((new Date(utc(s)).getUTCDay() + 6) % 7))
export const weekOf = (s: string) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(s), i))
export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s)) && new Date(utc(s)).toISOString().slice(0, 10) === s
export const nice = (s: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('en-IN', { ...opts, timeZone: 'UTC' }).format(utc(s))
export const inDays = (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 ? `in ${n} days` : n === -1 ? 'yesterday' : `${-n} days ago`)
export const mins = (n: number) => (n < 60 ? `${Math.round(n)} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${Math.round(n % 60)} min` : ''}`)
/** "10:30" plus 180 minutes gives "10:30 am to 1:30 pm". */
export const timeRange = (start: string, minutes: number) => {
  const [h = 0, m = 0] = start.split(':').map(Number)
  const f = (t: number) => { const hh = Math.floor(t / 60) % 24; return `${hh % 12 || 12}:${pad(t % 60)} ${hh < 12 ? 'am' : 'pm'}` }
  return `${f(h * 60 + m)} to ${f(h * 60 + m + minutes)}`
}
