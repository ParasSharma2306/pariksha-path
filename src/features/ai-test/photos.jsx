import { useEffect, useState } from 'react'
import { hold as busy } from '../../app/busy'
import { toRead } from '../../ai/estimate'
import { afterReading, start, stop, useJob } from '../../ai/jobs'
import { useAI } from '../../ai/keys'
import { PROBLEMS } from '../../ai/call'
import { drawPage, NO_EDIT, takeIn, turn } from '../../ai/photos'
import { roleOf, sheets } from '../../ai/own-paper'
import { lookAtPDF, MOST_BYTES } from '../../ai/pdf'
import { MOST_PAGES, toCheck } from '../../ai/read-pages'
import { shelf } from '../../storage/tests'
import { Dialog, Icon, Trip } from '../../ui/kit'
import { toast } from '../../ui/toast'
import { Pick } from '../pick'
import { Cost, plural, setUpKey, Stopped, Used, using, Waiting } from './kit'

const WHY = {
  ...PROBLEMS,
  blurry: 'Too blurry, dark or cut off to read. Take it again in good light.',
  gone: 'This photo is no longer on this device. Take it again.',
}
const name = (end) => `${crypto.randomUUID().slice(0, 8)}.${end}`
const setPage = (id, page, x) =>
  shelf.change(id, (d) => ({
    ...d,
    pages: d.pages.map((p) => (p.id === page ? { ...p, ...(typeof x === 'function' ? x(p) : x) } : p)),
  }))
/** A changed picture has to be read again. A reply about the old one is ignored, because `edit` is different. */
const again = (p) => ({ edit: p.edit + 1, state: 'new', parts: undefined, why: undefined, rules: undefined })

/** The photo of a page as it will be sent, drawn at the size it is shown. */
function usePicture(id, page, long) {
  const [url, setUrl] = useState(null),
    { file, w, h, rot, cut } = page,
    { top, right, bottom, left } = cut
  useEffect(() => {
    let live = true,
      made
    void (async () => {
      const blob = await shelf.photo(id, file),
        small =
          blob && (await drawPage(blob, { w, h, rot, cut: { top, right, bottom, left } }, long, 0.8).catch(() => null))
      if (!live) return
      made = small && URL.createObjectURL(small)
      setUrl(made || '')
    })()
    return () => {
      live = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [id, file, w, h, rot, top, right, bottom, left, long])
  return url
}

/**
 * Takes photos, and PDFs where they are allowed, into a test. `more` goes on each page: its `role` in a paper from
 * outside, or `q`, the question it answers. Resolves to a sentence about what was left out, or null.
 */
let adding = 0
export async function addPages(...all) {
  busy('photos', ++adding > 0)
  try {
    return await addEach(...all)
  } finally {
    busy('photos', --adding > 0)
  }
}
async function addEach(id, files, { more = {}, most = MOST_PAGES, pdf, onStep = () => {} } = {}) {
  const mine = () => (shelf.get(id)?.pages ?? []).filter((x) => roleOf(x) === roleOf(more))
  let bad = 0,
    over = 0,
    locked = false,
    big = false
  for (const [i, f] of files.entries()) {
    onStep(`Adding ${files.length > 1 ? `file ${i + 1} of ${files.length}` : 'it'}`)
    const room = most - sheets(mine())
    if (room < 1) {
      over++
      continue
    }
    try {
      const put = async (blob, x, end) => {
        const file = name(end)
        await shelf.putPhoto(id, file, blob)
        shelf.change(id, (d) => ({
          ...d,
          pages: [...d.pages, { id: file.slice(0, 8), file, ...x, ...NO_EDIT, ...more, edit: 0, state: 'new' }],
        }))
      }
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        if (!pdf) throw new Error('No PDFs here')
        if (f.size > MOST_BYTES) {
          big = true
          continue
        }
        const { count, problem } = await lookAtPDF(new Uint8Array(await f.arrayBuffer()))
        if (problem === 'locked') {
          locked = true
          continue
        }
        if (problem) throw new Error(problem)
        if (count > room) over++
        else await put(f, { pdf: true, count, title: f.name.slice(0, 60) }, 'pdf')
      } else {
        const { blob, w, h } = await takeIn(f)
        await put(blob, { w, h }, 'jpg')
      }
    } catch {
      bad++
    }
  }
  onStep(null)
  if (locked) return 'This PDF is locked, so it cannot be read. Take photos of its pages instead.'
  if (big) return `A PDF can be at most ${MOST_BYTES / 1024 / 1024} MB. Take photos of its pages instead.`
  if (bad) return `${plural(bad, 'file')} could not be opened as a photo. Use JPEG or PNG.`
  if (over) return `${most} pages is the most. ${plural(over, pdf ? 'file' : 'photo')} left out.`
  return null
}
/** The camera and the photo picker, for one place that takes pages. `ready` gives the id of the test, making it if needed. */
export function Add({
  ready,
  more,
  most,
  room = 1,
  pdf,
  camera = 'Take a photo',
  choose = 'Choose photos',
  hidden,
  main,
}) {
  const [step, setStep] = useState(null)
  const add = async (files) => {
    setStep('Adding it')
    const id = await ready()
    const problem = id && (await addPages(id, files, { more, most, pdf, onStep: setStep }))
    setStep(null)
    if (problem) toast(problem)
  }
  const off = !!step || room < 1
  return (
    <>
      <div className="row">
        <Pick label={camera} hidden={hidden} main={main} camera disabled={off} onPick={add} />
        <Pick label={choose} hidden={hidden} many pdf={pdf} disabled={off} onPick={add} />
      </div>
      <p role="status" className={step ? '' : 'sr'}>
        {step}
      </p>
    </>
  )
}

/** The pages of one kind, in order, with everything that can be done to them. */
export function PageList({ doc, pages, label = 'Pages' }) {
  const [cutting, setCutting] = useState(null)
  const retake = async (page, [f]) => {
    try {
      const { blob, w, h } = await takeIn(f),
        file = name('jpg')
      await shelf.putPhoto(doc.id, file, blob)
      setPage(doc.id, page.id, (x) => ({ ...again(x), file, w, h, ...NO_EDIT }))
      void shelf.dropPhoto(doc.id, page.file)
    } catch {
      toast('This file could not be opened as a photo. Use JPEG or PNG.')
    }
  }
  const swap = (a, b) =>
    shelf.change(doc.id, (d) => {
      const put = { [a.id]: b, [b.id]: a }
      return { ...d, pages: d.pages.map((x) => d.pages.find((y) => y.id === put[x.id]?.id) ?? x) }
    })
  const remove = (page) => {
    shelf.change(doc.id, (d) => ({ ...d, pages: d.pages.filter((x) => x.id !== page.id) }))
    void shelf.dropPhoto(doc.id, page.file)
  }
  if (!pages.length) return null
  const cut = pages.findIndex((x) => x.id === cutting)
  return (
    <>
      <ol className="pages" aria-label={label}>
        {pages.map((page, i) => (
          <li key={page.id}>
            <Thumb id={doc.id} page={page} n={i + 1} />
            <div className="page-tools">
              {pages.length > 1 && (
                <>
                  <button
                    type="button"
                    className="icon"
                    disabled={i === 0}
                    aria-label={`Move page ${i + 1} earlier`}
                    onClick={() => swap(page, pages[i - 1])}
                  >
                    <Icon name="left" size={18} />
                  </button>
                  <button
                    type="button"
                    className="icon"
                    disabled={i === pages.length - 1}
                    aria-label={`Move page ${i + 1} later`}
                    onClick={() => swap(page, pages[i + 1])}
                  >
                    <Icon name="right" size={18} />
                  </button>
                </>
              )}
              {!page.pdf && (
                <>
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => setPage(doc.id, page.id, (x) => ({ ...again(x), ...turn(x) }))}
                  >
                    Turn<span className="sr"> page {i + 1}</span>
                  </button>
                  <button type="button" className="ghost" onClick={() => setCutting(page.id)}>
                    Crop<span className="sr"> page {i + 1}</span>
                  </button>
                  <Pick label="Retake" hidden={`page ${i + 1}`} camera onPick={(f) => retake(page, f)} />
                </>
              )}
              <button type="button" className="ghost" onClick={() => remove(page)}>
                Delete<span className="sr"> page {i + 1}</span>
              </button>
            </div>
            {page.q && (
              <label className="page-for">
                <span className="sr">What is on page {i + 1}</span>
                <select
                  value={page.q}
                  onChange={(e) =>
                    setPage(doc.id, page.id, (x) => ({ ...again(x), q: Number(e.target.value) || undefined }))
                  }
                >
                  <option value="0">Several questions</option>
                  {doc.questions.map((q) => (
                    <option key={q.n} value={q.n}>
                      Question {q.n}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </li>
        ))}
      </ol>
      {cut >= 0 && <Crop id={doc.id} page={pages[cut]} n={cut + 1} onClose={() => setCutting(null)} />}
    </>
  )
}
/** Starts reading what is not read yet. */
export const readAll = (doc, p) => {
  shelf.change(doc.id, (d) => ({
    ...d,
    stage: 'photos',
    pages: d.pages.map((x) => (x.state === 'done' ? x : { ...x, state: 'new', why: undefined })),
  }))
  void start(doc.id, 'read', p.id)
}
export const Crops = ({ p }) => (
  <p className="notice">
    <b>Crop out your name, roll number and school.</b> The photos you add are sent to {p.name}.
    {p.warning && ` ${p.warning}`}
  </p>
)

export function Photos({ doc, p }) {
  const pages = doc.pages,
    toDo = pages.filter((x) => x.state !== 'done')
  return (
    <div className="stack">
      <h3>Wrote on paper? Add photos</h3>
      <Crops p={p} />
      <small>
        Up to {MOST_PAGES} pages. Write the question number next to each answer. Lay the page flat, in good light.
        Photos are deleted after marking and are never in a backup.
      </small>
      <Add ready={() => doc.id} room={MOST_PAGES - pages.length} />
      <PageList doc={doc} pages={pages} />
      {pages.length > 0 && (
        <>
          {toDo.length > 0 && (
            <Cost p={p} est={toRead(p, toDo)}>
              <small>
                This is to read your photos. You check the text next, and see the cost of marking before it starts.
              </small>
            </Cost>
          )}
          <div className="row">
            <button className="main" onClick={() => (toDo.length ? readAll(doc, p) : shelf.change(doc.id, toCheck))}>
              {toDo.length ? `Read ${plural(toDo.length, 'page')}` : 'Check what was read'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
const STATE = { new: '', done: 'Read', bad: 'Not read' }
function Thumb({ id, page, n }) {
  return page.pdf ? (
    <>
      <p className="row between">
        <b>PDF</b>
        <small>{STATE[page.state]}</small>
      </p>
      <div className="thumb">
        <span className="file">
          <b>{plural(page.count, 'page')}</b>
          <small>{page.title}</small>
        </span>
      </div>
      {page.why && <small>{WHY[page.why]}</small>}
    </>
  ) : (
    <Shot id={id} page={page} n={n} />
  )
}
function Shot({ id, page, n }) {
  const url = usePicture(id, page, 480)
  return (
    <>
      <p className="row between">
        <b>Page {n}</b>
        <small>{STATE[page.state]}</small>
      </p>
      <div className="thumb">
        {url ? <img src={url} alt={`Page ${n}`} /> : <small>{url === '' ? WHY.gone : 'Loading'}</small>}
      </div>
      {page.why && page.why !== 'gone' && <small>{WHY[page.why]}</small>}
    </>
  )
}
export const PageDialog = (props) => (props.page.pdf ? <PDFDialog {...props} /> : <PhotoDialog {...props} />)
function PDFDialog({ doc, page, onClose }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let live = true,
      made
    void shelf.photo(doc.id, page.file).then((blob) => {
      if (!live) return
      made = blob && URL.createObjectURL(blob)
      setUrl(made || '')
    })
    return () => {
      live = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [doc.id, page.file])
  return (
    <Dialog title="Your PDF" onClose={onClose}>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          Open {page.title} in a new tab
        </a>
      ) : (
        <p>{url === '' ? WHY.gone : 'Loading'}</p>
      )}
    </Dialog>
  )
}
function PhotoDialog({ doc, page, n, onClose }) {
  const url = usePicture(doc.id, page, 1600)
  return (
    <Dialog title={`Page ${n}`} wide onClose={onClose}>
      {url ? <img className="page-big" src={url} alt={`Your page ${n}`} /> : <p>{url === '' ? WHY.gone : 'Loading'}</p>}
    </Dialog>
  )
}

const SIDES = [
  ['top', 'Top'],
  ['bottom', 'Bottom'],
  ['left', 'Left'],
  ['right', 'Right'],
]
const OTHER = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }
function Crop({ id, page, n, onClose }) {
  const [cut, setCut] = useState(page.cut),
    url = usePicture(id, { ...page, cut: NO_EDIT.cut }, 900),
    pc = (k) => `${Math.round(cut[k] * 100)}%`
  return (
    <Dialog title={`Crop page ${n}`} onClose={onClose}>
      <p>Cut off your name, roll number and anything that is not an answer.</p>
      <div className="crop">
        {url && <img src={url} alt="" />}
        {url && <i style={{ inset: `${pc('top')} ${pc('right')} ${pc('bottom')} ${pc('left')}` }} />}
      </div>
      <div className="crop-sides">
        {SIDES.map(([k, label]) => (
          <label key={k}>
            <span>{label}</span>
            <input
              type="range"
              min="0"
              max="90"
              value={Math.round(cut[k] * 100)}
              aria-valuetext={`${pc(k)} cut off`}
              // At least a tenth of the page is always left.
              onChange={(e) =>
                setCut((c) => ({ ...c, [k]: Math.min(Number(e.target.value) / 100, 0.9 - c[OTHER[k]]) }))
              }
            />
          </label>
        ))}
      </div>
      <div className="row">
        <button
          className="main"
          onClick={() => {
            setPage(id, page.id, (x) => ({ ...again(x), cut }))
            onClose()
          }}
        >
          Save
        </button>
        <button onClick={() => setCut(NO_EDIT.cut)}>Show the whole page</button>
      </div>
    </Dialog>
  )
}

const PART = { question: 'Question paper', answer: 'Your answers', scheme: 'Marking scheme' }
/** While the photos are read, and when some of them failed. */
export function Reading({ doc }) {
  const job = useJob(doc.id),
    p = using(useAI()),
    done = doc.pages.filter((x) => x.state === 'done').length,
    left = doc.pages.filter((x) => x.state === 'new').length,
    bad = doc.pages
      .map((x, i, all) => ({ ...x, n: all.slice(0, i + 1).filter((y) => roleOf(y) === roleOf(x)).length }))
      .filter((x) => x.state === 'bad'),
    go = () => void start(doc.id, 'read', p.id),
    running = job && !job.problem
  const change = (
    <button onClick={() => shelf.change(doc.id, (d) => ({ ...d, stage: d.own ? 'gather' : 'hand-in' }))}>
      Change my photos
    </button>
  )
  const skip = done > 0 && (
    <button onClick={() => shelf.change(doc.id, afterReading)}>
      Go on without {bad.length + left === 1 ? 'it' : 'them'}
    </button>
  )
  return (
    <section className="card stack">
      <p role="status">
        <b>
          {done} of {plural(doc.pages.length, 'page')} read
        </b>
      </p>
      <Trip value={done / Math.max(1, doc.pages.length)} label="Pages read" />
      {job?.wait && <Waiting wait={job.wait} />}
      <Used doc={doc} />
      {bad.length > 0 && (
        <div className="notice bad" role="alert">
          <p>
            <b>{plural(bad.length, 'page')} could not be read.</b>
          </p>
          <ul className="plain">
            {bad.map((x) => (
              <li key={x.id}>
                {doc.own ? `${PART[roleOf(x)]}, ` : ''}
                {x.pdf ? 'PDF' : `Page ${x.n}`}. {WHY[x.why] ?? WHY.other}
              </li>
            ))}
          </ul>
        </div>
      )}
      {running ? (
        <div className="row">
          <button onClick={() => stop(doc.id)}>Stop</button>
        </div>
      ) : left > 0 ? (
        <Stopped problem={job?.problem ?? 'stopped'} onAgain={p ? go : null}>
          {!p && (
            <button className="main" onClick={setUpKey}>
              Set up a key
            </button>
          )}
          {change}
          {skip}
        </Stopped>
      ) : (
        <>
          {p && <Cost p={p} est={toRead(p, bad)} />}
          <div className="row">
            {p && (
              <button
                className="main"
                onClick={() => {
                  shelf.change(doc.id, (d) => ({
                    ...d,
                    pages: d.pages.map((x) => (x.state === 'bad' ? { ...x, state: 'new', why: undefined } : x)),
                  }))
                  go()
                }}
              >
                Try {bad.length === 1 ? 'this page' : `these ${bad.length} pages`} again
              </button>
            )}
            {change}
            {skip}
          </div>
        </>
      )}
    </section>
  )
}
