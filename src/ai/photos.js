import { shelf } from '../storage/tests'
import { PHOTO } from './estimate'

/** Kept a little larger than it is sent, so a crop still has enough detail for handwriting. */
const KEEP = 2600
const LONG = PHOTO.h
export const NO_EDIT = { rot: 0, cut: { top: 0, right: 0, bottom: 0, left: 0 } }

const jpeg = (canvas, quality) =>
  new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('No picture'))), 'image/jpeg', quality))
function board(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  const x = c.getContext('2d')
  // See-through pictures would turn black as a JPEG.
  x.fillStyle = '#fff'
  x.fillRect(0, 0, c.width, c.height)
  x.imageSmoothingQuality = 'high'
  return [c, x]
}

/**
 * Draws a chosen photo again, the right way up and smaller. Drawing it again leaves out everything else in the file:
 * the place, the time and the phone it was taken with. The first file is not kept.
 */
export async function takeIn(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }),
    k = Math.min(1, KEEP / Math.max(img.width, img.height)),
    [c, x] = board(img.width * k, img.height * k)
  x.drawImage(img, 0, 0, c.width, c.height)
  img.close()
  return { blob: await jpeg(c, 0.88), w: c.width, h: c.height }
}

/** A quarter turn clockwise. What was cut off stays cut off, so the left side becomes the top. */
export const turn = ({ rot, cut }) => ({
  rot: (rot + 90) % 360,
  cut: { top: cut.left, right: cut.top, bottom: cut.right, left: cut.bottom },
})

/** Where the turned and cut picture sits, in the turned picture's own pixels. */
export function frame({ w, h, rot, cut }) {
  const [tw, th] = rot % 180 ? [h, w] : [w, h]
  return {
    tw,
    th,
    x: tw * cut.left,
    y: th * cut.top,
    w: tw * (1 - cut.left - cut.right),
    h: th * (1 - cut.top - cut.bottom),
  }
}
/** Draws a page with its turn and its cut, no longer than `long` on any side. */
export async function drawPage(blob, page, long, quality) {
  const img = await createImageBitmap(blob),
    f = frame(page),
    k = Math.min(1, long / Math.max(f.w, f.h)),
    [c, x] = board(f.w * k, f.h * k)
  x.scale(k, k)
  x.translate(f.tw / 2 - f.x, f.th / 2 - f.y)
  x.rotate((page.rot * Math.PI) / 180)
  x.drawImage(img, -page.w / 2, -page.h / 2, page.w, page.h)
  img.close()
  return jpeg(c, quality)
}
const base64 = (blob) =>
  new Promise((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1))
    r.onerror = no
    r.readAsDataURL(blob)
  })
/** A photo that is sent once and never stored. */
export const sendOnce = async ({ blob, w, h }) => base64(await drawPage(blob, { w, h, ...NO_EDIT }, LONG, 0.82))
/** The page as it is sent: turned, cut and about 2,000 pixels long. Null if the photo is gone. */
export async function photoToSend(id, page) {
  const blob = page && (await shelf.photo(id, page.file))
  if (!blob) return null
  try {
    // A PDF cannot be drawn again here, so it goes as it is. The student is told.
    if (page.pdf) return await base64(blob)
    return await base64(await drawPage(blob, page, LONG, 0.82))
  } catch {
    return null
  }
}
