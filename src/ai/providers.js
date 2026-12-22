/**
 * Everything the app says about the four AI providers, in one place.
 * Prices are in US dollars for 1 million tokens. `upTo` is the longest prompt they hold for. Ours are far shorter.
 * Read on each provider's own pages on the date in `checked`. A null means the page did not say. Never guess it.
 *
 * To change a model or a price: open the links, update the numbers and `checked`, then run `npm test`.
 */
export const CHECKED = '2026-12-22'

/** The size of one answer used for "answers for $5". */
export const TYPICAL = { input: 800, output: 600 }

export const PROVIDERS = [
  {
    id: 'anthropic',
    name: 'Claude',
    company: 'Anthropic',
    model: 'claude-haiku-5-5',
    host: 'https://api.anthropic.com',
    price: { input: 0.1, output: 0.5, upTo: 100_000 },
    free: null,
    // Their help pages give no minimum. The Billing page shows it before you pay.
    minimum: null,
    // "We require all users to be at least 18 years old to create and use a Claude account."
    adultsOnly: true,
    age: '18 or older',
    // The owner's choice on 22 December 2026, made before scripts/compare-ai.mjs was run. See TODO.md.
    recommended: true,
    checked: CHECKED,
    links: {
      keys: 'https://platform.claude.com/keys/api-keys',
      billing: 'https://platform.claude.com/spending/billing',
      price: 'https://platform.claude.com/docs/en/about-claude/pricing',
      limits: 'https://platform.claude.com/docs/en/api/rate-limits',
      age: 'https://support.claude.com/en/articles/13117299-minimum-age-requirement-access-restriction',
      terms: 'https://www.anthropic.com/legal/commercial-terms',
    },
  },
  {
    id: 'openai',
    name: 'ChatGPT',
    company: 'OpenAI',
    model: 'gpt-6-luna',
    host: 'https://api.openai.com',
    price: { input: 0.1, output: 0.5, upTo: 272_000 },
    free: null,
    minimum: 5,
    // Their Services Agreement forbids letting minors use the API "without consent from their parent or guardian".
    adultsOnly: false,
    age: '13 or older. Under 18, a parent or guardian must agree',
    recommended: true,
    checked: CHECKED,
    links: {
      keys: 'https://platform.openai.com/api-keys',
      billing: 'https://platform.openai.com/account/billing',
      price: 'https://developers.openai.com/api/docs/pricing',
      limits: 'https://developers.openai.com/api/docs/models/gpt-6-luna',
      age: 'https://openai.com/policies/services-agreement/',
      terms: 'https://openai.com/policies/services-agreement/',
    },
  },
  {
    id: 'google',
    name: 'Google AI Studio',
    company: 'Google',
    model: 'gemini-3.1-flash-lite',
    host: 'https://generativelanguage.googleapis.com',
    price: { input: 0.25, output: 1.5 },
    // Google has a free tier for this model but lists its limits only after you sign in.
    free: {
      short: 'Yes, limited',
      text: 'Google shows your own free limit after you sign in.',
      where: 'https://aistudio.google.com/rate-limit',
    },
    minimum: 5,
    // "You must be 18 years of age or older to use the APIs."
    // The same terms also forbid using the API in a site "likely to be accessed by individuals under the age of 18".
    // The site's owner was told and chose to offer it to adults only. See TODO.md.
    adultsOnly: true,
    age: '18 or older',
    warning:
      'On the free plan, Google may use what you send to improve its products, and people may read it. Do not send anything personal.',
    recommended: false,
    checked: CHECKED,
    links: {
      keys: 'https://aistudio.google.com/api-keys',
      billing: 'https://aistudio.google.com/billing',
      price: 'https://aistudio.google.com/docs/pricing',
      limits: 'https://aistudio.google.com/docs/rate-limits',
      age: 'https://aistudio.google.com/docs/terms',
      terms: 'https://aistudio.google.com/docs/terms',
    },
  },
  {
    id: 'groq',
    name: 'Groq',
    company: 'Groq',
    model: 'openai/gpt-oss-20b',
    host: 'https://api.groq.com',
    price: { input: 0.17, output: 0.36 },
    free: {
      short: 'Yes, 100 a day',
      text: 'Free use allows 10 requests a minute, 100 a day, 8,000 tokens a minute and 200,000 tokens a day.',
      where: 'https://console.groq.com/docs/rate-limits',
    },
    // No top-up. It bills after use, once you owe at least $0.50.
    minimum: 0,
    // "You must be 18 years of age or older to access or use the Cloud Services."
    adultsOnly: true,
    age: '18 or older',
    recommended: false,
    checked: CHECKED,
    links: {
      keys: 'https://console.groq.com/keys',
      billing: 'https://console.groq.com/settings/billing',
      price: 'https://console.groq.com/docs/model/openai/gpt-oss-20b',
      limits: 'https://console.groq.com/docs/rate-limits',
      age: 'https://console.groq.com/docs/legal/services-agreement',
      terms: 'https://console.groq.com/docs/legal/services-agreement',
    },
  },
]

export const provider = (id) => PROVIDERS.find((p) => p.id === id)
export const HOSTS = PROVIDERS.map((p) => p.host)
/** `adult` is null until the question is answered, and then nobody is offered anything. */
export const allowed = (p, adult) => adult === true || (adult === false && !p.adultsOnly)

export const cost = (p, input, output) => (input * p.price.input + output * p.price.output) / 1e6
/** An estimate, rounded down to two figures so it does not look more exact than it is. */
export function answersFor(p, dollars = 5) {
  const n = dollars / cost(p, TYPICAL.input, TYPICAL.output),
    unit = 10 ** (Math.floor(Math.log10(n)) - 1)
  return Math.floor(n / unit) * unit
}
