# Decisions

A short log of choices made while finishing the app, so they can be questioned later. Newest part last.

## Photo answers (December 2026)

- **A paper from outside is a new kind of AI test**, not a separate feature. It uses the same storage, reading, checking and marking, with two extra steps: adding pages, and confirming the questions.
- **Marks are never guessed.** If the paper does not print them, the field is empty and the student has to fill it in.
- **A scheme whose points do not add up** to the question's marks (often because it also lists the "OR" answer) becomes one point worth the full marks. Scaling the points would be inventing marks.
- **Without a scheme** the model writes the marking points in a separate request that does not hold the answer, so the points cannot be bent to fit it. The page says "rougher estimate".
- **PDFs are sent whole**, four pages read per request. Splitting or drawing them would need a PDF library, and the rules say no new ones. Because they cannot be cropped, the app suggests photos if a name is visible.
- **Limits:** 40 pages of each kind and 10 MB for a PDF. The companies allow more, but phones on mobile data do not.
- **In AI help**, a photo is read first and the student sees the text before it is marked. The photo goes again only if it shows a drawing.
- **"Include diagrams" now needs "Write on paper"**, because a drawing cannot be typed.

## Fixes (December 2026)

- **Updates wait for a tap.** The old setting reloaded every open tab as soon as a release was ready. Now nothing reloads by itself. The tabs of one browser tell each other they are busy with a Web Lock, so one tab cannot pull the page from under a test in another.
- **An open AI test counts as busy only while it is on screen or was left open in this visit.** A test started last week does not block updates for ever.
- **Two crash screens:** one for the page, so the tabs keep working, and one for the whole app.
- **The bottom bar is 11 px taller**, so that the auto drives inside it. Before, it stood on top of buttons in the page.
- **Practice:** three things to do, then one line of links per subject. The explanations became one short sentence each.
- **Backup reminder** after three days of work or 15 things done since the last backup, at most once in 7 days. "Not now" lasts three days. This is noted on the device, not in the study data.
- **The browser is asked to keep the data** (`navigator.storage.persist`) from the second day of use, because some browsers show a question.
- **3D road:** measured with our own clock, because GSAP reports a frame longer than half a second as a short one, so the slowest phones were never caught.
- **Measured** on a pretend phone (360x640, 6 times slower, 1.6 Mbit/s, 150 ms delay): first paint 1.3 s, no layout shift, longest task 79 ms, tabs change in 25 to 60 ms. A real cheap phone has not been tried.

## Content and reviews (December 2026)

- **A review is a file in `reviews/`,** not an edit to the code. The person who checked makes it, the owner commits it, and the build counts it. An approval is tied to the exact version or words, so later changes cancel it.
- **A report beats an approval.** One report hides the content until it is changed or the owner removes the report.
- **Three samples at each level,** 12 in all, chosen at random for each reviewer. This keeps the old rule of at least 10 by hand.
- **The review page is only in the preview build,** which also tells search engines to stay away. `check:dist` fails if the page gets into the public build.
- **Twelve new question sets**, only where a second calculation can start from the printed question. Topics were checked against the 2026-27 syllabus. For example, Class 10 segments use only a right angle, because CBSE limits the angles. Standard electrode potentials were left out, because they would be data we had not checked.
- **Fifty-five new cards,** all identities, derivatives and integrals. A test reads the words on the card and compares both sides with numbers, so a wrong sign fails the build. They still need two people.
- **Past papers link to CBSE's own files.** Each of the 171 was opened on 23 December 2026, and the file names inside each ZIP were read. The size is shown because some are over 100 MB. The second board exam and the compartment papers are left out to keep the list short.

## Extras (December 2026)

- **Calendar times have no time zone,** like the times in the app: 10:30 stays 10:30 on the student's clock. Each event keeps the same id, so most calendars update it when the file is added again. Planned tasks are all-day entries, because the planner has no hours.
- **The progress picture** has the share of the syllabus covered, strong chapters, streak, focus hours and, if wanted, each subject. It has no name, class, marks, mistakes or dates. A subject the student added is only "Other subject", because its name could say anything. The student sees the picture before saving it.
- **Night-before list:** Today shows it from two days before a paper, and Exams has it for every subject at any time. It opens chapters that were started first, because one evening is for what you already know, and keeps the others in a closed list.
- **A right answer the night before ends that question.** Before, it was set for the exam day.
- **Tapping the open tab** in the bar goes back to its first view.

## Being found (December 2026)

- **67 plain pages** at `/cbse/` (63 at first): one list, one page per class and one per subject, and later the date sheet and past papers of Classes 10 and 12. They are made at build time from the syllabus data, so they cannot differ from the app. They have no app code, about 3 KB each, and work without JavaScript.
- **They do not load the app.** "Track this syllabus" opens it with the class already chosen (`/#class-12`).
- **The service worker leaves them alone:** it does not store them and does not answer for them. They need a connection.
- **Their security policy is stricter** than the app's: only the statistics script may run. A visit is counted with the page's address, and the About page says so.
- **Dates and marks come with a link** to the CBSE document. Where CBSE's marks are missing or do not add up, the page says so and gives none.
- **`lastmod` in the sitemap** is the day the data was last checked against CBSE, not the day of the build.
- **The preview build has none of this,** because it must not show up in searches.

## Audit (December 2026)

- **How:** a script walked every screen and dialog as ten students (Classes 9 and 10, and four streams each in 11 and 12), at 360x740 and 1366x800, in light and dark. Each had fresh data, or heavy data with very long names. It looked for sideways scrolling, clipped text, small targets, script errors and accessibility faults, also offline. It was repeated until nothing serious was left. Not every mix of student, size and theme was run.
- **Found and fixed:** a long word in a name pushed rows off the screen in about ten places, scores broke over three lines, and a button was stretched across the desktop page. A test now covers long names.
- **A damaged backup is refused** before it replaces good data. The check is loose on purpose: refusing a real backup is worse than one odd entry.
- **Labels on the Marks Map** start with the group's name and not with the marks shown first. A name is what a voice user says and what a screen reader user looks for.

## AI companies (23 December 2026)

- **Gemini is the recommended one,** in place of Claude and ChatGPT. It is the only one with free use, and it is good enough for short, fixed jobs. This is the owner's judgement, made before the comparison was run. It is listed first and is still shown only to adults, as Google's terms say. Under 18, nothing is recommended, because only ChatGPT is allowed.
- **It is called "Gemini" in the app,** not "Google AI Studio", because students know that name. The tutorials still name the site where the key is made.
- **Groq is gone.** Its model read only text, so photos did not work, and Gemini is free too. The code for a model that cannot see went with it. A Groq key saved in a browser is deleted the next time the app opens there.
- **The code for limits by the minute and by the day stays,** although no company uses it now. It is there for Google's free limits, once somebody has read them after signing in.
- **`gemini-3.1-flash-lite` and not a newer one,** because it is stable, costs less than `gemini-3.5-flash-lite` for a student who pays, and stays on at least until 7 May 2027, after the last main exam.
- **Facts about the models are in [docs/MODELS.md](docs/MODELS.md),** with sources. A test compares its models and prices, and those in the README, with the app.

## A study season (23 December 2026)

The app was used as a student eight weeks before the exams would use it. These were the gaps.

- **Two faults first.** "Revised" on the Marks Map took the tick away from a finished chapter, because it used the same switch as the ticks. And finishing a task such as "Study Triangles" did not tick the chapter, so it was suggested again the next day. Now a planned task knows its step. Taking the tick off the task puts the chapter back as it was.
- **A half-loaded list is never shown.** Straight after setup, Today could show only the first subject that had arrived, with a warning that the others had not loaded. Now the chosen subjects are fetched while the student is still on the list, and the page waits for all of them. The warning comes only when a list really could not load.
- **Chapters come back** after 7, 14, 21 and 30 days: half of that if shaky, a third more if sure, and less in the last 60 days. This is our own rule, not CBSE's. A chapter that is due counts as partly forgotten when tasks are suggested, even if every step is ticked. The share covered does not go down, because taking away progress somebody earned would only discourage them.
- **Pace looks at the last two weeks** and at three steps a chapter: Study, PYQs and Revision. It says "On track" only if the finish is not after the exam. A student in the first three days is not judged. Revising the same chapter again is not a new step.
- **Progress opens on the overview.** The mistake log was first before, which told a new student nothing.
- **Backup stands before "2nd exam",** because on a small phone the sixth tab is partly off the screen, and backups matter to everyone.
- **Marks of an official paper are saved as a mock** with the key of the paper (`sample-2026-27`, `board-2025`), so averages, the trend and the planner use them with no extra code. The keys must never change.
- **Reading time before a paper is not in the clock,** because our data does not hold it from a CBSE source.
- **Ready-made cards are never pushed.** Today counts only cards that the student made or has opened, so that a release with hundreds of checked cards does not greet everybody with hundreds of cards due.
- **`::` splits a card, not `=` or `-`,** because formulas are full of those. A tab works too, so two columns of a spreadsheet can be pasted.
- **A sent backup is a `.txt` file,** because browsers do not share `.json` files. The content is the same, and restoring takes both.
- **The printed timetable has no "days left",** because that is wrong the next day.
- **New data needs no new version number.** `notes`, `learn` and `weekendMinutes` get defaults when an older save is opened.
- **Four more public pages:** the full date sheet and all past papers, for Classes 10 and 12. Those are what people search for, and we already had the data with sources.
