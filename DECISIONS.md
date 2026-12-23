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
