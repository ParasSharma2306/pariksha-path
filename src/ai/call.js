import { prompt, SYSTEM } from './prompts.js'

/** Room for about 250 words and a little thinking. It also caps what one request can cost. */
export const MAX_OUTPUT = 1000

/**
 * How to talk to each provider with plain fetch. `effort` is the lowest reasoning setting each model takes.
 * The key goes only in a header, never in an address.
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
    body: (model, text, effort) => ({
      model,
      max_tokens: MAX_OUTPUT,
      system: SYSTEM,
      messages: [{ role: 'user', content: text }],
      output_config: { effort: effort === 'off' ? 'low' : effort },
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
    body: (model, text, effort) => ({
      model,
      instructions: SYSTEM,
      input: text,
      max_output_tokens: MAX_OUTPUT,
      reasoning: { effort },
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
    body: (_, text, effort) => ({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: { maxOutputTokens: MAX_OUTPUT, thinkingConfig: { thinkingLevel: effort.toUpperCase() } },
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
    body: (model, text, effort) => ({
      model,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: text },
      ],
      max_completion_tokens: MAX_OUTPUT,
      reasoning_effort: effort,
      include_reasoning: false,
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

export function request(p, key, action, ask, effort = API[p.id].effort) {
  return {
    url: p.host + API[p.id].path(p.model),
    init: {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...API[p.id].headers(key) },
      body: JSON.stringify(API[p.id].body(p.model, prompt(action, ask), effort)),
      // No cookies, no page address and no copy in the browser's cache.
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    },
  }
}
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

/** Resolves to { text, cut } or { problem }. It never throws and never logs. */
export async function askAI(p, key, action, ask, { signal, wait = 60_000 } = {}) {
  if (!navigator.onLine) return { problem: 'offline' }
  const { url, init } = request(p, key, action, ask),
    stop = new AbortController()
  let late = false
  const timer = setTimeout(() => {
    late = true
    stop.abort()
  }, wait)
  signal?.addEventListener('abort', () => stop.abort(), { once: true })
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
  if (!res.ok) return { problem: problem(p, res.status, json) }
  const got = read(p, json ?? {})
  if (got.refused) return { problem: 'refused' }
  const text = plain(got.text)
  return text ? { text, cut: got.cut } : { problem: 'empty' }
}
