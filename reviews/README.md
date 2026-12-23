# Reviews

One file for each person who checked questions or cards. The file comes from the review page. See [docs/REVIEWING.md](../docs/REVIEWING.md).

To use a file: put it here, run `npm run check`, and commit it. The next build does the rest:

- A question set is shown after **one** person approves it.
- A card or a written question is shown after **two** people approve it.
- Anything with a report stays hidden, whoever approved it.

An approval counts only for what that person saw. If you fix a card or raise the version of a question set, old approvals and old reports stop counting and it needs a new check. If a report turns out to be wrong, delete that report from the file.

Only add files from people you trust to have done the work, and never write one for someone else.
