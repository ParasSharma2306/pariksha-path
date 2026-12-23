import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { UMAMI } from './vite-csp.js'

/**
 * Plain pages for each class and subject, so that a search can find them: /cbse/class-10/science/
 * They are written at build time from the syllabus data. They hold no app code. A link opens the app.
 */
export const SITE = 'https://pariksha-path.parassharma.com'
const root = path.resolve(import.meta.dirname, '..')
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'))
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const day = (d) =>
  new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${d}T00:00Z`))
const shortDay = (d) =>
  new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${d}T00:00Z`),
  )
const hours = (m) => (m % 60 ? `${m} minutes` : count(m / 60, 'hour'))
const at = (t) => {
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}
const link = (url, text) => `<a href="${esc(url)}">${text}</a>`
const KIND = { practical: 'Practical', project: 'Project', internal: 'Internal assessment' }
const TYPE = {
  mcq: 'Multiple choice',
  'very-short': 'Very short answer',
  short: 'Short answer',
  case: 'Case study',
  long: 'Long answer',
}
export const classPath = (c) => `/cbse/class-${c}/`
export const datesPath = (c) => `${classPath(c)}date-sheet-2027/`
export const pastPath = (c) => `${classPath(c)}previous-year-papers/`
export const subjectPath = (p) => `${classPath(p.class)}${slug(p.name)}/`
const newest = (dates) => dates.filter(Boolean).sort().at(-1)

function marks(p) {
  const rows = p.weightGroups.map((g) => ({ g, units: p.units.filter((u) => u.weightGroup === g.id) })),
    rest = p.units.filter((u) => u.weightGroup === null)
  if (rest.length) rows.push({ g: { marks: null }, units: rest, inside: true })
  const one = (c) => {
    const why = c.note ?? (c.assessed === 'none' ? 'Not in the written exam.' : '')
    return `<li>${esc(c.name)}${why ? ` <small>(${esc(why.replace(/\.$/, ''))})</small>` : ''}</li>`
  }
  const known = p.weightGroups.every((g) => g.marks !== null)
  return `<table>
<thead><tr><th scope="col">Unit and chapters</th><th scope="col">Marks</th></tr></thead>
<tbody>
${rows
  .map(
    ({ g, units, inside }) =>
      `<tr><td>${units
        .map((u) => {
          const same = u.chapters.length === 1 && u.chapters[0].name === u.name && !u.chapters[0].note
          return `<div><b>${esc(u.name)}</b>${same ? '' : `<ul>${u.chapters.map(one).join('')}</ul>`}</div>`
        })
        .join(
          '',
        )}</td><td>${g.marks ?? (inside && known ? 'Practical only' : p.note ? 'See the note' : 'Not published')}</td></tr>`,
  )
  .join('\n')}
</tbody>
</table>`
}

function papers(p) {
  const years = [...new Set((p.past ?? []).map((x) => x.year))]
  if (!p.papers.length && !years.length) return ''
  const mb = (x) => ` <small>(${x.file.toUpperCase()}, ${x.mb < 10 ? x.mb : Math.round(x.mb)} MB)</small>`
  return `<h2>Official papers</h2>
<ul class="links">
${p.papers.map((x) => `<li>${link(x.url, esc(x.label))}</li>`).join('\n')}
${years
  .map(
    (y) =>
      `<li>${p.past
        .filter((x) => x.year === y)
        .map(
          (x) => `${link(x.url, `${y} board ${x.kind === 'paper' ? 'question papers' : 'marking schemes'}`)}${mb(x)}`,
        )
        .join('<br>')}</li>`,
  )
  .join('\n')}
</ul>
${years.length ? '<p class="fine">A ZIP holds every set for that year. The syllabus may have changed since then.</p>' : ''}`
}

/** `exam` is the row of the date sheet, or nothing. `others` are the other subjects of the class. */
function subjectPage(p, exam, sheet, others) {
  const chapters = p.units.flatMap((u) => u.chapters),
    known = p.weightGroups.every((g) => g.marks !== null),
    name = `Class ${p.class} ${p.name}`,
    total = [
      `Theory: ${p.theory.marks === null ? 'marks not published' : count(p.theory.marks, 'mark')}${p.theory.minutes ? `, ${hours(p.theory.minutes)}` : ''}`,
      ...p.other.map((o) => `${KIND[o.kind]}: ${o.marks === null ? 'marks not published' : count(o.marks, 'mark')}`),
    ],
    source = p.units.find((u) => u.source.url)?.source ?? p.theory.source,
    past = [...new Set((p.past ?? []).map((x) => x.year))]
  return {
    path: subjectPath(p),
    title: `${name} syllabus ${p.session}: chapters${known ? ' and marks' : ''}`,
    description: `CBSE ${name}${p.code ? ` (${p.code})` : ''}, ${p.session}: ${count(chapters.length, 'chapter')} in ${count(p.units.length, 'unit')}${known ? ' with marks' : ''}${
      p.papers.length ? ', sample paper and marking scheme' : ', with a link to the official syllabus'
    }${past.length ? `, board papers ${past.at(-1)} to ${past[0]}` : ''}.`,
    changed: newest([p.theory.source.verifiedOn, source.verifiedOn, ...(p.past ?? []).map((x) => x.checkedOn)]),
    crumbs: [
      ['/cbse/', 'CBSE syllabus'],
      [classPath(p.class), `Class ${p.class}`],
    ],
    body: `<h1>CBSE ${esc(name)} syllabus ${p.session}</h1>
<ul>
${p.code ? `<li>Subject code: ${p.code}</li>` : ''}
${total.map((x) => `<li>${x}</li>`).join('\n')}
${exam ? `<li>Board exam: ${day(exam.date)}, ${at(exam.start)} (${link(sheet.url, 'CBSE date sheet')}, ${link(datesPath(p.class), 'all dates')})</li>` : ''}
</ul>
${p.note ? `<p>${esc(p.note)}</p>` : ''}
<p><a class="open" href="/#class-${p.class}">Track this syllabus</a></p>
<p class="fine">Free, no account. Tick chapters, plan your week and see where your next marks are.</p>
<h2>Chapters and marks</h2>
${marks(p)}
${
  p.blueprint
    ? `<h2>Paper pattern</h2>
<table>
<thead><tr><th scope="col">Section</th><th scope="col">Questions</th><th scope="col">Marks each</th></tr></thead>
<tbody>
${p.blueprint.sections.map((s) => `<tr><td>${esc(s.name)}: ${TYPE[s.type]}</td><td>${s.count}</td><td>${s.marks}</td></tr>`).join('\n')}
</tbody>
</table>
<p class="fine">From the ${link(p.blueprint.source.url, 'official sample paper')}.</p>`
    : ''
}
${papers(p)}
<h2>Source</h2>
<p>${link(source.url, `Official CBSE syllabus for ${esc(p.name)}`)}${source.verifiedOn ? `, checked on ${day(source.verifiedOn).replace(/^\w+, /, '')}` : ''}. Follow your school and CBSE if they say something else.</p>
<h2>Other Class ${p.class} subjects</h2>
<ul class="links">
${others.map((o) => `<li>${link(subjectPath(o), esc(o.name))}</li>`).join('\n')}
</ul>`,
  }
}
/** The whole date sheet of one class, in order. */
function datesPage(c, packs, sheet) {
  const rows = sheet.papers
      .filter((p) => p.class === c)
      .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name)),
    days = [...new Set(rows.map((r) => r.date))],
    ours = (r) => packs.find((p) => p.code === r.code),
    same = rows.every((r) => r.start === rows[0].start),
    lengths = [...new Set(rows.map((r) => r.minutes))].sort((a, b) => b - a)
  return {
    path: datesPath(c),
    title: `CBSE Class ${c} date sheet 2027: exam dates for all subjects`,
    description: `CBSE Class ${c} board exam dates 2027, from ${day(days[0])} to ${day(days.at(-1))}: ${rows.length} subjects with codes, start time and length, from the official date sheet.`,
    changed: sheet.source.verifiedOn,
    crumbs: [
      ['/cbse/', 'CBSE syllabus'],
      [classPath(c), `Class ${c}`],
    ],
    body: `<h1>CBSE Class ${c} date sheet 2027</h1>
<ul>
<li>First paper: ${day(days[0])}</li>
<li>Last paper: ${day(days.at(-1))}</li>
${same ? `<li>Every paper starts at ${at(rows[0].start)}</li>` : ''}
<li>Length: ${lengths.map(hours).join(' or ')}, see the table</li>
</ul>
<p><a class="open" href="/#class-${c}">Count down to my papers</a></p>
<p class="fine">Free, no account. Pick your subjects and see the days left, or add your exams to a calendar.</p>
<h2>All papers by date</h2>
<table class="dates">
<thead><tr><th scope="col">Date</th><th scope="col">Subject (code)</th><th scope="col">Time</th></tr></thead>
<tbody>
${days
  .map((d) => {
    const list = rows.filter((r) => r.date === d)
    return list
      .map((r, i) => {
        const p = ours(r),
          name = `${esc(r.name)} (${r.code})`
        return `<tr>${i ? '' : `<th scope="rowgroup" rowspan="${list.length}">${shortDay(d)}</th>`}<td>${p ? link(subjectPath(p), name) : name}</td><td>${same ? '' : `${at(r.start)}, `}${hours(r.minutes)}</td></tr>`
      })
      .join('\n')
  })
  .join('\n')}
</tbody>
</table>
<h2>Source</h2>
<p>${link(sheet.source.url, 'Official CBSE date sheet')}, checked on ${day(sheet.source.verifiedOn).replace(/^\w+, /, '')}. CBSE can change a date. Your admit card and your school have the last word.</p>`,
  }
}
/** Every official paper we link to for one class, on one page. */
function pastPage(c, packs) {
  const have = packs.filter((p) => p.papers.length || p.past?.length),
    years = [...new Set(have.flatMap((p) => (p.past ?? []).map((x) => x.year)))].sort((a, b) => b - a),
    zip = (x) => `<small>${x.file.toUpperCase()}, ${x.mb < 10 ? x.mb : Math.round(x.mb)} MB</small>`
  return {
    path: pastPath(c),
    title: `CBSE Class ${c} previous year question papers ${years.at(-1)} to ${years[0]}`,
    description: `Official CBSE Class ${c} board question papers and marking schemes, ${years.at(-1)} to ${years[0]}, and the newest sample papers for ${have.length} subjects. Links go to CBSE’s own files.`,
    changed: newest(have.flatMap((p) => [p.theory.source.verifiedOn, ...(p.past ?? []).map((x) => x.checkedOn)])),
    crumbs: [
      ['/cbse/', 'CBSE syllabus'],
      [classPath(c), `Class ${c}`],
    ],
    body: `<h1>CBSE Class ${c} previous year papers</h1>
<p>Board question papers and marking schemes from ${years.at(-1)} to ${years[0]}, and sample papers. Every link goes to CBSE’s own file.</p>
<p><a class="open" href="/#class-${c}">Time a paper and save my marks</a></p>
<p class="fine">A ZIP holds every set for that year and can be large. The syllabus may have changed since then.</p>
${have
  .map(
    (p) => `<h2>${link(subjectPath(p), esc(p.name))}</h2>
<ul class="links">
${p.papers.map((x) => `<li>${link(x.url, esc(x.label))}</li>`).join('\n')}
${years
  .map((y) => {
    const list = (p.past ?? []).filter((x) => x.year === y)
    return list.length
      ? `<li>${list.map((x) => `${link(x.url, `${y} ${x.kind === 'paper' ? 'question papers' : 'marking schemes'}`)} ${zip(x)}`).join('<br>')}</li>`
      : ''
  })
  .join('\n')}
</ul>`,
  )
  .join('\n')}`,
  }
}
function classPage(c, packs, session, sheet) {
  return {
    path: classPath(c),
    title: `CBSE Class ${c} syllabus ${session}: all subjects`,
    description: `Chapters and marks for ${packs.length} CBSE Class ${c} subjects in ${session}, with links to the official syllabus${c % 2 ? '' : ', sample papers, marking schemes and earlier board papers'}.`,
    changed: newest(packs.flatMap((p) => [p.theory.source.verifiedOn, ...(p.past ?? []).map((x) => x.checkedOn)])),
    crumbs: [['/cbse/', 'CBSE syllabus']],
    body: `<h1>CBSE Class ${c} syllabus ${session}</h1>
<p>Chapters and marks for each subject, from CBSE’s own documents.</p>
<ul class="links">
${packs
  .map(
    (p) =>
      `<li>${link(subjectPath(p), esc(p.name))} <small>${count(
        p.units.reduce((a, u) => a + u.chapters.length, 0),
        'chapter',
      )}${p.theory.marks === null ? '' : `, ${p.theory.marks} marks`}</small></li>`,
  )
  .join('\n')}
</ul>
${
  c % 2
    ? ''
    : `<h2>Exams and papers</h2>
<ul class="links">
<li>${link(datesPath(c), `Class ${c} date sheet 2027`)} <small>from the ${link(sheet.url, 'CBSE document')}</small></li>
<li>${link(pastPath(c), `Class ${c} previous year papers`)}</li>
</ul>`
}
<p><a class="open" href="/#class-${c}">Track your subjects</a></p>`,
  }
}
function indexPage(byClass, session) {
  return {
    path: '/cbse/',
    title: `CBSE syllabus ${session} for Classes 9 to 12`,
    description: `CBSE chapters, marks and official papers for Classes 9, 10, 11 and 12 in ${session}, subject by subject, each with a link to the official document.`,
    changed: newest([...byClass.values()].flat().map((p) => p.theory.source.verifiedOn)),
    crumbs: [],
    body: `<h1>CBSE syllabus ${session}</h1>
<p>Chapters and marks for Classes 9 to 12, from CBSE’s own documents.</p>
${[...byClass]
  .map(
    ([c, list]) => `<h2>${link(classPath(c), `Class ${c}`)}</h2>
<ul class="links">
${list.map((p) => `<li>${link(subjectPath(p), esc(p.name))}</li>`).join('\n')}
${c % 2 ? '' : `<li>${link(datesPath(c), 'Date sheet 2027')}</li>\n<li>${link(pastPath(c), 'Previous year papers')}</li>`}
</ul>`,
  )
  .join('\n')}`,
  }
}

const TAG = fs
  .readFileSync(path.join(root, 'index.html'), 'utf8')
  .match(/<script defer src="https:\/\/umami[^>]*><\/script>/)[0]
/** Only the statistics script may run. There is no other code on these pages. */
export const PAGE_POLICY = [
  `default-src 'none'`,
  `script-src ${UMAMI}`,
  `style-src 'self'`,
  `img-src 'self'`,
  `font-src 'self'`,
  `connect-src ${UMAMI}`,
  `base-uri 'none'`,
  `form-action 'none'`,
].join('; ')

const shell = (p, css) => `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${PAGE_POLICY}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title.length > 70 ? p.title : `${p.title} | Pariksha Path`)}</title>
<meta name="description" content="${esc(p.description)}">
<link rel="canonical" href="${SITE}${p.path}">
<meta name="theme-color" content="#00573f">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Pariksha Path">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${SITE}${p.path}">
<meta property="og:image" content="${SITE}/share.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${css}">
${TAG}
</head>
<body>
<header><div><a href="/"><img src="/icon.svg" alt="" width="30" height="30">Pariksha Path</a></div></header>
<main>
${p.crumbs.length ? `<nav class="crumbs" aria-label="Breadcrumb">${p.crumbs.map(([to, name]) => link(to, name)).join(' › ')}</nav>` : ''}
${p.body.replace(/\n{2,}/g, '\n')}
</main>
<footer>Unofficial. Not affiliated with CBSE or NCERT. ${link('/about', 'About and privacy')}</footer>
</body>
</html>
`

export function allPages() {
  const packs = fs
    .readdirSync(path.join(root, 'packs/2026-27'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => read(`packs/2026-27/${f}`))
  const sheet = read('exams/2027-main.json'),
    byClass = new Map(
      [9, 10, 11, 12].map((c) => [c, packs.filter((p) => p.class === c).sort((a, b) => a.name.localeCompare(b.name))]),
    )
  const exam = (p) => p.code && sheet.papers.find((e) => e.class === p.class && e.code === p.code)
  return [
    indexPage(byClass, packs[0].session),
    ...[...byClass].flatMap(([c, list]) => [
      classPage(c, list, list[0].session, sheet.source),
      ...(c % 2 ? [] : [datesPage(c, list, sheet), pastPage(c, list)]),
      ...list.map((p) =>
        subjectPage(
          p,
          exam(p),
          sheet.source,
          list.filter((o) => o !== p),
        ),
      ),
    ]),
  ]
}

export const pagesPlugin = () => ({
  name: 'pariksha-pages',
  apply: 'build',
  generateBundle(_, bundle) {
    const font = Object.keys(bundle).find((f) => /overpass.*\.woff2$/.test(f))
    if (!font) this.error('The heading font for the syllabus pages is missing')
    const style = fs
        .readFileSync(path.join(root, 'scripts/pages.css'), 'utf8')
        .replace('FONT', `/${font}`)
        .replace(/\s+/g, ' ')
        .replace(/ ?([{};:,>]) ?/g, '$1'),
      css = `assets/pages-${crypto.createHash('sha256').update(style).digest('hex').slice(0, 8)}.css`
    this.emitFile({ type: 'asset', fileName: css, source: style })
    const pages = allPages()
    for (const p of pages)
      this.emitFile({ type: 'asset', fileName: `${p.path.slice(1)}index.html`, source: shell(p, `/${css}`) })
    this.emitFile({
      type: 'asset',
      fileName: 'sitemap.xml',
      source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}/</loc></url>
${pages.map((p) => `<url><loc>${SITE}${p.path}</loc><lastmod>${p.changed}</lastmod></url>`).join('\n')}
</urlset>
`,
    })
  },
})
