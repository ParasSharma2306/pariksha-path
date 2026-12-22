import { useEffect, useState } from 'react'
import { toRead } from '../../ai/estimate'
import { start, stop, useJob } from '../../ai/jobs'
import { useAI } from '../../ai/keys'
import { PROBLEMS } from '../../ai/call'
import { drawPage, NO_EDIT, takeIn, turn } from '../../ai/photos'
import { MOST_PAGES, toCheck } from '../../ai/read-pages'
import { shelf } from '../../storage/tests'
import { Dialog, Icon, Trip } from '../../ui/kit'
import { toast } from '../../ui/toast'
import { Cost, plural, setUpKey, Stopped, Used, using, Waiting } from './kit'

const WHY = {
  ...PROBLEMS,
  blurry: 'Too blurry, dark or cut off to read. Take it again in good light.',
  gone: 'This photo is no longer on this device. Take it again.',
}
const name = () => `${crypto.randomUUID().slice(0, 8)}.jpg`
const setPage = (id, page, x) =>
  shelf.change(id, (d) => ({
    ...d,
    pages: d.pages.map((p) => (p.id === page ? { ...p, ...(typeof x === 'function' ? x(p) : x) } : p)),
  }))
/** A changed picture has to be read again. A reply about the old one is ignored, because `edit` is different. */
const again = (p) => ({ edit: p.edit + 1, state: 'new', parts: undefined, why: undefined })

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

/** A button that opens the camera or the photo picker. The input itself stays reachable by keyboard. */
function Pick({ label, hidden, main, camera, many, disabled, onPick }) {
  return (
    <label className={`pick${main ? ' main' : ''}`} data-off={disabled || undefined}>
      <span>
        {label}
        {hidden && <span className="sr"> {hidden}</span>}
      </span>
      <input
        type="file"
        accept="image/*"
        {...(camera && { capture: 'environment' })}
        multiple={many}
        disabled={disabled}
        onChange={(e) => {
          const files = [...e.target.files]
          // So the same photo can be chosen again.
          e.target.value = ''
          if (files.length) onPick(files)
        }}
      />
    </label>
  )
}

export function Photos({ doc, p }) {
  const [adding, setAdding] = useState(null),
    [cutting, setCutting] = useState(null),
    pages = doc.pages,
    left = MOST_PAGES - pages.length,
    toDo = pages.filter((x) => x.state !== 'done')
  const add = async (files) => {
    const take = files.slice(0, left)
    let bad = 0
    for (const [i, f] of take.entries()) {
      setAdding(`Adding photo ${i + 1} of ${take.length}`)
      try {
        const { blob, w, h } = await takeIn(f),
          file = name()
        await shelf.putPhoto(doc.id, file, blob)
        shelf.change(doc.id, (d) => ({
          ...d,
          pages: [...d.pages, { id: file.slice(0, 8), file, w, h, ...NO_EDIT, edit: 0, state: 'new' }],
        }))
      } catch {
        bad++
      }
    }
    setAdding(null)
    if (bad) toast(`${plural(bad, 'file')} could not be opened as a photo. Use JPEG or PNG.`)
    else if (files.length > take.length)
      toast(`${MOST_PAGES} pages is the most. ${plural(files.length - take.length, 'photo')} left out.`)
  }
  const retake = async (page, [f]) => {
    try {
      const { blob, w, h } = await takeIn(f),
        file = name()
      await shelf.putPhoto(doc.id, file, blob)
      setPage(doc.id, page.id, (x) => ({ ...again(x), file, w, h, ...NO_EDIT }))
      void shelf.dropPhoto(doc.id, page.file)
    } catch {
      toast('This file could not be opened as a photo. Use JPEG or PNG.')
    }
  }
  const move = (i, by) =>
    shelf.change(doc.id, (d) => {
      const list = [...d.pages]
      ;[list[i], list[i + by]] = [list[i + by], list[i]]
      return { ...d, pages: list }
    })
  const remove = (page) => {
    shelf.change(doc.id, (d) => ({ ...d, pages: d.pages.filter((x) => x.id !== page.id) }))
    void shelf.dropPhoto(doc.id, page.file)
  }
  const read = () => {
    if (!toDo.length) return shelf.change(doc.id, toCheck)
    shelf.change(doc.id, (d) => ({
      ...d,
      stage: 'photos',
      pages: d.pages.map((x) => (x.state === 'done' ? x : { ...x, state: 'new', why: undefined })),
    }))
    void start(doc.id, 'read', p.id)
  }
  return (
    <div className="stack">
      <h3>Wrote on paper? Add photos</h3>
      <p className="notice">
        <b>Crop out your name, roll number and school.</b> The photos you add are sent to {p.name}.
        {p.warning && ` ${p.warning}`}
      </p>
      <small>
        Up to {MOST_PAGES} pages. Write the question number next to each answer. Lay the page flat, in good light.
        Photos are deleted after marking and are never in a backup.
      </small>
      <div className="row">
        <Pick label="Take a photo" camera disabled={!!adding || left < 1} onPick={add} />
        <Pick label="Choose photos" many disabled={!!adding || left < 1} onPick={add} />
      </div>
      <p role="status" className={adding ? '' : 'sr'}>
        {adding ?? plural(pages.length, 'page')}
      </p>
      {pages.length > 0 && (
        <>
          <ol className="pages" aria-label="Pages">
            {pages.map((page, i) => (
              <li key={page.id}>
                <Thumb id={doc.id} page={page} n={i + 1} />
                <div className="page-tools">
                  <button
                    className="icon"
                    disabled={i === 0}
                    aria-label={`Move page ${i + 1} earlier`}
                    onClick={() => move(i, -1)}
                  >
                    <Icon name="left" size={18} />
                  </button>
                  <button
                    className="icon"
                    disabled={i === pages.length - 1}
                    aria-label={`Move page ${i + 1} later`}
                    onClick={() => move(i, 1)}
                  >
                    <Icon name="right" size={18} />
                  </button>
                  <button
                    className="ghost"
                    onClick={() => setPage(doc.id, page.id, (x) => ({ ...again(x), ...turn(x) }))}
                  >
                    Turn<span className="sr"> page {i + 1}</span>
                  </button>
                  <button className="ghost" onClick={() => setCutting(page.id)}>
                    Crop<span className="sr"> page {i + 1}</span>
                  </button>
                  <Pick label="Retake" hidden={`page ${i + 1}`} camera onPick={(f) => retake(page, f)} />
                  <button className="ghost" onClick={() => remove(page)}>
                    Delete<span className="sr"> page {i + 1}</span>
                  </button>
                </div>
              </li>
            ))}
          </ol>
          {toDo.length > 0 && (
            <Cost p={p} est={toRead(p, toDo)}>
              <small>
                This is to read your photos. You check the text next, and see the cost of marking before it starts.
              </small>
            </Cost>
          )}
          <div className="row">
            <button className="main" disabled={!!adding} onClick={read}>
              {toDo.length ? `Read ${plural(toDo.length, 'page')}` : 'Check what was read'}
            </button>
          </div>
        </>
      )}
      {cutting && pages.some((x) => x.id === cutting) && (
        <Crop
          id={doc.id}
          page={pages.find((x) => x.id === cutting)}
          n={pages.findIndex((x) => x.id === cutting) + 1}
          onClose={() => setCutting(null)}
        />
      )}
    </div>
  )
}
const STATE = { new: '', done: 'Read', bad: 'Not read' }
function Thumb({ id, page, n }) {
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
export function PageDialog({ doc, page, n, onClose }) {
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

/** While the photos are read, and when some of them failed. */
export function Reading({ doc }) {
  const job = useJob(doc.id),
    p = using(useAI()),
    done = doc.pages.filter((x) => x.state === 'done').length,
    left = doc.pages.filter((x) => x.state === 'new').length,
    bad = doc.pages.map((x, i) => ({ ...x, n: i + 1 })).filter((x) => x.state === 'bad'),
    go = () => void start(doc.id, 'read', p.id),
    running = job && !job.problem
  const change = (
    <button onClick={() => shelf.change(doc.id, (d) => ({ ...d, stage: 'hand-in' }))}>Change my photos</button>
  )
  const skip = done > 0 && (
    <button onClick={() => shelf.change(doc.id, toCheck)}>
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
                Page {x.n}. {WHY[x.why] ?? WHY.other}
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
