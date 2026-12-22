import { still } from '../app/nav'

const COLOURS = ['#ff9d0a', '#ffc20e', '#f57c00', '#ffd75e', '#1f8a55']
/** A handful of marigold petals, thrown up from an element. For things worth celebrating only. */
export function petals(from, count = 42) {
  if (!from || still()) return
  const r = from.getBoundingClientRect(),
    c = document.createElement('canvas'),
    x = c.getContext('2d'),
    k = Math.min(devicePixelRatio, 2)
  c.className = 'petals'
  c.width = innerWidth * k
  c.height = innerHeight * k
  // Inside an open sheet, so the petals are not hidden behind it.
  ;(from.closest('dialog') ?? document.body).append(c)
  const list = Array.from({ length: count }, (_, i) => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.1,
      v = 220 + Math.random() * 420
    return {
      x: r.x + r.width * (0.25 + Math.random() * 0.5),
      y: r.y + r.height / 2,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      size: 5 + Math.random() * 6,
      turn: Math.random() * 6,
      spin: (Math.random() - 0.5) * 9,
      sway: Math.random() * 6,
      fill: COLOURS[i % COLOURS.length],
    }
  })
  let last = performance.now(),
    age = 0
  const frame = (now) => {
    const d = Math.min(0.04, (now - last) / 1000)
    last = now
    age += d
    x.setTransform(k, 0, 0, k, 0, 0)
    x.clearRect(0, 0, innerWidth, innerHeight)
    x.globalAlpha = Math.min(1, Math.max(0, (2 - age) * 2))
    for (const p of list) {
      p.vx *= 1 - 1.6 * d
      p.vy += (620 - p.vy * 2.4) * d
      p.x += (p.vx + Math.sin(age * 4 + p.sway) * 34) * d
      p.y += p.vy * d
      p.turn += p.spin * d
      x.save()
      x.translate(p.x, p.y)
      x.rotate(p.turn)
      x.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.turn * 1.3)))
      x.fillStyle = p.fill
      x.beginPath()
      x.moveTo(-p.size, 0)
      x.quadraticCurveTo(0, -p.size * 0.9, p.size, 0)
      x.quadraticCurveTo(0, p.size * 0.9, -p.size, 0)
      x.fill()
      x.restore()
    }
    if (age < 2) requestAnimationFrame(frame)
    else c.remove()
  }
  requestAnimationFrame(frame)
}
