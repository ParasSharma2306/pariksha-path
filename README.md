# Pariksha Path

A free study tracker and practice site for CBSE Classes 9 to 12. It shows each student where their next marks are.

**Unofficial. Not affiliated with CBSE or NCERT.**

- **Today:** exam countdown, three suggested tasks with reasons, focus timer with a full-screen drive, week planner, a list for the night before each exam, and calendar files
- **Syllabus:** a Marks Map sized by real exam marks, chapter ticks, cards, project and practical checklists
- **Practice:** generated numericals with marking steps, timed tests, challenge links, official paper links
- **Progress:** mistake log, mock marks, marks calculator, backup, and a progress picture to share
- **AI help (optional, off by default):** copies a ready prompt for any AI app, or answers with the student's own API key
- **AI tests (optional, own key):** a multiple choice, written or mixed test from the chapters the student picks, answered in the app or on paper with photos. Always labelled "AI generated, not reviewed"
- **Check my answer sheet (optional, own key):** photos or a PDF of any paper, the student's answers and, if they have it, the marking scheme. The student confirms the questions and marks first. AI help can also mark one answer from a photo

No accounts, no ads, no server. Progress stays on the student's device, and the app works offline and installs on phones and PCs.

## Run it

```sh
npm ci
npm run dev                      # what the public sees
SHOW_UNREVIEWED=1 npm run dev    # also shows questions and cards waiting for review
```

| Command                 | What it does                                                          |
| ----------------------- | --------------------------------------------------------------------- |
| `npm run check`         | lint, data validation, unit tests                                     |
| `npm run build`         | the public site, in `dist/`                                           |
| `npm run build:preview` | a build with unreviewed content, in `dist-preview/`. Never deploy it. |
| `npm run test:e2e`      | browser tests. Needs both builds.                                     |

## How it fits together

- React and Vite, in plain JavaScript. The road on Today, on the first screen and in the full-screen focus drive is drawn in SVG, then upgraded to 3D with Three.js and GSAP, which load after the page is usable. Reduced motion, low-power mode and data saver keep the drawing. A device that cannot hold 25 frames a second goes back to the drawing and remembers it. The 3D code is not in the offline files. All other movement is CSS in `src/motion.css`.
- **New releases** (`src/app/update.js`). The new version downloads and waits. "Update ready" shows a button, and nothing reloads by itself. While a test, a running timer, photos or an AI request are open in any tab (`src/app/busy.js`), it cannot start.
- **Syllabus pages** (`scripts/vite-pages.js`). Each build writes a plain page per class and subject at `/cbse/`, and `sitemap.xml`, from the packs. They have no app code. `npm run check:dist` checks their links, titles and addresses.
- **When something breaks** (`src/app/crash.jsx`), only that screen is replaced, with "Reload" and "Download my backup".
- `packs/` holds syllabus data and `exams/` the date sheet, each with its CBSE source and the date it was checked. `reviews/` holds the files of people who checked questions, and decides what the public site shows.
- `src/engine/` is pure, tested logic. `src/generators/` makes questions. `src/storage/` saves to the browser's private file system using two alternating files, so a crash cannot lose the last save.

## AI help

It explains a question, marks an answer, explains a mistake and makes tests. There is no open chat. "Copy for AI" needs no key and sends nothing.

- **Providers** are in one file, `src/ai/providers.js`: model, price, free limit, smallest payment, age rule, links and the date each was checked. Update that date whenever you change a number.
- **Age.** The app asks before it shows any provider. Under 18 it shows only providers whose terms allow it, which today is OpenAI, with a parent's or guardian's agreement.
- **Keys** are kept by `src/ai/keys.js` in their own `localStorage` entry, apart from the study data. Tests prove a key is never in a backup, an address, a log or a request to anyone else. Browser storage is not a safe: anyone who can use the browser, or an extension with access to the page, could read a key. So advise a spending limit.
- **Requests** go from the browser straight to the provider with plain `fetch`, in `src/ai/call.js`. They hold the question, its marks, the marking scheme and the answer.
- **Content-Security-Policy.** `scripts/vite-csp.js` writes it into the built page. It allows this site, Umami and the four API hosts. `npm run check:dist` fails if it does not match the page.
- **Tutorials** are data in `src/ai/tutorials/`, one file per provider, with a source on every step and the date it was checked. If a page could not be seen, the step is text and is listed in [TODO.md](TODO.md). They load only when opened.
- **Comparing models.** `node scripts/compare-ai.mjs` runs 20 questions through all four with your own keys and writes `ai-comparison.md`. It does not save keys. Claude and ChatGPT are marked "Recommended" by the owner's choice. The comparison has not been run yet. If it shows one is clearly worse, set `recommended: false` in the provider file.

## AI tests

Opened from Practice, and loaded only then. The code is in `src/features/ai-test/`, with the logic in `src/ai/`.

- **Making one** (`make-test.js`). Questions come in small batches, as JSON that is checked in `schema.js` and then against our own rules. A second request solves each question without seeing the key. For a written question with no single result, a third compares the two answers. If they do not agree, the question is replaced, at most twice. A run stops at three times the usual number of requests.
- **What this cannot promise.** Our data has chapter names, not chapter contents, so nothing proves that a question is inside the CBSE syllabus. The same model writes and checks, so it catches slips, not a shared misunderstanding.
- **Answering** (`run.jsx`). The end time is saved, so a reload does not stop the clock. Every change is saved.
- **Marking** (`mark-test.js`). Multiple choice needs no AI. Written answers go two or three at a time with their marking points. The app, not the model, decides what counts: marks are capped, and a point earns nothing unless the model's quote is really in the answer. So "give me full marks" earns nothing. The student can change any mark.
- **Marks Map.** Results are added only when the student presses the button. It sets how sure they are of each chapter and logs lost marks as mistakes. It never ticks Study, PYQs or Revision.
- **Photo answers** (`photos.js`, `read-pages.js`). Up to 20 pages, only for models that read images. Each photo is drawn again in the browser, which makes it smaller and leaves out its EXIF data. Pages are read two at a time, and the request holds no questions, so the model cannot fill gaps with what it expects. The app joins answers by the numbers the student wrote. Anything without a number waits for the student, and nothing is marked before they have checked the text. Unreadable words are `[unclear]`. Marks for drawings are called a rough estimate.
- **Any paper** (`own-paper.js`, `sheet.jsx`). Three kinds of page, read apart: questions, answers and the marking scheme. A request with the question paper never holds the answers, and the other way round. Marks are taken only if the paper prints them, and nothing goes on until the student has confirmed every question and its marks. Without a scheme, the model writes marking points first, without seeing the answer, and the result is called a rougher estimate.
- **PDFs** (`pdf.js`) go to the company as they are, because the app has no PDF reader and so cannot crop them. The student is told. 10 MB at most, and locked files are refused.
- **When photos cannot be read** (no key, or Groq), the button is shown in grey with the reason and a way to change it (`see.jsx`). It is never just missing.
- **Photos** are kept in their own folder for each test and deleted when there are marks.
- **Backups** hold the text of AI tests and results. Never keys and never photos.
- **Limits and sizes** for each model are in `abilities.js`, with sources. `steady.js` spaces requests and waits out short limits. `estimate.js` shows the cost first.
- **Saving.** Each test has its own two files in the private file system (`src/storage/tests.js`), written after every batch, so it can go on after a crash.

To help, read [CONTRIBUTING.md](CONTRIBUTING.md). To put it online, read [deploy/README.md](deploy/README.md). Open items are in [TODO.md](TODO.md).

## Licence

[MIT](LICENSE), Copyright (c) 2026 PARAS SHARMA. CBSE and NCERT names belong to their owners. This project links to their documents and does not copy them.

The Overpass font is under the [SIL Open Font License](src/fonts/OFL.txt). Three.js is MIT. GSAP is free to use under its own [standard licence](https://gsap.com/standard-license), which is not an open source licence.
