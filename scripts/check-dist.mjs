// Checks a finished build before it may be deployed. Usage: node scripts/check-dist.mjs [dir]
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { HOSTS } from '../src/ai/providers.js'
import { policy } from './vite-csp.js'
import { PAGE_POLICY, SITE } from './vite-pages.js'

const dir = process.argv[2] ?? 'dist'
const TAG =
  '<script defer src="https://umami.parassharma.in/script.js" data-website-id="2318b9ac-d23c-4b38-bc15-fcf47b4745c4"></script>'
const LIMIT = 150 * 1024
const files = fs.readdirSync(dir, { recursive: true }).map(String)
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8')
const problems = []

const pages = files.filter((f) => f.endsWith('.html'))
if (!pages.length) problems.push('No HTML pages found')
for (const f of pages)
  if (!read(f).split('</head>')[0].includes(TAG)) problems.push(`${f}: analytics tag missing from head`)

const sw = read('sw.js')
if (sw.includes('umami')) problems.push('Service worker mentions the analytics host')
if (!sw.includes('SKIP_WAITING')) problems.push('A new version would start by itself, and could reload a test')
if (sw.includes('road3d')) problems.push('The 3D road is in the offline files. It is large and only decoration.')

for (const f of files.filter((f) => /assets\/pack-.*\.json$/.test(f))) {
  const p = JSON.parse(read(f))
  for (const x of [...p.cards, ...p.questions])
    if (x.reviewers.length < 2) problems.push(`${f}: ${x.id} is not reviewed`)
}
const code = files.filter((f) => f.endsWith('.js'))
if (code.some((f) => read(f).includes('Preview build. These questions may be unreviewed')))
  problems.push('This is a preview build with unreviewed questions. Run "npm run build" instead.')

if (code.some((f) => read(f).includes('Check questions for students')))
  problems.push('The review page is in the public build')

// The syllabus pages: found by searches, light, and without the app.
const plain = pages.filter((f) => f !== 'index.html'),
  map = files.includes('sitemap.xml') ? [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]) : []
const urlOf = (f) => `${SITE}/${f.replace(/index\.html$/, '')}`
if (plain.length < 60) problems.push(`Only ${plain.length} syllabus pages`)
if ([...map].sort().join() !== pages.map(urlOf).sort().join())
  problems.push('sitemap.xml does not list exactly the pages')
if (!read('robots.txt').includes(`Sitemap: ${SITE}/sitemap.xml`)) problems.push('robots.txt does not name the sitemap')
if (sw.includes('"cbse/') || !sw.includes('cbse('))
  problems.push('The service worker would keep or replace the syllabus pages')
const said = { title: new Map(), description: new Map() }
for (const f of pages) {
  const s = read(f),
    one = (re) => [...s.matchAll(re)].map((m) => m[1]),
    canon = one(/<link rel="canonical" href="([^"]+)"/g)
  if (canon.length !== 1 || canon[0] !== urlOf(f)) problems.push(`${f}: canonical address is wrong`)
  if (f === 'index.html') continue
  for (const [k, re, lo, hi] of [
    ['title', /<title>([^<]+)<\/title>/g, 20, 90],
    ['description', /<meta name="description" content="([^"]+)"/g, 60, 200],
  ]) {
    const v = one(re)
    if (v.length !== 1 || v[0].length < lo || v[0].length > hi) problems.push(`${f}: ${k} is missing or a bad length`)
    if (said[k].has(v[0])) problems.push(`${f}: same ${k} as ${said[k].get(v[0])}`)
    said[k].set(v[0], f)
  }
  if (one(/<(h1)[ >]/g).length !== 1) problems.push(`${f}: needs one main heading`)
  if (one(/<(script)[ >]/g).length !== 1) problems.push(`${f}: has code besides the analytics tag`)
  if (!s.includes(`content="${PAGE_POLICY}"`)) problems.push(`${f}: policy is missing`)
  if (/undefined|null|NaN|\[object/.test(s)) problems.push(`${f}: has an empty value in its text`)
  if (zlib.gzipSync(s).length > 12 * 1024) problems.push(`${f}: too large`)
  for (const h of one(/href="([^"]+)"/g)) {
    if (h.startsWith('/')) {
      const to = h.replace(/#.*/, '').slice(1)
      if (!['', 'about'].includes(to) && !files.includes(to) && !files.includes(`${to}index.html`))
        problems.push(`${f}: broken link ${h}`)
    } else if (!h.startsWith(SITE) && !/^https:\/\/(www\.)?(cbse\.gov\.in|cbseacademic\.nic\.in)\//.test(h))
      problems.push(`${f}: link to another site ${h}`)
  }
}

// First load: the page, plus every script, style and font it names directly.
const html = read('index.html')
const first = [
  'index.html',
  ...[...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css|woff2))"/g)].map((m) => m[1]),
]
const size = first.reduce((a, f) => a + zlib.gzipSync(fs.readFileSync(path.join(dir, f))).length, 0)
console.log(`First load: ${(size / 1024).toFixed(1)} KB gzipped (limit ${LIMIT / 1024} KB)`)
if (!first.some((f) => f.endsWith('.woff2'))) problems.push('The heading font is not preloaded')
if (!sw.includes('.woff2')) problems.push('The heading font is not kept for offline use')
for (const tag of ['og:title', 'og:description', 'og:url', 'og:image', 'twitter:card', 'twitter:image'])
  if (!html.includes(`="${tag}" content="`)) problems.push(`${tag} is missing`)
if (!files.includes('share.png')) problems.push('share.png is missing')
else {
  const png = fs.readFileSync(path.join(dir, 'share.png'))
  if (png.readUInt32BE(16) !== 1200 || png.readUInt32BE(20) !== 630) problems.push('share.png must be 1200x630')
}
const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]
if (!csp) problems.push('The page has no Content-Security-Policy')
else if (csp !== policy(html)) problems.push('The Content-Security-Policy does not match the page')
if (/unsafe-|\*/.test(csp ?? '')) problems.push('The Content-Security-Policy is not strict')
if (HOSTS.some((h) => first.some((f) => f.endsWith('.js') && read(f).includes(h))))
  problems.push('The AI code is in the first load. It must load only when it is opened.')
if (size > LIMIT) problems.push('First load is over the limit')

for (const p of problems) console.error(`✗ ${p}`)
if (problems.length) process.exit(1)
console.log(`${dir}: ${pages.length} page(s), all checks passed`)
