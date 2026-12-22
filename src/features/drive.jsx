import { useEffect, useRef } from 'react'
import { endPhase, newTimer, pauseTimer, startTimer } from '../app/actions'
import { useData } from '../app/data'
import { setNav, still, useBack } from '../app/nav'
import { useAppState } from '../storage/store'
import { Icon } from '../ui/kit'
import { petals } from '../ui/petals'
import { Road } from '../ui/road'
import { Clock, useShare, wakeSound } from './timer'

const VIEW = { horizon: 0.5, car: 0.8, calm: true }
// On a wide screen the clock is taller, so the sun sits lower and smaller to stay clear of it.
const WIDE_VIEW = { horizon: 0.59, car: 0.86, sun: 0.6, calm: true }

/** The focus timer over a moving road. The road moves only while the clock runs, and the stone ahead is the finish. */
export default function Drive() {
  const state = useAppState(),
    { subject, chapterName } = useData(),
    ref = useRef(null),
    clock = useRef(null)
  const t = state.timer ?? newTimer(25, 5),
    share = useShare(t),
    focus = t.phase === 'focus',
    minutes = focus ? t.focus : t.rest,
    fresh = !t.endsAt && t.left === minutes * 60_000
  const close = async () => {
    const d = ref.current
    if (d && !still())
      await d
        .animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.04)' }], { duration: 200, fill: 'forwards' })
        .finished.catch(() => undefined)
    setNav({ dialog: null })
  }
  useBack(true, () => void close())
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  // A finished session turns into a break: worth a few petals.
  const was = useRef(t.phase)
  useEffect(() => {
    if (was.current === 'focus' && !focus && !t.endsAt) petals(clock.current, 70)
    was.current = t.phase
  }, [focus, t.endsAt, t.phase])
  const task = state.tasks.find((x) => x.id === t.taskId),
    on = task?.title ?? chapterName(t.chapterId) ?? subject(t.subjectId)?.name
  return (
    <dialog
      ref={ref}
      className="drive"
      aria-label="Focus drive"
      onCancel={(e) => {
        e.preventDefault()
        void close()
      }}
    >
      <Road
        view={{ ...(innerWidth > innerHeight ? WIDE_VIEW : VIEW), words: [String(minutes), 'min'] }}
        goal={share}
        rich={!state.prefs.lowPower}
        moving={!!t.endsAt}
      />
      <button className="icon leave" onClick={() => void close()} aria-label="Leave the full-screen drive">
        <Icon name="close" size={26} />
      </button>
      <div className="drive-top" ref={clock}>
        <h2>{focus ? 'Focus' : 'Break'}</h2>
        <Clock timer={t} />
        <p>{on ?? (focus ? 'One stretch of road at a time' : 'Stretch, sip some water')}</p>
      </div>
      <div className="drive-foot">
        {t.endsAt ? (
          <button className="main" onClick={pauseTimer}>
            <Icon name="pause" />
            Pause
          </button>
        ) : (
          <button
            className="main"
            data-autofocus
            onClick={() => {
              wakeSound()
              startTimer(t)
            }}
          >
            <Icon name="play" />
            {fresh ? 'Start' : 'Resume'}
          </button>
        )}
        <button onClick={() => state.timer && endPhase(t.id)} disabled={!state.timer}>
          <Icon name="skip" size={19} />
          {focus ? 'End session' : 'Skip break'}
        </button>
      </div>
    </dialog>
  )
}
