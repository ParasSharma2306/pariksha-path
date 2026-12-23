/** Draws the progress picture, 1080 by 1350. It is made here and is not sent anywhere. */
const W = 1080,
  H = 1350,
  GREEN = '#00573f',
  INK = '#22272a',
  MUTE = '#566065',
  YELLOW = '#f7b500',
  ROAD = '#3a4245'
const HEAD = 'Overpass, system-ui, sans-serif',
  BODY = 'system-ui, sans-serif'

function box(c, x, y, w, h, r, fill) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
}
/** Cuts a long name so that it fits. */
function fit(c, s, w) {
  if (c.measureText(s).width <= w) return s
  let t = s
  while (t && c.measureText(`${t}…`).width > w) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

export async function drawShare(d, { subjects = true } = {}) {
  await Promise.all([document.fonts.load(`800 60px Overpass`), document.fonts.load(`700 40px Overpass`)]).catch(
    () => {},
  )
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')
  const say = (s, x, y, size, { weight = 400, fill = INK, align = 'left', font = BODY, max } = {}) => {
    c.font = `${weight} ${size}px ${font}`
    c.fillStyle = fill
    c.textAlign = align
    c.fillText(max ? fit(c, s, max) : s, x, y)
  }
  c.fillStyle = '#f6f8f7'
  c.fillRect(0, 0, W, H)
  c.fillStyle = GREEN
  c.fillRect(0, 0, W, 190)
  say('My syllabus so far', 72, 122, 68, { weight: 800, fill: '#fff', font: HEAD })

  // A milestone, as on the road in the app.
  const list = subjects ? d.subjects.slice(0, 6) : [],
    drop = list.length ? 0 : 130,
    pct = Math.round(d.covered * 100)
  c.beginPath()
  c.roundRect(72, 250 + drop, 330, 370, [165, 165, 14, 14])
  c.fillStyle = '#fff'
  c.fill()
  c.save()
  c.clip()
  c.fillStyle = YELLOW
  c.fillRect(72, 250 + drop, 330, 126)
  c.restore()
  c.lineWidth = 5
  c.strokeStyle = '#c9d0cd'
  c.stroke()
  say(`${pct}%`, 237, 498 + drop, 112, { weight: 800, align: 'center', font: HEAD })
  say('covered', 237, 556 + drop, 38, { align: 'center', fill: MUTE })

  const facts = [
    [`${d.solid} of ${d.chapters}`, d.chapters === 1 ? 'chapter strong' : 'chapters strong'],
    [String(d.streak), d.streak === 1 ? 'day in a row' : 'days in a row'],
    [String(d.hours), d.hours === 1 ? 'hour of focus' : 'hours of focus'],
  ]
  facts.forEach(([big, small], i) => {
    const y = 330 + drop + i * 126
    say(big, 470, y, 72, { weight: 800, font: HEAD })
    c.font = `800 72px ${HEAD}`
    say(small, 470 + c.measureText(big).width + 22, y, 38, { fill: MUTE })
  })

  const step = Math.min(92, 396 / Math.max(1, list.length))
  list.forEach((s, i) => {
    const y = 712 + i * step
    say(s.name, 72, y, 36, { weight: 600, max: 380 })
    box(c, 470, y - 24, 420, 22, 11, '#dfe5e2')
    if (s.value > 0) box(c, 470, y - 24, Math.max(22, 420 * s.value), 22, 11, GREEN)
    say(`${Math.round(s.value * 100)}%`, 1008, y, 36, { weight: 600, align: 'right' })
  })
  if (subjects && d.subjects.length > 6)
    say(`and ${d.subjects.length - 6} more`, 72, 712 + 6 * 66 - 10, 30, { fill: MUTE })

  // The road: yellow as far as you have come.
  c.fillStyle = ROAD
  c.fillRect(0, 1136, W, 96)
  c.lineWidth = 10
  c.strokeStyle = '#e8ebe8'
  c.setLineDash([46, 34])
  c.beginPath()
  c.moveTo(0, 1184)
  c.lineTo(W, 1184)
  c.stroke()
  c.setLineDash([])
  c.strokeStyle = YELLOW
  c.beginPath()
  c.moveTo(0, 1184)
  c.lineTo(W * d.covered, 1184)
  c.stroke()
  say('pariksha-path.parassharma.com', 72, 1306, 34, { weight: 600, fill: GREEN })
  say('Free and unofficial', 1008, 1306, 34, { align: 'right', fill: MUTE })
  return new Promise((ok, no) =>
    canvas.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be made.'))), 'image/png'),
  )
}
