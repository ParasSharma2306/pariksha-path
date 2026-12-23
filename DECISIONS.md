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
