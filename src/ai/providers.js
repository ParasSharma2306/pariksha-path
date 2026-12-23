/**
 * Everything the app says about the three AI providers, in one place. The recommended one is first.
 * Prices are in US dollars for 1 million tokens. `upTo` is the longest prompt they hold for. Ours are far shorter.
 * Read on each provider's own pages on the date in `checked`. A null means the page did not say. Never guess it.
 *
 * To change a model or a price: open the links, update the numbers and `checked` here and the same facts in
 * docs/MODELS.md, then run `npm test`.
 */
export const CHECKED = '2026-12-22'

/** The size of one answer used for "answers for $5". */
export const TYPICAL = { input: 800, output: 600 }

export const PROVIDERS = [
  {
    id: 'google',
    name: 'Gemini',
    company: 'Google',
    model: 'gemini-3.1-flash-lite',
    host: 'https://generativelanguage.googleapis.com',
    price: { input: 0.25, output: 1.5 },
    // Google has a free tier for this model but lists its limits only after you sign in.
    free: {
      short: 'Yes, limited',
      text: 'Free to start, with no card. Google shows your own free limit after you sign in.',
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
    // The owner's choice on 23 December 2026: the only free one, and good enough for these short jobs.
    // It was made before scripts/compare-ai.mjs was run. See docs/MODELS.md and TODO.md.
    recommended: true,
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
    id: 'anthropic',
    name: 'Claude',
    company: 'Anthropic',
    model: 'claude-haiku-5-5',
    host: 'https://api.anthropic.com',
    price: { input: 0.1, output: 0.5, upTo: 100_000 },
    free: null,
    minimum: 5,
    // "We require all users to be at least 18 years old to create and use a Claude account."
    adultsOnly: true,
    age: '18 or older',
    recommended: false,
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
    recommended: false,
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
