import { useEffect, useLayoutEffect, useState } from 'react'

let ctx
/** Width in px of one line of text. */
export function textWidth(text, font) {
  ctx ??= document.createElement('canvas').getContext('2d')
  ctx.font = font
  return ctx.measureText(text).width
}
/** Breaks text the way a browser would. Returns null if a single word is wider than the space. */
export function wrap(text, font, max) {
  const lines = []
  let line = ''
  for (const word of text.split(' ')) {
    if (textWidth(word, font) > max) return null
    const longer = line ? `${line} ${word}` : word
    if (textWidth(longer, font) <= max) line = longer
    else {
      lines.push(line)
      line = word
    }
  }
  return [...lines, line]
}
export function clip(text, font, max) {
  if (textWidth(text, font) <= max) return text
  let n = text.length - 1
  while (n > 1 && textWidth(`${text.slice(0, n).trimEnd()}…`, font) > max) n--
  return `${text.slice(0, n).trimEnd()}…`
}
/** Size of an element's content box, kept up to date. */
export function useSize(ref) {
  const [size, set] = useState([0, 0])
  useLayoutEffect(() => {
    const el = ref.current,
      look = () =>
        set((old) =>
          old[0] === el.clientWidth && old[1] === el.clientHeight ? old : [el.clientWidth, el.clientHeight],
        )
    look()
    const r = new ResizeObserver(look)
    r.observe(el)
    return () => r.disconnect()
  }, [])
  return size
}
export const useWidth = (ref) => useSize(ref)[0]
/** Draws again once the heading font has arrived, because it changes how wide text is. */
export function useFonts() {
  const [, set] = useState(false)
  useEffect(() => {
    void document.fonts?.ready.then(() => set(true))
  }, [])
}
