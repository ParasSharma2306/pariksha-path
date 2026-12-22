# Helping with Pariksha Path

You do not need to code to help. The most useful thing right now is **checking questions**.

## Rules that never bend

- Every chapter, mark, code and date comes from cbse.gov.in or cbseacademic.nic.in, with its link and the date you checked it. If you cannot find it, leave it empty, mark it `unverified` and add it to [TODO.md](TODO.md). Never guess.
- Do not copy NCERT text, CBSE questions or another site's questions. Write your own. Chapter names are fine.
- No accounts, ads or extra trackers.
- AI is optional, off by default and uses the student's own key. It has fixed jobs and no open chat. Questions made by AI are never added to `questions/`, `packs/` or the generators, and always say "AI generated, not reviewed".

## Check a question set (generator)

Generators make number questions. The public site hides each one until a person signs it off.

1. Run the preview, which shows unreviewed questions: `npm ci`, then `SHOW_UNREVIEWED=1 npm run dev`.
2. Open Practice, pick the chapter and make papers at every difficulty.
3. Work out at least 10 questions by hand. Check the wording, the answer, each step, the marks and whether it fits the CBSE syllabus.
4. Open a **Review** issue, or add your public username to `reviewers: []` for that generator in `src/generators/`.

One reviewer is enough here, because tests already check 5,000 papers per level against a separate calculation.

## Check a card or written question

These need **two** reviewers who are not the author. Add your username to its `reviewers` list in `packs/` or `questions/`. The build leaves out anything with fewer than two.

## Write questions

Add them to `questions/<pack id>.json`, for example `questions/10-041.json`. The format is in `schema/questions.schema.json`. Give the marking steps, and set `reviewers` to `[]`. If you change a question later, raise its `version` and clear its reviewers.

## Add or fix a subject

Packs are in `packs/2026-27/`. Unit marks go in `weightGroups`. If CBSE gives one mark for several units, put them in one group and do not split it. Then run:

```sh
npm run validate -- --update-ids
```

Chapter ids must never change, because students' progress is stored against them. The validator stops you if one disappears.

## Add a generator

Look at `src/generators/maths10.js`. A generator takes a seed and a difficulty and returns a question, answer, steps and marks. Add an independent check for each level in `tests/unit/generators.test.js`. It must work the answer out from the question text, not reuse your code.

Once released, a generator never changes, or old challenge links would show different papers. To fix one, add a copy with a higher `version`.

## Before a pull request

```sh
npm run check
npm run build && npm run check:dist
npm run build:preview && npm run test:e2e
```
