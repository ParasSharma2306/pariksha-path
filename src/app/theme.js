/**
 * Every theme also carries its own road: the ground beside it, the asphalt, the milestone cap,
 * the sky from its top (`high`) down to the horizon (`sky`), and what is in the air. `chart` draws lines on graphs.
 */
export const THEMES = [
  {
    id: 'trail',
    name: 'Trail',
    dark: false,
    bg: '#f6f8f7',
    card: '#ffffff',
    ink: '#22272a',
    mute: '#566066',
    line: '#d5dbd8',
    accent: '#00573f',
    warm: '#a55a08',
    ground: '#00573f',
    asphalt: '#33393d',
    cap: '#ffc20e',
    sky: '#e8f3e4',
    high: '#8fc6d8',
    chart: '#008a5e',
    weather: 'birds',
  },
  {
    id: 'night',
    name: 'Night walk',
    dark: true,
    bg: '#14181a',
    card: '#1c2124',
    ink: '#eaeeec',
    mute: '#a7b1ae',
    line: '#343b3e',
    accent: '#7fd0b0',
    warm: '#f2a541',
    ground: '#0b3a2c',
    asphalt: '#191e21',
    cap: '#f2b90f',
    sky: '#23404a',
    high: '#070d18',
    chart: '#1fa97a',
    weather: 'stars',
  },
  {
    id: 'dusk',
    name: 'Dusk',
    dark: true,
    bg: '#171528',
    card: '#211e37',
    ink: '#ece9f8',
    mute: '#b1abcb',
    line: '#383353',
    accent: '#b6a6ff',
    warm: '#ffb37a',
    ground: '#2c2552',
    asphalt: '#13111f',
    cap: '#ffc46b',
    sky: '#c0607c',
    high: '#251b4a',
    chart: '#8f79f0',
    weather: 'fireflies',
  },
  {
    id: 'monsoon',
    name: 'Monsoon',
    dark: false,
    bg: '#eef3f8',
    card: '#ffffff',
    ink: '#14202e',
    mute: '#4e5f73',
    line: '#d0dbe7',
    accent: '#1f5f99',
    warm: '#a1480f',
    ground: '#17507f',
    asphalt: '#2f3942',
    cap: '#ffc20e',
    sky: '#d3dee4',
    high: '#7f98ab',
    chart: '#1f5f99',
    weather: 'rain',
  },
  {
    id: 'marigold',
    name: 'Marigold',
    dark: false,
    bg: '#fbf6e9',
    card: '#fffdf7',
    ink: '#2a2110',
    mute: '#675a3c',
    line: '#e6dcbf',
    accent: '#8a4b00',
    warm: '#17695b',
    ground: '#5b4310',
    asphalt: '#332c20',
    cap: '#ffb01f',
    sky: '#fff1d0',
    high: '#f6bf5f',
    chart: '#8a4b00',
    weather: 'petals',
  },
  {
    id: 'contrast',
    name: 'High contrast',
    dark: true,
    bg: '#000000',
    card: '#0a0a0a',
    ink: '#ffffff',
    mute: '#dddddd',
    line: '#777777',
    accent: '#ffe14d',
    warm: '#7fe3ff',
    ground: '#000000',
    asphalt: '#262626',
    cap: '#ffe14d',
    sky: '#000000',
    high: '#000000',
    chart: '#b08600',
    weather: 'none',
  },
]
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const hex = (c) => `#${c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`
const lum = (c) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a, b) => {
  const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
/** Nudges any chosen colour until it is readable as text on every given background. */
export function readable(colour, on, dark) {
  let c = rgb(colour)
  for (let i = 0; i < 40 && on.some((b) => contrast(hex(c), b) < 4.6); i++)
    c = c.map((x) => (dark ? x + (255 - x) * 0.08 : x * 0.92))
  return hex(c)
}
export const resolveTheme = (id) =>
  THEMES.find((t) => t.id === id) ?? THEMES[matchMedia('(prefers-color-scheme: dark)').matches ? 1 : 0]

export function applyTheme(p) {
  const t = resolveTheme(p.theme),
    el = document.documentElement
  const accent = readable(p.accent && /^#[0-9a-f]{6}$/i.test(p.accent) ? p.accent : t.accent, [t.bg, t.card], t.dark)
  const on = contrast(accent, '#ffffff') > contrast(accent, '#101010') ? '#ffffff' : '#101010'
  for (const [k, v] of Object.entries({
    bg: t.bg,
    card: t.card,
    ink: t.ink,
    mute: t.mute,
    line: t.line,
    warm: t.warm,
    ground: t.ground,
    asphalt: t.asphalt,
    cap: t.cap,
    sky: t.sky,
    high: t.high,
    chart: t.chart,
    accent,
    on,
  }))
    el.style.setProperty(`--${k}`, v)
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.ground)
  el.style.colorScheme = t.dark ? 'dark' : 'light'
  el.dataset.motion = String(p.motion && !p.lowPower)
  el.dataset.hover = String(p.hover && !p.lowPower)
  el.toggleAttribute('data-theme-dark', t.dark)
  el.dataset.low = String(p.lowPower)
  el.dataset.weather = t.weather
}
