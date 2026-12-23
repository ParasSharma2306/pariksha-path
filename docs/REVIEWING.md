# How to check questions

You know the subject. You do not need to code or to make an account.

Students cannot see a question until a person has checked it. A computer has already worked out every answer a second way. It cannot tell if a question is clear, fair, or in the syllabus. You can.

**Time:** about 20 minutes for one question set of 12 samples. Cards take a few seconds each.

## Steps

1. Open the review link you were given.
2. Type a public username, such as your Reddit name. It will be shown in the project. Do not use your full name if you do not want it public.
3. Pick your class, then a question set or a subject’s cards.
4. **Work the question out yourself first.** Then press "Show the answer".
5. Compare. Look at:
   - **The words.** Can it be read in only one way? Is anything missing?
   - **The answer**, with its unit.
   - **The steps and marks.** Would you give marks like this in a board exam?
   - **The syllabus.** Is it in the 2026-27 syllabus for this class? The link is on the last page.
   - **The wrong options**, for one-mark questions. Each must be clearly wrong.
6. Press "It is right", or "Something is wrong" and say what. A short note is enough.
7. At the end, press "Download my review file" and send the file to the person who asked you.

You can stop and come back. Your work stays in that browser.

If you are not sure, report it. A question that waits is better than a wrong one.

## For the owner

1. Make the preview build with `npm run build:preview` and host the folder `dist-preview` at an address that is not linked from the public site. It tells search engines not to list it. To review on your own computer instead, run `SHOW_UNREVIEWED=1 npm run dev` and open `/review`.
2. Put each file you receive in `reviews/`. Look at who sent it, and check that the work is real.
3. Run `npm run check`. It lists every report.
4. Commit the file and build. Approved question sets appear with one reviewer, and cards with two. Anything reported stays hidden until you change it.

## A post for Reddit

Replace the part in square brackets, and check the subreddit’s rules about links first.

> **Can you check 12 questions? I need teachers, tutors or toppers for a free CBSE site**
>
> I made Pariksha Path, a free study tracker for CBSE Classes 9 to 12. No account, no ads, works offline. It is not affiliated with CBSE.
>
> It can also make practice questions with step marks. I am not showing them to students until a real person has checked them. That is where I need help.
>
> **What you do:** open the link, pick your class and subject, work out 12 questions, and say if each one is right. It takes about 20 minutes. At the end you download a small file and send it to me. No sign-up.
>
> **Needed most:** Maths 9 to 12, Physics 11 and 12, Chemistry 11 and 12, Science 10, Accountancy and Economics.
>
> **Link:** [review link]
>
> If something is wrong, please tell me. That helps as much as an approval.
