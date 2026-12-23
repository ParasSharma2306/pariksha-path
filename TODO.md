# To do

## Needs people first

- [ ] **Review the 35 generators.** None has a reviewer, so the public Practice tab says "not available yet". One named reviewer each. [docs/REVIEWING.md](docs/REVIEWING.md) has the steps and a post for Reddit.
- [ ] Review the draft cards in `9-041`, `10-041`, `10-241`, `10-086`, `11-041`, `12-041` and `12-042`. Two reviewers each.
- [ ] Host the preview build at an address that is not linked from the site, so that teachers can open the review page.
- [ ] Write and review case-study questions. The full whole-paper mode needs them.

## AI help

- [ ] **Run `node scripts/compare-ai.mjs` with your own keys and read `ai-comparison.md`.** Gemini says "Recommended: free, within a daily limit". That was the owner's choice on 23 December 2026, because it is free and good enough, before any comparison. If it turns out clearly worse, set `recommended: false` for it in `src/ai/providers.js`.
- [ ] **Google's terms.** They say you will not use the API in a site "likely to be accessed by individuals under the age of 18", and that it is for professional or business purposes, "not for consumer use". This site is for school students. Google is shown only to people who say they are 18 or older, which was the owner's decision on 22 December 2026, but the clause is about the site and not the user. Since 23 December 2026 it is also the recommended one, so this matters more. Ask Google, or decide if the risk is acceptable. If Google objects, remove its entry from `src/ai/providers.js`, then its tutorials and tests.
- [ ] **Move to `gemini-3.5-flash-lite` before 7 May 2027.** That is the earliest day Google may switch off `gemini-3.1-flash-lite`. The last main exam is on 9 April 2027, but the second Class 10 exam could be later. [docs/MODELS.md](docs/MODELS.md) says how to change a model.
- [ ] OpenAI's safety page advises against putting keys in browsers, because a site's own key could be stolen. Here each student uses their own key on their own device, but the risk is theirs. The app says so and suggests a spending limit.
- [ ] Google's free limit for `gemini-3.1-flash-lite` is not on a public page. The app sends people to their own limits page. Sign in, look at https://aistudio.google.com/rate-limit, and fill in `minute` and `day` in `src/ai/abilities.js`. The app then stays inside the first and tells students the second.
- [ ] Prices, limits, age rules and tutorial steps were checked on 22 December 2026, and the facts in `docs/MODELS.md` on 23 December 2026. Check them again every few months.

### Tutorial steps to check on the real sites

We could not see these pages without an account, so the tutorials describe them in words. Open each one, then turn it into a practice screen or correct the text in `src/ai/tutorials/`.

- [ ] Claude Console: the sign-up pages after “Continue with email”
- [ ] Claude Console: the name of the last button in the “Create key” form, and how your workspace is written under Scope
- [ ] Claude Console: the “Buy credits” form
- [ ] Claude Console: the form after “Set limit”
- [ ] OpenAI Platform: the sign-in and sign-up pages. They block automated visits, so we could not see them
- [ ] OpenAI Platform: the fields and the last button of the “Create new secret key” form
- [ ] OpenAI Platform: the payment details form
- [ ] OpenAI Platform: the page that confirms the purchase, and where auto-reload is turned off later
- [ ] Google AI Studio: the terms page after signing in for the first time
- [ ] Google AI Studio: the “Create API key” form
- [ ] Google AI Studio: where a key is deleted on the API keys page
- [ ] Google AI Studio: the billing set-up form
- [ ] Google AI Studio: how auto-reload is turned off inside “Manage auto-reload”
- [ ] Google AI Studio: the form after “Edit spend cap”
- [ ] All three: how the copy button next to a new key looks, and the title of each window. The practice screens say “Copy”, which only OpenAI's help page confirms, and draw no window titles.
- [ ] OpenAI: a card must belong to an adult, and a student must use their own key. Decide what a student under 18 should do if a parent pays, and say it in `openai.js`.

## AI tests

The automatic tests use a stand-in for the models. No real key was used, so these need a person with keys.

- [ ] Make, answer and mark one test with each provider. Google's JSON setting is `responseFormat`, as its guide shows, but we could not check a real reply.
- [ ] Mark 10 handwritten answers, and compare the marks with a teacher's.
- [ ] Check one paper with "Check my answer sheet", as photos and as a PDF, with Claude, ChatGPT and Gemini. OpenAI's file guide does not name `gpt-6-luna`, and gives no price for a PDF page, so the cost shown uses the highest number of the others.
- [ ] OpenAI's image guide does not list `gpt-6-luna` yet, so the cost shown for photos uses the number for the model before it (`guess` in `abilities.js`).
- [ ] Our data has chapter names, not their contents, so a question can fall outside the CBSE syllabus. Decide if chapters need a list of topics.

## Not verified with an official source

- [ ] Past papers: CBSE has no 2024 marking scheme for `10-417`, `12-843`, and none for `12-241` in 2025. Its links were checked on 23 December 2026.

- [ ] `9-087` Social Science: CBSE says the course structure "will be provided shortly", so unit marks are empty.
- [ ] `12-048` Physical Education: the CBSE table adds up to 80 but states 70, so unit marks are empty.
- [ ] `2027-second`: dates of the second Class 10 board exam are not published. The rules shown are from the 2026 notification and may change.
- [ ] Best of five is not a CBSE rule. CBSE awards no aggregate. The calculator says so and lets students change it.
- [ ] `9-english` and `9-hindi`: subject codes are empty.
- [ ] Accountancy 12: the Computerised Accounting option is not modelled.
- [ ] Some Computer Science and Applied Maths chapters are groupings of CBSE topics.
- [ ] Class 9 language marks follow the R1 scheme. R2 differs.
- [ ] No checklist stored yet: `11-027`, `11-241`, `12-241`, `11-028`, `12-028`, `9-041`.
- [ ] `11-065`, `11-802` and `11-843`: the length of the written paper is not in the 2026-27 syllabus, so it is empty.
- [ ] `9-402`, `10-402`, `10-417`, `11-802`, `12-802` and `12-843`: CBSE has not posted 2026-27 sample papers for skill subjects. The links go to 2025-26 and say so.
- [ ] `9-417` and `11-843`: no sample paper. CBSE lists one for Class 9 AI, but the file is missing on its site.
- [ ] `10-417` and `12-843`: some units are tested only in the practical, so they have no written marks. The syllabus shows "–" for them.
- [ ] Some IT, AI, Computer Applications and Informatics Practices chapters are groupings of CBSE topics.
- [ ] Sample-paper sections are stored only for subjects with a `blueprint`. Others say "not available yet".

## Feature checklist

Phase shows when each was planned. Ticked means built and tested.

### Today

- [x] (1) Stats, greeting, shortcuts, countdown, three suggestions with reasons
- [x] (1) Exam timetable with editable dates
- [x] (1) Week planner: add, edit, tick, drag, move by touch or keyboard, start the timer from a task
- [x] (1) Plan a day or week from a daily target, weak subjects get more time, unfinished tasks carry over
- [x] (1) Weekly stats and time per subject
- [x] Another target, or rest, on Saturday and Sunday
- [x] Chapters to revise again, after 7, 14, 21 and 30 days
- [x] A finished task ticks its chapter
- [x] Study time added by hand
- [x] Printed timetable and week
- [x] Exam dates and the week plan as a calendar file
- [x] Night-before list: weak chapters, mistakes and due questions
- [x] Progress picture to share, with no personal details
- [x] (1) Timer: 15/3, 25/5, 45/10, 60/10, custom, Space shortcut, logs to a chapter

### Syllabus

- [x] (1) Marks Map with list view
- [x] (1) Study, PYQs and Revision ticks, all done, confidence
- [x] (1) Add, rename and remove chapters, units and subjects. Paste a syllabus. Restore the original.
- [x] (1) Project, practical and viva checklists with due dates
- [x] (2) Cards, including the student's own
- [x] Going through cards, with dates, and pasting many at once
- [x] One sheet for each chapter: steps, notes, mistakes, cards

### Practice

- [x] (2) Generators for Maths 9 to 12, Physics 11 and 12, Chemistry 11 and 12, Science 10, Accountancy and Economics
- [x] Board papers and marking schemes, 2024 to 2026, for every Class 10 and 12 subject
- [x] Sitting an official paper against the clock, with marks saved
- [x] Review page in the preview build, and `reviews/` files that the build reads
- [x] (2) Practice, chapter test, by section, exact totals, four difficulties
- [x] (2) Copy, print, answer key, marking yourself by steps
- [x] (3) Challenge links and timed mode
- [ ] (4) Full whole paper: built, waiting for reviewed case studies
- [ ] (4) More subjects, each with a named reviewer

### Progress

- [x] Overview: pace for each subject, days studied, focus time by week
- [x] (2) Mistake log, mark-leak tracker, revision after 1, 3, 7 and 21 days
- [x] (2) Mock marks in named groups, averages
- [x] (1) Marks calculator, backup and restore
- [x] (3) Second-exam planner

### Everywhere

- [x] (1) Command palette, theme studio, low-power mode, saved indicator, offline, installable
- [ ] (1) Try the 3D road and full-screen drive on real, cheaper Android phones: smoothness and battery
- [ ] Try on a real phone: "Send it to myself" under Backup, and that the screen stays on during a drive. The tests use a stand-in for the first and do not cover the second.
- [ ] Add the 15 minutes of reading time to the paper clock, once it is checked in a CBSE document.
- [ ] (3) Class 9 and 11 refresh for the next session, April 2027

## Sharing

- The link preview tags in `index.html` use `https://pariksha-path.parassharma.com`, the same address as `deploy/nginx.conf`, `SITE` in `scripts/vite-pages.js` and `public/robots.txt`. Change all of them if the site goes somewhere else, or the preview image will not show.
- [x] A plain page per class and subject, with a sitemap
- [ ] Add the site to Google Search Console and Bing Webmaster Tools, with the sitemap
