import { prompt, SYSTEM } from './prompts.js'
import { fit, parse } from './schema.js'

/** Room for about 250 words and a little thinking. It also caps what one request can cost. */
export const MAX_OUTPUT = 1000

/**
 * How to talk to each provider with plain fetch. `effort` is the lowest reasoning setting each model takes.
 * The key goes only in a header, never in an address.
 * A job is { system, text, max, effort } and maybe `images`, as base64 JPEGs or PDFs with a label, and a JSON `schema`.
 */
const API = {
  anthropic: {
    path: () => '/v1/messages',
    effort: 'off',
    headers: (key) => ({
      'x-api-key': key,
      'anthropic-version': '2026-10-21',
      'anthropic-dangerous-direct-browser-access': 'true',
    }),
    body: (model, { system, text, images, schema, max, effort }) => ({
      model,
      max_tokens: max,
      system,
      messages: [
        {
          role: 'user',
          content: images
            ? [
                ...images.flatMap((x) => [
                  { type: 'text', text: x.label },
                  x.pdf
                    ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: x.data } }
                    : { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: x.data } },
                ]),
                { type: 'text', text },
              ]
            : text,
        },
      ],
      output_config: {
        effort: effort === 'off' ? 'low' : effort,
        ...(schema && { format: { type: 'json_schema', schema } }),
      },
      ...(effort === 'off' && { thinking: { type: 'disabled' } }),
    }),
    read: (r) => ({
      text: (r.content ?? [])
        .filter((b) => b.type === 'text')
        .map((b) => b.text)
        .join(''),
      refused: r.stop_reason === 'refusal',
      cut: r.stop_reason === 'max_tokens',
      input: r.usage?.input_tokens,
      output: r.usage?.output_tokens,
    }),
  },
  openai: {
    path: () => '/v1/responses',
    effort: 'none',
    headers: (key) => ({ authorization: `Bearer ${key}` }),
    body: (model, { system, text, images, schema, max, effort }) => ({
      model,
      instructions: system,
      input: images
        ? [
            {
              role: 'user',
              content: [
                ...images.flatMap((x) => [
                  { type: 'input_text', text: x.label },
                  x.pdf
                    ? {
                        type: 'input_file',
                        filename: 'pages.pdf',
                        file_data: `data:application/pdf;base64,${x.data}`,
                      }
                    : { type: 'input_image', image_url: `data:image/jpeg;base64,${x.data}`, detail: 'auto' },
                ]),
                { type: 'input_text', text },
              ],
            },
          ]
        : text,
      max_output_tokens: max,
      reasoning: { effort },
      ...(schema && { text: { format: { type: 'json_schema', name: 'reply', strict: true, schema } } }),
      store: false,
    }),
    read: (r) => {
      const parts = (r.output ?? []).filter((x) => x.type === 'message').flatMap((x) => x.content ?? [])
      return {
        text: parts
          .filter((x) => x.type === 'output_text')
          .map((x) => x.text)
          .join(''),
        refused: parts.some((x) => x.type === 'refusal') || r.incomplete_details?.reason === 'content_filter',
        cut: r.incomplete_details?.reason === 'max_output_tokens',
        input: r.usage?.input_tokens,
        output: r.usage?.output_tokens,
      }
    },
  },
  google: {
    path: (model) => `/v1beta/models/${model}:generateContent`,
    effort: 'minimal',
    headers: (key) => ({ 'x-goog-api-key': key }),
    body: (_, { system, text, images = [], schema, max, effort }) => ({
      systemInstruction: { parts: [{ text: system }] },
      contents: [
        {
          role: 'user',
          parts: [
            ...images.flatMap((x) => [
              { text: x.label },
              { inlineData: { mimeType: x.pdf ? 'application/pdf' : 'image/jpeg', data: x.data } },
            ]),
            { text },
          ],
        },
      ],
      generationConfig: {
        maxOutputTokens: max,
        thinkingConfig: { thinkingLevel: effort.toUpperCase() },
        ...(schema && { responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema } } }),
      },
      store: false,
    }),
    read: (r) => {
      const c = r.candidates?.[0],
        u = r.usageMetadata
      return {
        text: (c?.content?.parts ?? [])
          .filter((x) => !x.thought)
          .map((x) => x.text ?? '')
          .join(''),
        refused:
          !!r.promptFeedback?.blockReason ||
          ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII'].includes(c?.finishReason),
        cut: c?.finishReason === 'MAX_TOKENS',
        input: u?.promptTokenCount,
        output: u && (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
      }
    },
  },
  groq: {
    path: () => '/openai/v1/chat/completions',
    effort: 'low',
    headers: (key) => ({ authorization: `Bearer ${key}` }),
    // This model reads text only, so images are never sent to it.
    body: (model, { system, text, schema, max, effort }) => ({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: text },
      ],
      max_completion_tokens: max,
      reasoning_effort: effort,
      include_reasoning: false,
      ...(schema && { response_format: { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema } } }),
    }),
    read: (r) => {
      const c = r.choices?.[0]
      return {
        text: c?.message?.content ?? '',
        refused: false,
        cut: c?.finish_reason === 'length',
        input: r.usage?.prompt_tokens,
        output: r.usage?.completion_tokens,
      }
    },
  },
}

/** Turns a job into a request. Without its own `effort`, a job gets the lowest one. */
export function build(p, key, job) {
  return {
    url: p.host + API[p.id].path(p.model),
    init: {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...API[p.id].headers(key) },
      body: JSON.stringify(API[p.id].body(p.model, { max: MAX_OUTPUT, effort: API[p.id].effort, ...job })),
      // No cookies, no page address and no copy in the browser's cache.
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    },
  }
}
export const request = (p, key, action, ask, effort = API[p.id].effort, images = []) =>
  build(p, key, { system: SYSTEM, text: prompt(action, ask), effort, ...(images.length && { images }) })
export const read = (p, json) => API[p.id].read(json)

/** What went wrong, in one of a few kinds the app has words for. */
export function problem(p, status, json) {
  const e = json?.error ?? {},
    code = `${e.code ?? ''} ${e.type ?? ''} ${e.status ?? ''} ${e.details?.error_code ?? ''} ${(Array.isArray(e.details) ? e.details : []).map((d) => d.reason ?? '').join(' ')}`,
    // Messages can change, so they are only a hint where a provider gives no code.
    says = String(e.message ?? '')
  if (/credit_balance_exhausted|billing_error/.test(code) || status === 402 || /credit balance/i.test(says))
    return 'credit'
  if (/spend_limit|usage_limit|blocked_api_access/.test(code) || /specified API usage limits/i.test(says))
    return 'spend'
  if (/insufficient_quota/.test(code)) return 'credit'
  if (/CORS requests are not allowed|User location is not supported/i.test(says)) return 'blocked'
  if (/anthropic-workspace-id/.test(says)) return 'workspace'
  if (status === 401 || /API_KEY_INVALID|invalid_api_key/.test(code) || /reported as leaked/i.test(says)) return 'key'
  if (status === 429) return 'limit'
  if (status === 403) return 'blocked'
  if (status === 404) return 'model'
  if (status === 413) return 'long'
  if (status >= 500) return 'busy'
  return 'other'
}
export const PROBLEMS = {
  key: 'This key was not accepted. Copy it again, or make a new one.',
  credit: 'There is no credit left on this account. Add money, or use another provider.',
  spend: 'You reached the spending limit set on this account.',
  limit: 'You reached a limit on how much you can ask. Wait a little, or try again tomorrow.',
  workspace: 'This key is not tied to one workspace. Make a new key and choose a workspace under Scope.',
  offline: 'You are offline. Everything else in the app still works.',
  blocked:
    'The request was blocked. A school network, an ad blocker, your country or a setting on the account can do this.',
  model: 'This model is not available to your account.',
  long: 'That is too long for this provider. Shorten it and try again.',
  busy: 'The provider is busy or took too long. Try again in a minute.',
  refused: 'The provider declined to answer this one.',
  empty: 'No answer came back. Try again.',
  shape: 'The reply was incomplete or in the wrong form. Try again.',
  other: 'The provider could not handle this request.',
}
/** After these, waiting does not help much, so offer another way to get the answer. */
export const OFFER_OTHER = ['limit', 'credit', 'spend', 'blocked', 'model', 'refused']

/** Models are asked for plain text. This removes the marks they add anyway. Nothing is ever treated as HTML. */
export const plain = (s) =>
  s
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

/** Seconds to wait after a limit. Only Anthropic lets a web page read the header, so look in the message too. */
export function waitFor(headers, json) {
  const h = Number(headers?.get('retry-after'))
  if (h > 0) return h
  const e = json?.error ?? {},
    told = (Array.isArray(e.details) ? e.details : []).map((d) => parseFloat(d.retryDelay)).find((n) => n > 0)
  if (told) return told
  const m = /(?:try again|retry) in (?:(\d+)h)?(?:(\d+)m(?!s))?(?:([\d.]+)(m?s))?/i.exec(String(e.message ?? ''))
  if (!m) return null
  const [h2, min, n] = [m[1], m[2], m[3]].map((x) => Number(x ?? 0))
  return h2 * 3600 + min * 60 + (m[4] === 'ms' ? n / 1000 : n) || null
}

/** Sends one request. Resolves to { got } or { problem }. It never throws and never logs. */
async function send(p, { url, init }, { signal, wait }) {
  if (!navigator.onLine) return { problem: 'offline' }
  const stop = new AbortController()
  let late = false
  const timer = setTimeout(() => {
    late = true
    stop.abort()
  }, wait)
  signal?.addEventListener('abort', () => stop.abort(), { once: true })
  if (signal?.aborted) stop.abort()
  let res, json
  try {
    res = await fetch(url, { ...init, signal: stop.signal })
    json = await res.json().catch(() => null)
    stop.signal.throwIfAborted()
  } catch {
    if (signal?.aborted) return { problem: 'stopped' }
    return { problem: late ? 'busy' : navigator.onLine ? 'blocked' : 'offline' }
  } finally {
    clearTimeout(timer)
  }
  if (!res.ok) {
    const kind = problem(p, res.status, json)
    return kind === 'limit' ? { problem: kind, seconds: waitFor(res.headers, json) } : { problem: kind }
  }
  const got = read(p, json ?? {})
  return got.refused ? { problem: 'refused', got } : { got }
}

/** Resolves to { text, cut } or { problem }. */
export async function askAI(p, key, action, ask, { signal, wait = 60_000, images } = {}) {
  const r = await send(p, request(p, key, action, ask, undefined, images), { signal, wait })
  if (r.problem) return { problem: r.problem }
  const text = plain(r.got.text)
  return text ? { text, cut: r.got.cut } : { problem: 'empty' }
}

/**
 * Asks for JSON in the shape of `job.schema` and checks it here too, because not every reply keeps to it.
 * Resolves to { data, used } or { problem, used }. The problem is "shape" when the reply does not fit.
 */
export async function askJSON(p, key, job, { signal, wait = 150_000 } = {}) {
  const { got, ...r } = await send(p, build(p, key, job), { signal, wait }),
    used = { input: got?.input ?? 0, output: got?.output ?? 0 }
  if (r.problem) return { ...r, used }
  if (!got.text.trim()) return { problem: got.cut ? 'shape' : 'empty', used }
  const data = fit(job.schema, parse(got.text))
  return data === undefined ? { problem: 'shape', used } : { data, used }
}
