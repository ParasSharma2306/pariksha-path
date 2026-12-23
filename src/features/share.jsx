import { useEffect, useMemo, useState } from 'react'
import { useData } from '../app/data'
import { saveFile } from '../app/file'
import { setNav } from '../app/nav'
import { shareData } from '../engine/share'
import { useAppState } from '../storage/store'
import { Dialog, Switch } from '../ui/kit'
import { drawShare } from '../ui/share-card'
import { toast } from '../ui/toast'

const NAME = 'my-syllabus.png'
/** A picture of the student's progress. They see exactly what is in it before it goes anywhere. */
export default function Share() {
  const state = useAppState(),
    { subjects, day } = useData()
  const [each, setEach] = useState(true),
    [pic, setPic] = useState(null),
    [bad, setBad] = useState(false)
  const data = useMemo(() => shareData(subjects, state, day), [subjects, state, day])
  useEffect(() => {
    let on = true,
      url
    drawShare(data, { subjects: each })
      .then((blob) => {
        if (!on) return
        url = URL.createObjectURL(blob)
        setPic({ url, file: new File([blob], NAME, { type: 'image/png' }) })
      })
      .catch(() => on && setBad(true))
    return () => {
      on = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [data, each])
  const can = pic && navigator.canShare?.({ files: [pic.file] })
  const alt = `${Math.round(data.covered * 100)}% of the syllabus covered, ${data.solid} of ${data.chapters} chapters strong, ${data.streak} days in a row, ${data.hours} hours of focus.${
    each
      ? ` ${data.subjects
          .slice(0, 6)
          .map((s) => `${s.name} ${Math.round(s.value * 100)}%`)
          .join(', ')}.`
      : ''
  }`
  return (
    <Dialog title="Share my progress" onClose={() => setNav({ dialog: null })}>
      <div className="stack share">
        <p>The picture shows only what you see here. It has no name, class, marks or dates.</p>
        {bad ? (
          <p role="alert">This browser could not make the picture.</p>
        ) : pic ? (
          <img src={pic.url} width="1080" height="1350" alt={alt} />
        ) : (
          <p role="status">Making the picture</p>
        )}
        <Switch label="Show each subject" on={each} set={setEach} />
        <div className="row">
          {can && (
            <button className="main" onClick={() => navigator.share({ files: [pic.file] }).catch(() => undefined)}>
              Share
            </button>
          )}
          <button
            className={can ? '' : 'main'}
            disabled={!pic}
            onClick={() => {
              saveFile(NAME, pic.file)
              toast('Picture saved.')
            }}
          >
            Save picture
          </button>
        </div>
      </div>
    </Dialog>
  )
}
