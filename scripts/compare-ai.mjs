/**
 * Runs the same 20 questions through all four AI models, with your own keys, on your own computer.
 *
 *   node scripts/compare-ai.mjs                 the settings the app uses
 *   node scripts/compare-ai.mjs --effort low    a little more reasoning, to compare
 *
 * It asks for each key without showing it. Press Enter to skip a company. A key already in ANTHROPIC_API_KEY,
 * OPENAI_API_KEY, GEMINI_API_KEY or GROQ_API_KEY is used from there. Keys are never saved or printed.
 * Each company should cost less than $0.02. Groq takes about 3 minutes because of its free limit.
 * The answers go to ai-comparison.md, which git ignores.
 */
import fs from 'node:fs'
import { plain, problem, read, request } from '../src/ai/call.js'
import { answersFor, cost, PROVIDERS } from '../src/ai/providers.js'
import { marksIn, QUESTIONS, score } from './compare-ai-questions.js'

const ENV = { anthropic: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY', google: 'GEMINI_API_KEY', groq: 'GROQ_API_KEY' }
/** Free plans allow few requests a minute, so leave a gap. */
const GAP = { google: 4500, groq: 7000 }
const flag = process.argv.indexOf('--effort'),
  effort = flag > 0 ? process.argv[flag + 1] : undefined
if (flag > 0 && !['low', 'medium', 'high'].includes(effort)) {
  console.error('Use --effort low, medium or high.')
  process.exit(1)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function secret(label) {
  return new Promise((done) => {
    const { stdin, stdout } = process
    if (!stdin.isTTY) return done('')
    stdout.write(label)
    stdin.setRawMode(true)
    stdin.setEncoding('utf8')
    stdin.resume()
    let got = ''
    const end = () => {
      stdin.setRawMode(false)
      stdin.pause()
      stdin.off('data', on)
      stdout.write(got ? ' (got it)\n' : ' (skipped)\n')
      done(got.trim())
    }
    const on = (s) => {
      for (const c of s) {
        if (c === '\u0003') {
          stdin.setRawMode(false)
          process.exit(130)
        }
        if (c === '\r' || c === '\n') return end()
        if (c === '\u007f') got = got.slice(0, -1)
        else if (c >= ' ') got += c
      }
    }
    stdin.on('data', on)
  })
}

async function one(p, key, q) {
  const { url, init } = request(p, key, q.action, q, effort)
  for (let tries = 0; ; tries++) {
    const from = performance.now()
    let res, json
    try {
      res = await fetch(url, { ...init, signal: AbortSignal.timeout(90_000) })
      json = await res.json().catch(() => null)
    } catch (e) {
      return { q, error: e.name === 'TimeoutError' ? 'took over 90 seconds' : 'could not connect' }
    }
    const ms = performance.now() - from
    if (res.ok) {
      const r = read(p, json ?? {}),
        text = plain(r.text)
      return { q, ms, text, cut: r.cut, input: r.input ?? 0, output: r.output ?? 0, ok: score(q, text) }
    }
    const kind = problem(p, res.status, json)
    if (tries < 4 && ['limit', 'busy'].includes(kind)) {
      await sleep(Math.min(60_000, (Number(res.headers.get('retry-after')) || 15) * 1000 + 500))
      continue
    }
    // The kind only. A provider's message can repeat part of a key.
    return {
      q,
      error: `${res.status} ${kind}`,
      stop: ['key', 'credit', 'spend', 'workspace', 'blocked', 'model'].includes(kind),
    }
  }
}
async function all(p, key) {
  const out = []
  for (const q of QUESTIONS) {
    const r = await one(p, key, q)
    out.push(r)
    console.log(
      `${p.company.padEnd(10)} ${q.id}  ${r.error ? `FAILED ${r.error}` : `${r.ok ? 'right' : 'WRONG'}  ${(r.ms / 1000).toFixed(1)} s`}`,
    )
    if (r.stop) break
    await sleep(GAP[p.id] ?? 0)
  }
  return { p, out }
}

const jobs = []
for (const p of PROVIDERS) {
  const from = process.env[ENV[p.id]]
  if (from) console.log(`${p.company}: using ${ENV[p.id]}`)
  const key = from || (await secret(`${p.company} API key, or Enter to skip: `))
  if (key) jobs.push([p, key])
}
if (!jobs.length) {
  console.log('No keys, so nothing to compare.')
  process.exit(0)
}
const results = await Promise.all(jobs.map(([p, key]) => all(p, key)))

const middle = (l) => l.toSorted((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0
const rows = results.map(({ p, out }) => {
  const good = out.filter((r) => !r.error),
    of = (a) =>
      `${good.filter((r) => r.q.action === a && r.ok).length}/${QUESTIONS.filter((q) => q.action === a).length}`,
    spent = good.reduce((a, r) => a + cost(p, r.input, r.output), 0)
  const off = good.filter((r) => r.q.action === 'mark').map((r) => Math.abs((marksIn(r.text) ?? -r.q.marks) - r.q.want))
  return [
    `${p.company}, ${p.model}`,
    `${good.filter((r) => r.ok).length}/${QUESTIONS.length}`,
    of('explain'),
    of('mark'),
    off.length ? (off.reduce((a, x) => a + x, 0) / off.length).toFixed(2) : '-',
    of('mistake'),
    good.length ? `${(middle(good.map((r) => r.ms)) / 1000).toFixed(1)} s` : '-',
    `$${spent.toFixed(4)}`,
    good.length ? Math.floor((5 / spent) * good.length).toLocaleString('en-IN') : '-',
    answersFor(p).toLocaleString('en-IN'),
    String(good.filter((r) => r.cut).length),
    String(QUESTIONS.length - good.length),
  ]
})
const head = [
  'Model',
  'Right',
  'Explain',
  'Mark',
  'Marks off by',
  'Mistake',
  'Middle time',
  'Cost',
  'Answers for $5',
  'App says',
  'Cut off',
  'Failed',
]
const table = [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n')
const said = QUESTIONS.map(
  (q) =>
    `## ${q.id}. ${q.about} (${q.action})\n\n${q.question}\n${q.answer ? `\nStudent: ${q.answer}\n` : ''}${q.want === undefined ? '' : `\n**Should get ${q.want} out of ${q.marks}**\n`}\n${results
      .map(({ p, out }) => {
        const r = out.find((x) => x.q === q)
        return `### ${p.company}: ${!r ? 'not asked' : r.error ? `failed, ${r.error}` : r.ok ? 'right' : 'WRONG'}\n\n${r?.text ? r.text.replace(/^/gm, '> ') : ''}\n`
      })
      .join('\n')}`,
).join('\n')
fs.writeFileSync(
  'ai-comparison.md',
  `# AI comparison, ${new Date().toISOString().slice(0, 10)}\n\nReasoning: ${effort ?? 'lowest setting of each model, as in the app'}\n\n${table}\n\n"Right" for explain and mistake only checks for the correct final result. Read the replies too.\n\n${said}`,
)
console.log(`\n${table}\n\nEvery reply is in ai-comparison.md. It contains no keys.`)
