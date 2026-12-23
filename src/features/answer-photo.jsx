import { useEffect, useRef, useState } from 'react'
import { askJSON, PROBLEMS } from '../ai/call'
import { dollars, toRead } from '../ai/estimate'
import { countOne, keyOf } from '../ai/keys'
import { NO_EDIT, sendOnce, takeIn } from '../ai/photos'
import { readJob } from '../ai/test-prompts'
import { Pick } from './pick'

const MOST = 3
/**
 * Photos of one answer, in AI help. They are read into text that the student checks. Nothing is stored:
 * the photos are gone when the dialog closes. `onRead` also gets them back if they show a drawing.
 */
export default function AnswerPhoto({ p, onRead, onSetup }) {
  const [shots, setShots] = useState([]),
    [state, setState] = useState(null),
    busy = useRef(null),
    urls = useRef([])
  useEffect(
    () => () => {
      busy.current?.abort()
      for (const u of urls.current) URL.revokeObjectURL(u)
    },
    [],
  )
  const add = async (files) => {
    setState(null)
    const room = MOST - shots.length,
      out = []
    let bad = false
    for (const f of files.slice(0, room))
      try {
        const x = await takeIn(f),
          url = URL.createObjectURL(x.blob)
        urls.current.push(url)
        out.push({ ...x, url })
      } catch {
        bad = true
      }
    setShots((l) => [...l, ...out].slice(0, MOST))
    if (bad) setState({ says: 'This file could not be opened as a photo. Use JPEG or PNG.' })
    else if (files.length > room) setState({ says: `${MOST} photos is the most.` })
  }
  const read = async () => {
    const c = new AbortController()
    busy.current = c
    setState({ wait: true })
    try {
      const images = await Promise.all(
          shots.map(async (x, i) => ({ label: `Page ${i + 1}:`, data: await sendOnce(x) })),
        ),
        got = await askJSON(
          p,
          keyOf(p.id),
          readJob(
            shots.map((_, i) => i + 1),
            images,
          ),
          { signal: c.signal },
        )
      if (got.problem !== 'offline') countOne()
      if (busy.current !== c || got.problem === 'stopped') return setState(null)
      if (got.problem) return setState({ problem: got.problem })
      const pages = got.data.pages.filter((x) => x.readable),
        parts = pages.flatMap((x) => x.parts),
        text = parts
          .map((x) => x.text.trim())
          .filter(Boolean)
          .join('\n'),
        drawing = parts.some((x) => x.drawing.trim())
      if (!text && !drawing)
        return setState({ says: 'No answer could be read. Take the photo again, closer and in good light.' })
      setState({
        says:
          pages.length < shots.length
            ? 'One of your photos could not be read. Check the text below.'
            : 'Read. Check the text below.',
      })
      onRead(
        text || 'My answer is the drawing in the photo.',
        drawing
          ? images.map((x) => ({
              ...x,
              label:
                'A photo of the student’s answer. It has a drawing that is part of the answer. Judge the drawing from the photo, and say that this part is a rough estimate.',
            }))
          : [],
      )
    } catch {
      setState({ problem: 'other' })
    }
  }
  return (
    <div className="stack answer-photo">
      <small>
        Photograph only this answer, close and in good light. Keep your name and school out of it. The photo is sent to{' '}
        {p.name} and is not stored here.
      </small>
      <div className="row">
        <Pick label="Take a photo" camera disabled={shots.length >= MOST || state?.wait} onPick={add} />
        <Pick label="Choose photos" many disabled={shots.length >= MOST || state?.wait} onPick={add} />
      </div>
      {shots.length > 0 && (
        <>
          <ul className="shots" aria-label="Your photos">
            {shots.map((x, i) => (
              <li key={x.url}>
                <img src={x.url} alt={`Photo ${i + 1} of your answer`} />
                <button
                  type="button"
                  className="ghost"
                  disabled={state?.wait}
                  onClick={() => setShots(shots.filter((y) => y !== x))}
                >
                  Remove<span className="sr"> photo {i + 1}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="row">
            <button type="button" className="main" disabled={state?.wait} onClick={() => void read()}>
              Read my {shots.length === 1 ? 'photo' : 'photos'}
            </button>
            {state?.wait && (
              <button type="button" onClick={() => busy.current?.abort()}>
                Stop
              </button>
            )}
          </div>
          <small>
            1 request,{' '}
            {dollars(
              toRead(
                p,
                shots.map((x) => ({ ...x, ...NO_EDIT })),
              ).dollars,
            )}
            . Marking is another one.
          </small>
        </>
      )}
      <p role="status">{state?.wait ? `${p.name} is reading it` : state?.says}</p>
      {state?.problem && (
        <div className="notice bad" role="alert">
          <p>
            <b>Not read.</b> {PROBLEMS[state.problem] ?? PROBLEMS.other}
          </p>
          <button type="button" onClick={onSetup}>
            Key and provider
          </button>
        </div>
      )}
    </div>
  )
}
