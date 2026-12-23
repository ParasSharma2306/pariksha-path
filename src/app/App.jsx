import { Suspense, useEffect, useRef, useState } from 'react'
import { carryOver } from '../engine/planner'
import { store, update, useAppState, useSaveStatus } from '../storage/store'
import { endPhase, pauseTimer, startTimer } from './actions'
import { useBusy, useIsBusy } from './busy'
import { Crash } from './crash'
import { useData } from './data'
import { go, setNav, TABS, useNav } from './nav'
import { ready } from './ready'
import { applyTheme } from './theme'
import { updateNow, useUpdate } from './update'
import { AutoSide } from '../ui/auto'
import { Bar, Icon, useMarker } from '../ui/kit'
import { toast, Toaster } from '../ui/toast'
import { downloadBackup } from '../features/backup'
import { subjectProgress } from '../engine/subject'
import { Setup } from '../features/setup'
import { Today } from '../features/today'
import { beep, Clock } from '../features/timer'
import { Syllabus } from '../features/syllabus'

const Practice = ready(() => import('../features/practice'))
const Progress = ready(() => import('../features/progress'))
const About = ready(() => import('../features/about'))
const Palette = ready(() => import('../features/palette'))
const Settings = ready(() => import('../features/settings'))
const Drive = ready(() => import('../features/drive'))
const AI = ready(() => import('../features/ai'))
const Eve = ready(() => import('../features/eve'))
const Share = ready(() => import('../features/share'))
const Chapter = ready(() => import('../features/chapter'))
const Study = ready(() => import('../features/study'))
const Sit = ready(() => import('../features/sit'))
const TimeLog = ready(() => import('../features/timelog'))
// Only in the preview build. The public build does not contain this page.
const Review = __SHOW_UNREVIEWED__ ? ready(() => import('../features/review')) : null
// Fetch the rest once the first screen is up, so everything opens at once.
setTimeout(() => {
  for (const part of [Practice, Progress, Chapter, Sit, Study, TimeLog, Drive, Settings, Palette])
    part.fetch().catch(() => {})
}, 1200)
export const TAB_NAME = { today: 'Today', syllabus: 'Syllabus', practice: 'Practice', progress: 'Progress' }

/** Tapping the tab you are on goes back to its first view. */
const HOME = { today: 'day', syllabus: 'map', progress: 'overview' }

function takeChallenge() {
  const raw = window.__challenge || location.hash.slice(1)
  window.__challenge = ''
  if (location.hash) history.replaceState(null, '', location.pathname)
  if (raw.startsWith('c=')) go('practice', undefined, { quick: raw })
}

/** The four tabs. On phones you drive along the top of the bar to the tab you choose. */
function Tabs({ page }) {
  const [ref, at] = useMarker(page)
  return (
    <nav className="tabs" aria-label="Main" ref={ref}>
      {at && (
        <i className="marker" style={at}>
          <AutoSide size={28} />
        </i>
      )}
      {TABS.map((t) => (
        <button
          key={t}
          aria-current={page === t ? 'page' : undefined}
          onClick={() => go(t, page === t ? HOME[t] : undefined)}
        >
          <i>
            <Icon name={t} />
          </i>
          <span>{TAB_NAME[t]}</span>
        </button>
      ))}
    </nav>
  )
}
function SaveBadge() {
  const s = useSaveStatus()
  const text = { loading: 'Loading', saved: 'Saved', saving: 'Saving', off: 'Not saving', error: 'Save failed' }[s]
  return (
    <span className={`save ${s}`} role="status">
      <i aria-hidden="true" />
      {text}
    </span>
  )
}
/** While something is going on this is only a short message, so the page does not jump or reload. */
function UpdateReady() {
  const { ready } = useUpdate(),
    busy = useIsBusy(),
    [late, setLate] = useState(false)
  const told = useRef(false)
  useEffect(() => {
    if (!ready || told.current) return
    // A moment later, when a page that has just opened knows if a timer is running.
    const t = setTimeout(() => {
      told.current = true
      if (busy) toast('Update ready. It waits until you finish.')
    }, 400)
    return () => clearTimeout(t)
  }, [ready, busy])
  if (!ready || busy) return null
  return (
    <div className="notice row between update">
      <p role="status">
        <b>Update ready.</b>{' '}
        {late ? 'A test or timer is open in another tab. Finish it first.' : 'Your progress stays.'}
      </p>
      <button onClick={async () => setLate(!(await updateNow()))}>Update now</button>
    </div>
  )
}
const Save = () => <button onClick={() => void downloadBackup()}>Download my backup</button>
function StorageNotice() {
  const s = useSaveStatus()
  if (s === 'off')
    return (
      <div className="notice bad stack" role="alert">
        <p>
          <b>Your progress is not being saved.</b>{' '}
          {store.problem ||
            'This browser is blocking storage. Private windows and old browsers do this. Open the site in a normal, up-to-date browser window, or download a backup before you close this page.'}
        </p>
        {!store.problem && <Save />}
      </div>
    )
  if (s === 'error')
    return (
      <div className="notice bad stack" role="alert">
        <p>
          <b>The last change could not be saved.</b> Your phone may be full. Free some space and keep this page open. We
          will keep trying.
        </p>
        <Save />
      </div>
    )
  if (store.repaired)
    return (
      <p className="notice">
        The last save was cut off, so your previous save was loaded. A very recent change may be missing.
      </p>
    )
  return null
}

export function App() {
  const state = useAppState(),
    nav = useNav(),
    { day, missing, subjects } = useData()
  useEffect(() => {
    applyTheme(state.prefs)
  }, [state.prefs])
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)'),
      re = () => applyTheme(store.state.prefs)
    mq.addEventListener('change', re)
    addEventListener('hashchange', takeChallenge)
    takeChallenge()
    return () => {
      mq.removeEventListener('change', re)
      removeEventListener('hashchange', takeChallenge)
    }
  }, [])
  useEffect(() => {
    if (state.carriedOn !== day) update((s) => ({ ...s, tasks: carryOver(s.tasks, day), carriedOn: day }))
  }, [day, state.carriedOn])
  // Setup is a long page. The app opens at the top, also after restoring a backup from it.
  const started = state.profile.ready
  useEffect(() => {
    scrollTo(0, 0)
  }, [started])
  const timer = state.timer
  useBusy('timer', !!timer?.endsAt)
  // Asks the browser not to clear the data when space runs low. Some browsers ask the student, so it waits for real use.
  const used = Object.keys(state.activity).length > 1
  useEffect(() => {
    if (used)
      void navigator.storage
        ?.persisted?.()
        .then((yes) => yes || navigator.storage.persist())
        .catch(() => {})
  }, [used])
  useEffect(() => {
    if (!timer?.endsAt) return
    const t = setInterval(() => {
      if (Date.now() >= timer.endsAt) {
        clearInterval(t)
        beep()
        endPhase(timer.id)
      }
    }, 500)
    return () => clearInterval(t)
  }, [timer])
  useEffect(() => {
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (store.state.profile.ready) setNav({ dialog: 'palette' })
        return
      }
      const el = e.target
      if (
        e.code !== 'Space' ||
        e.repeat ||
        el.closest('input,textarea,select,button,a,summary,dialog,[contenteditable]')
      )
        return
      const t = store.state.timer
      if (t) {
        e.preventDefault()
        if (t.endsAt) pauseTimer()
        else startTimer(t)
      }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])

  if (Review && nav.page === 'review')
    return (
      <main className="review">
        <Suspense fallback={<p className="empty">Loading</p>}>
          <Review />
        </Suspense>
        <Toaster />
      </main>
    )
  if (!state.profile.ready && nav.page !== 'about')
    return (
      <main className="setup">
        <StorageNotice />
        <Setup />
      </main>
    )
  const wait = <p className="empty">Loading</p>
  const title = nav.page === 'about' ? 'About' : TAB_NAME[nav.page]
  return (
    <div className="shell">
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to content
      </a>
      <header className="top">
        <h1>{title}</h1>
        <SaveBadge />
        {timer?.endsAt && (
          <button className="mini" onClick={() => setNav({ dialog: 'drive' })} aria-label="Open the running timer">
            <Clock timer={timer} />
          </button>
        )}
        <button className="icon search" aria-label="Search and commands" onClick={() => setNav({ dialog: 'palette' })}>
          <Icon name="search" />
          <span className="wide-only">
            Search <kbd>Ctrl K</kbd>
          </span>
        </button>
        <button className="icon" aria-label="Theme and settings" onClick={() => setNav({ dialog: 'settings' })}>
          <Icon name="settings" />
        </button>
      </header>
      <div className="side">
        <p className="brand">
          <img src="/icon.svg" alt="" width="34" height="34" />
          Pariksha Path
        </p>
        <Tabs page={nav.page} />
        {nav.page !== 'practice' && (
          <nav className="side-subjects" aria-label="Subjects">
            <h2>Subjects</h2>
            {subjects.map((s) => {
              const v = subjectProgress(s, state),
                on = nav.page === 'syllabus' && s.id === (subjects.find((x) => x.id === nav.subject) ?? subjects[0]).id
              return (
                <button
                  key={s.id}
                  aria-current={on ? 'true' : undefined}
                  onClick={() => go('syllabus', undefined, { subject: s.id })}
                >
                  <span>{s.name}</span>
                  <small>{Math.round(v * 100)}%</small>
                  <Bar value={v} label={s.name} />
                </button>
              )
            })}
          </nav>
        )}
      </div>
      <main id="main" tabIndex={-1}>
        <StorageNotice />
        <UpdateReady />
        {missing.length > 0 && (
          <p className="notice">
            Some chapter lists have not loaded yet. Connect to the internet once and they will be kept for offline use.
          </p>
        )}
        <div className="page" key={nav.page}>
          <Crash>
            {nav.page === 'today' && <Today />}
            {nav.page === 'syllabus' && <Syllabus />}
            <Suspense fallback={wait}>
              {nav.page === 'practice' && <Practice />}
              {nav.page === 'progress' && <Progress />}
              {nav.page === 'about' && <About />}
            </Suspense>
          </Crash>
        </div>
      </main>
      <footer>
        Unofficial. Not affiliated with CBSE or NCERT.{' '}
        <button className="link" onClick={() => go('about')}>
          About and privacy
        </button>
      </footer>
      <div className="over" key={nav.dialog}>
        <Crash onClose={() => setNav({ dialog: null })}>
          <Suspense fallback={null}>
            {nav.dialog === 'palette' && <Palette />}
            {nav.dialog === 'settings' && <Settings />}
            {nav.dialog === 'drive' && <Drive />}
            {nav.dialog === 'ai' && <AI />}
            {nav.dialog === 'eve' && <Eve />}
            {nav.dialog === 'share' && <Share />}
            {nav.dialog === 'chapter' && <Chapter key={nav.chapter} />}
            {nav.dialog === 'study' && <Study />}
            {nav.dialog === 'sit' && <Sit />}
            {nav.dialog === 'time' && <TimeLog />}
          </Suspense>
        </Crash>
      </div>
      <Toaster />
    </div>
  )
}
