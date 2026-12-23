/**
 * What each model can take, for tests and photos. Money, age rules and keys stay in providers.js.
 * Read on the pages in `source` on 22 December 2026.
 *
 * `images`  the model reads photos and PDFs
 * `pdf`     the most tokens one page of a PDF costs
 * `think`   the reasoning setting for solving and marking, one step above the lowest
 * `mcq`, `written`, `mark`   how many questions go in one request
 * `gap`     the shortest time between two requests, in milliseconds
 * `minute`  tokens allowed in a minute, `day` requests allowed in a day. Null means far more than a test needs.
 */
export const ABILITIES = {
  anthropic: {
    images: true,
    // Up to 3,000 for the text and 1,568 for the picture of a page: docs/en/build-with-claude/pdf-support
    pdf: 4568,
    think: 'low',
    mcq: 5,
    written: 3,
    mark: 3,
    gap: 0,
    minute: null,
    day: null,
    source: 'https://platform.claude.com/docs/en/build-with-claude/vision',
  },
  openai: {
    images: true,
    // Their file guide gives no number, so this is the highest of the others.
    pdf: 4568,
    think: 'low',
    mcq: 5,
    written: 3,
    mark: 3,
    gap: 0,
    minute: null,
    day: null,
    // Their image guide does not list this model yet. The count below is for the model before it.
    guess: true,
    source: 'https://developers.openai.com/api/docs/models/gpt-6-luna',
  },
  google: {
    images: true,
    // 560 at the normal size and 1,120 at the largest: aistudio.google.com/docs/document-processing
    pdf: 1120,
    think: 'low',
    mcq: 5,
    written: 3,
    mark: 3,
    // The free limits are shown only after signing in, so go slowly.
    gap: 4500,
    minute: null,
    day: null,
    source: 'https://aistudio.google.com/docs/models/gemini-3.1-flash-lite',
  },
  groq: {
    images: false,
    pdf: 0,
    think: 'medium',
    mcq: 3,
    written: 2,
    mark: 2,
    gap: 6500,
    minute: 8000,
    day: 100,
    source: 'https://console.groq.com/docs/rate-limits',
  },
}
export const abilities = (p) => ABILITIES[p.id]

/** Roughly how many tokens a photo costs. */
export const imageTokens = (p, w, h) =>
  ({
    anthropic: () => Math.min(4784, Math.ceil(w / 28) * Math.ceil(h / 28)),
    openai: () => Math.ceil(Math.ceil(w / 32) * Math.ceil(h / 32) * 1.2),
    google: () => 1120,
    groq: () => 0,
  })[p.id]()
