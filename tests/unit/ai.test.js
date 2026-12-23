import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import fs from 'node:fs'
import { askAI, plain, problem, PROBLEMS, request } from '../../src/ai/call'
import { clean } from '../../src/ai/keys'
import { ACTIONS, copyText, fromMistake, fromQuestion, LIMITS, missing, prompt, SYSTEM } from '../../src/ai/prompts'
import { allowed, answersFor, HOSTS, PROVIDERS, provider } from '../../src/ai/providers'
import { marksIn, QUESTIONS, score } from '../../scripts/compare-ai-questions'
import { policy } from '../../scripts/vite-csp'

const KEY = 'secret-test-key-1234'
const ask = { question: 'Find the HCF of 12 and 18.', marks: 2, scheme: 'HCF = 6 (2)', answer: 'It is 3.' }
const ok = {
  anthropic: {
    content: [
      { type: 'thinking', thinking: '' },
      { type: 'text', text: 'Hi' },
    ],
    stop_reason: 'end_turn',
    usage: { input_tokens: 8, output_tokens: 6 },
  },
  openai: {
    output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: 'Hi' }] }],
    usage: { input_tokens: 8, output_tokens: 6 },
  },
  google: {
    candidates: [{ content: { parts: [{ text: 'x', thought: true }, { text: 'Hi' }] }, finishReason: 'STOP' }],
    usageMetadata: { promptTokenCount: 8, candidatesTokenCount: 6 },
  },
}
const answer = (status, json) => vi.fn(async () => new Response(JSON.stringify(json), { status }))
beforeEach(() => vi.stubGlobal('navigator', { onLine: true }))
afterEach(() => vi.unstubAllGlobals())

test('the provider file is complete, and only the free one is recommended', () => {
  expect(PROVIDERS.filter((p) => p.recommended).map((p) => p.id)).toEqual(['google'])
  expect(PROVIDERS.filter((p) => p.free).map((p) => p.id)).toEqual(['google'])
  expect(PROVIDERS.map((p) => [p.company, p.model])).toEqual([
    ['Google', 'gemini-3.1-flash-lite'],
    ['Anthropic', 'claude-haiku-5-5'],
    ['OpenAI', 'gpt-6-luna'],
  ])
  for (const p of PROVIDERS) {
    expect(p.checked).toMatch(/^\d{4}-\d\d-\d\d$/)
    for (const url of Object.values(p.links)) expect(url).toMatch(/^https:\/\//)
  }
  expect(PROVIDERS.map((p) => answersFor(p))).toEqual([4500, 13000, 13000])
})
test('under 18, only providers whose terms allow it are offered, and nobody is offered one before answering', () => {
  const shown = (adult) => PROVIDERS.filter((p) => allowed(p, adult)).map((p) => p.id)
  expect(shown(null)).toEqual([])
  expect(shown(false)).toEqual(['openai'])
  expect(shown(true)).toEqual(['google', 'anthropic', 'openai'])
})
test('saved AI settings keep only allowed keys', () => {
  const keys = Object.fromEntries(PROVIDERS.map((p) => [p.id, KEY]))
  expect(Object.keys(clean({ adult: true, using: 'google', keys }).keys)).toHaveLength(3)
  expect(clean({ adult: false, using: 'google', keys })).toMatchObject({ using: 'openai', keys: { openai: KEY } })
  expect(clean({ using: 'openai', keys })).toEqual({
    adult: null,
    using: null,
    keys: {},
    used: { day: '', n: 0 },
    seen: {},
  })
  for (const bad of [null, 5, 'x', [], { adult: 'yes' }, { adult: true, keys: { nope: KEY, openai: 5 } }])
    expect(clean(bad).keys).toEqual({})
})
test('the key goes in a header only, and each request is short with little reasoning', () => {
  for (const p of PROVIDERS) {
    const { url, init } = request(p, KEY, 'explain', ask)
    expect(url.startsWith(`${p.host}/`)).toBe(true)
    expect(url + init.body).not.toContain(KEY)
    expect(JSON.stringify(init.headers)).toContain(KEY)
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' })
    expect(init.body).toContain('1000')
    expect(init.body).toContain(JSON.stringify(SYSTEM).slice(1, 60))
  }
  const body = (id) => JSON.parse(request(provider(id), KEY, 'explain', ask).init.body)
  expect(body('anthropic')).toMatchObject({ thinking: { type: 'disabled' }, output_config: { effort: 'low' } })
  expect(body('openai')).toMatchObject({ reasoning: { effort: 'none' }, store: false })
  expect(body('google').generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'MINIMAL' })
})
test('a prompt holds the question, marks, scheme and answer, and nothing else about the student', () => {
  const full = { ...ask, name: 'Asha', progress: 88 }
  for (const a of ACTIONS) {
    const t = copyText(a.id, full)
    expect(t).toContain(ask.question)
    expect(t).toContain(ask.scheme)
    expect(t).not.toMatch(/Asha|88|undefined|null/)
  }
  expect(prompt('mark', ask)).toContain('Marks: 2 out of 2')
  expect(prompt('explain', ask)).not.toContain('It is 3.')
  expect(prompt('explain', { question: 'x'.repeat(9999) }).length).toBeLessThan(LIMITS.question + 600)
  expect(prompt('mistake', fromMistake({ note: 'Q23' }, 'Real Numbers'))).toContain('Real Numbers: Q23')
  expect(
    fromQuestion({ question: 'Pick', options: ['1', '2'], marks: 1, answer: '2', steps: [{ text: 'So 2', marks: 1 }] }),
  ).toMatchObject({
    question: 'Pick\n(a) 1\n(b) 2',
    scheme: 'So 2 (1)\nAnswer: 2',
  })
})
test('an action says what it still needs', () => {
  expect(missing('explain', { question: ' ' })).toMatch(/question/)
  expect(missing('mark', { question: 'a', answer: '' })).toMatch(/answer/)
  expect(missing('mark', { question: 'a', answer: 'b', marks: null })).toMatch(/marks/)
  expect(missing('mistake', { question: 'a' })).toBe(null)
})
test('answers are read from every provider', async () => {
  for (const p of PROVIDERS) {
    const f = answer(200, ok[p.id])
    vi.stubGlobal('fetch', f)
    expect(await askAI(p, KEY, 'explain', ask)).toEqual({ text: 'Hi', cut: false })
    expect(f).toHaveBeenCalledTimes(1)
  }
})
test('each kind of failure is named', async () => {
  const cases = [
    ['anthropic', 401, { error: { type: 'authentication_error', message: 'invalid x-api-key' } }, 'key'],
    [
      'anthropic',
      401,
      { error: { type: 'authentication_error', message: 'CORS requests are not allowed for this Organization.' } },
      'blocked',
    ],
    ['anthropic', 402, { error: { type: 'billing_error' } }, 'credit'],
    [
      'anthropic',
      400,
      { error: { type: 'invalid_request_error', message: 'Your credit balance is too low' } },
      'credit',
    ],
    [
      'anthropic',
      400,
      { error: { type: 'invalid_request_error', message: 'You have reached your specified API usage limits.' } },
      'spend',
    ],
    [
      'anthropic',
      400,
      { error: { type: 'invalid_request_error', message: 'must include the anthropic-workspace-id header' } },
      'workspace',
    ],
    ['anthropic', 529, { error: { type: 'overloaded_error' } }, 'busy'],
    ['openai', 401, { error: { type: 'invalid_request_error', code: 'invalid_api_key' } }, 'key'],
    ['openai', 429, { error: { type: 'insufficient_quota', code: 'credit_balance_exhausted' } }, 'credit'],
    ['openai', 429, { error: { type: 'insufficient_quota', code: 'project_spend_limit_exceeded' } }, 'spend'],
    ['openai', 429, { error: { code: 'rate_limit_exceeded' } }, 'limit'],
    ['openai', 403, { error: { message: 'Country, region, or territory not supported' } }, 'blocked'],
    ['google', 400, { error: { status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }, 'key'],
    ['google', 402, { error: {} }, 'credit'],
    ['google', 429, { error: { status: 'RESOURCE_EXHAUSTED' } }, 'limit'],
    ['google', 413, { error: {} }, 'long'],
    ['google', 418, null, 'other'],
  ]
  for (const [id, status, json, kind] of cases) {
    expect([id, status, problem(provider(id), status, json)]).toEqual([id, status, kind])
    expect(PROBLEMS[kind]).toBeTruthy()
  }
  const p = provider('openai')
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    }),
  )
  expect(await askAI(p, KEY, 'explain', ask)).toEqual({ problem: 'blocked' })
  vi.stubGlobal('fetch', answer(200, { output: [] }))
  expect(await askAI(p, KEY, 'explain', ask)).toEqual({ problem: 'empty' })
  vi.stubGlobal('fetch', answer(200, { ...ok.anthropic, stop_reason: 'refusal' }))
  expect(await askAI(provider('anthropic'), KEY, 'explain', ask)).toEqual({ problem: 'refused' })
  const hang = vi.fn(
    (_, { signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason))),
  )
  vi.stubGlobal('fetch', hang)
  expect(await askAI(p, KEY, 'explain', ask, { wait: 10 })).toEqual({ problem: 'busy' })
  const c = new AbortController(),
    waiting = askAI(p, KEY, 'explain', ask, { signal: c.signal })
  c.abort()
  expect(await waiting).toEqual({ problem: 'stopped' })
  vi.stubGlobal('navigator', { onLine: false })
  expect(await askAI(p, KEY, 'explain', ask)).toEqual({ problem: 'offline' })
  expect(hang).toHaveBeenCalledTimes(2)
})
test('Markdown marks are removed and maths is left alone', () => {
  expect(plain('## Steps\n**Step 1** 2 * 3 * 4 = 24\n\n\n\nEnd ')).toBe('Steps\nStep 1 2 * 3 * 4 = 24\n\nEnd')
})
test('the content policy allows this site, the statistics and the three providers only', () => {
  const p = policy('<script>a()</script><style>b{}</style>')
  expect(p.match(/connect-src ([^;]+)/)[1].split(' ')).toEqual(["'self'", 'https://umami.parassharma.in', ...HOSTS])
  expect(p).not.toMatch(/unsafe-|\*/)
})
test('the factsheet and the README name the same models and prices as the app', () => {
  const sheet = fs.readFileSync('docs/MODELS.md', 'utf8'),
    readme = fs.readFileSync('README.md', 'utf8')
  for (const p of PROVIDERS)
    for (const doc of [sheet, readme]) {
      expect(doc).toContain(`\`${p.model}\``)
      expect(doc, p.name).toContain(`$${p.price.input.toFixed(2)} / $${p.price.output.toFixed(2)}`)
      expect(doc, p.name).toContain(answersFor(p).toLocaleString('en-IN'))
    }
})
test('no file that handles keys logs anything', () => {
  for (const f of ['ai/call.js', 'ai/keys.js', 'features/ai.jsx', 'features/ai-buttons.jsx'])
    expect(fs.readFileSync(`src/${f}`, 'utf8')).not.toMatch(/console\.|umami|innerHTML|dangerously[A-Z]/)
})
test('the comparison set has 20 fair questions, and its checks can tell right from wrong', () => {
  const by = (a) => QUESTIONS.filter((q) => q.action === a)
  expect([by('explain').length, by('mark').length, by('mistake').length]).toEqual([7, 8, 5])
  const marks = by('mark')
  for (const q of marks) {
    const total = [...q.scheme.matchAll(/\((\d)\)$/gm)].reduce((a, m) => a + Number(m[1]), 0)
    if (q.id !== 'M5') expect([q.id, total]).toEqual([q.id, q.marks])
    expect(score(q, `Marks: ${q.want} out of ${q.marks}\nGood`)).toBe(1)
    expect(score(q, `Marks: ${q.want + 1} out of ${q.marks}`)).toBe(0)
  }
  expect(marks.filter((q) => q.want === 0)).toHaveLength(2)
  expect(marks.filter((q) => q.want > 0 && q.want < q.marks)).toHaveLength(4)
  expect(marksIn('Marks: 1.5 out of 3')).toBe(1.5)
  expect(marksIn(plain('**Marks:** 2/3'))).toBe(2)
  expect(marksIn('Good work')).toBe(null)
  const x5 = QUESTIONS.find((q) => q.id === 'X5')
  expect([score(x5, 'Your answer is fully correct.'), score(x5, 'This is incorrect.')]).toEqual([1, 0])
})
