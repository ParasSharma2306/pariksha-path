# Pariksha Path

A free study tracker and practice site for CBSE Classes 9 to 12. It shows each student where their next marks are.

**Unofficial. Not affiliated with CBSE or NCERT.**

- **Today:** exam countdown, three suggested tasks with reasons, focus timer with a full-screen drive, and week planner
- **Syllabus:** a Marks Map sized by real exam marks, chapter ticks, cards, project and practical checklists
- **Practice:** generated numericals with marking steps, timed tests, challenge links, official paper links
- **Progress:** mistake log, mock marks, marks calculator, backup

No accounts, no ads, no server. Progress stays on the student's device, and the app works offline and installs on phones and PCs.

## Run it

```sh
npm ci
npm run dev                      # what the public sees
SHOW_UNREVIEWED=1 npm run dev    # also shows questions and cards waiting for review
```

| Command | What it does |
| --- | --- |
| `npm run check` | lint, data validation, unit tests |
| `npm run build` | the public site, in `dist/` |
| `npm run build:preview` | a build with unreviewed content, in `dist-preview/`. Never deploy it. |
| `npm run test:e2e` | browser tests. Needs both builds. |

## How it fits together

- React and Vite, in plain JavaScript. The road on Today, on the first screen and in the full-screen focus drive is drawn in SVG, then upgraded to 3D with Three.js and GSAP, which load after the page is usable. Reduced motion, low-power mode and data saver keep the drawing. All other movement is CSS in `src/motion.css`.
- `packs/` holds syllabus data and `exams/` the date sheet, each with its CBSE source and the date it was checked.
- `src/engine/` is pure, tested logic. `src/generators/` makes questions. `src/storage/` saves to the browser's private file system using two alternating files, so a crash cannot lose the last save.

To help, read [CONTRIBUTING.md](CONTRIBUTING.md). To put it online, read [deploy/README.md](deploy/README.md). Open items are in [TODO.md](TODO.md).

## Licence

[MIT](LICENSE), Copyright (c) 2026 PARAS SHARMA. CBSE and NCERT names belong to their owners. This project links to their documents and does not copy them.

The Overpass font is under the [SIL Open Font License](src/fonts/OFL.txt). Three.js is MIT. GSAP is free to use under its own [standard licence](https://gsap.com/standard-license), which is not an open source licence.
