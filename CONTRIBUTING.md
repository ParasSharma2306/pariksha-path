# Helping with Pariksha Path

You do not need to code to help. The most useful thing right now is **checking questions**.

## Rules that never bend

- Every chapter, mark, code and date comes from cbse.gov.in or cbseacademic.nic.in, with its link and the date you checked it. If you cannot find it, leave it empty, mark it `unverified` and add it to [TODO.md](TODO.md). Never guess.
- Do not copy NCERT text, CBSE questions or another site's questions. Write your own. Chapter names are fine.
- No accounts, ads or extra trackers.
- AI is optional, off by default and uses the student's own key. It has fixed jobs and no open chat. Questions made by AI are never added to `questions/`, `packs/` or the generators, and always say "AI generated, not reviewed".

## Check questions and cards

Follow [docs/REVIEWING.md](docs/REVIEWING.md). You step through samples on the review page, approve or report each, and download a file. The file goes in `reviews/`, and the build reads it from there.

- **Question sets (generators)** need one reviewer. Tests already check 5,000 papers per level against a separate calculation, so you check the wording, marks and syllabus.
- **Cards and written questions** need two reviewers who are not the author.
- An approval counts only for the version or the words that person saw. A report keeps the content hidden until it is changed.

Never add a review for someone else, or for work you did not do.

## Write questions

Add them to `questions/<pack id>.json`, for example `questions/10-041.json`. The format is in `schema/questions.schema.json`. Give the marking steps, and set `reviewers` to `[]`. If you change a question later, raise its `version` and clear its reviewers.

## Add or fix a subject

Packs are in `packs/2026-27/`. Unit marks go in `weightGroups`. If CBSE gives one mark for several units, put them in one group and do not split it. Then run:

```sh
npm run validate -- --update-ids
```

Chapter ids must never change, because students' progress is stored against them. The validator stops you if one disappears.

## Add a generator

Look at `src/generators/maths10.js`. A generator takes a seed and a difficulty and returns a question, answer, steps and marks. Add an independent check for each level in `tests/unit/generators.test.js`. It must work the answer out from the question text, not reuse your code. Then run `UPDATE_GOLDEN=1 npx vitest run tests/unit/generators.test.js` once, which freezes the new questions. No older line in `golden.json` may change.

Once released, a generator never changes, or old challenge links would show different papers. To fix one, add a copy with a higher `version`.

## Add a card

Cards are in `cards` in each pack. If a card is an identity, a derivative or an integral, `tests/unit/cards.test.js` reads both sides and compares them for several numbers. Write new formulas so that it can read them. Other cards need an official source.

## Past papers

`past` in each Class 10 and 12 pack holds the board papers and marking schemes from cbse.gov.in. Add a link only after opening the file and looking at what is inside, because CBSE sometimes puts two subjects in one file.

## Before a pull request

```sh
npm run check
npm run build && npm run check:dist
npm run build:preview && npm run test:e2e
```
