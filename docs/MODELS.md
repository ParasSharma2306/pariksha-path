# The three AI models: a factsheet

[Pariksha Path](https://pariksha-path.parassharma.com) works fully without AI. If a student wants AI help, they bring their own API key from one of three companies. This page says which models the app uses, what each one costs and allows, and why these three were chosen.

Facts were read on each company's own pages on **23 December 2026**. Every table links to its source. Prices and rules change, so check the company's page before you pay.

- [In one minute](#in-one-minute)
- [Which one should I use?](#which-one-should-i-use)
- [Gemini 3.1 Flash-Lite](#gemini-31-flash-lite-recommended)
- [Claude Haiku 5.5](#claude-haiku-55)
- [GPT-6 Luna](#gpt-6-luna)
- [Why these three](#why-these-three)
- [What typical jobs cost](#what-typical-jobs-cost)
- [What we do not know](#what-we-do-not-know)
- [Changing a model](#changing-a-model)

## In one minute

|                               | **Gemini** (recommended)  | **Claude**         | **ChatGPT**                                            |
| ----------------------------- | ------------------------- | ------------------ | ------------------------------------------------------ |
| Company                       | Google                    | Anthropic          | OpenAI                                                 |
| Model                         | `gemini-3.1-flash-lite`   | `claude-haiku-5-5` | `gpt-6-luna`                                           |
| Free use                      | **Yes, within limits**    | No                 | No                                                     |
| Price in / out, per 1M tokens | $0.25 / $1.50             | $0.10 / $0.50      | $0.10 / $0.50                                          |
| Answers for $5, about         | 4,500                     | 13,000             | 13,000                                                 |
| Smallest payment              | $0, or usually $5 if paid | $5                 | $5                                                     |
| Age                           | 18 or older               | 18 or older        | 13 or older. Under 18, a parent or guardian must agree |
| Trains on what you send       | **Free: yes.** Paid: no   | No                 | No, unless you opt in                                  |
| Reads photos and PDFs         | Yes                       | Yes                | Yes                                                    |

A token is a piece of a word. One answer in the app is about 800 tokens in and 600 out.

## Which one should I use?

- **18 or older, and you do not want to pay:** Gemini. It is the only one of the three with free use.
- **18 or older, and you do not want Google to learn from what you send:** Claude or ChatGPT, or Gemini on its paid plan.
- **Under 18:** ChatGPT, if a parent or guardian agrees. It is the only one of the three whose terms allow it, so it is the only one the app shows you.
- **No key at all:** press **Copy for AI**. It is free, needs no key and sends nothing. Paste the text into any AI app you are allowed to use.

## Gemini 3.1 Flash-Lite (recommended)

| Fact                    | Value                                                                                                                                                                              | Source                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Model code              | `gemini-3.1-flash-lite`, stable                                                                                                                                                    | [Model page](https://aistudio.google.com/docs/models/gemini-3.1-flash-lite) |
| What Google says it is  | "a low-latency, cost-effective multimodal model optimized for high-frequency, lightweight tasks"                                                                                   | Model page                                                                  |
| Released                | 7 May 2026                                                                                                                                                                         | [Deprecations](https://aistudio.google.com/docs/deprecations)               |
| Earliest shutdown       | **7 May 2027.** Google suggests `gemini-3.5-flash-lite` after that                                                                                                                 | Deprecations                                                                |
| Reads                   | Text, images, video, audio, PDF                                                                                                                                                    | Model page                                                                  |
| Most in / out           | 1,048,576 / 65,536 tokens                                                                                                                                                          | Model page                                                                  |
| Knowledge cutoff        | Not stated                                                                                                                                                                         | Model page                                                                  |
| Replies in a fixed form | Yes, with a JSON schema                                                                                                                                                            | Model page                                                                  |
| Thinking levels         | minimal, low, medium, high                                                                                                                                                         | [Thinking](https://aistudio.google.com/docs/thinking)                       |
| Free plan               | Input and output "Free of charge"                                                                                                                                                  | [Pricing](https://aistudio.google.com/docs/pricing)                         |
| Free limits             | Not public. Google shows yours [after you sign in](https://aistudio.google.com/rate-limit). They count per project, not per key, and the daily one resets at midnight Pacific time | [Rate limits](https://aistudio.google.com/docs/rate-limits)                 |
| Paid price              | $0.25 in, $1.50 out, for 1 million tokens                                                                                                                                          | Pricing                                                                     |
| Uses what you send      | Free: yes, and "human reviewers may read" it. Paid: no                                                                                                                             | [Terms](https://aistudio.google.com/docs/terms)                             |
| Keeps what you send     | 55 days, to look for misuse                                                                                                                                                        | [Usage policies](https://aistudio.google.com/docs/usage-policies)           |
| Age                     | "You must be 18 years of age or older to use the APIs."                                                                                                                            | Terms                                                                       |
| Works in India          | Yes                                                                                                                                                                                | [Regions](https://aistudio.google.com/docs/available-regions)               |

**Good at:** costing nothing to start. No card is needed for a free key.

**Watch out for:**

- On the free plan, do not send anything personal. The app says this before you save a key.
- If you pay, it costs about three times as much per answer as the other two.
- The free plan has limits. The app leaves 4.5 seconds between requests, so a long test takes a minute or so more.
- Free use is not allowed in the European Economic Area, Switzerland or the United Kingdom through an app like this one.

## Claude Haiku 5.5

| Fact                    | Value                                                                                          | Source                                                                                                        |
| ----------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Model code              | `claude-haiku-5-5`                                                                             | [Model page](https://platform.claude.com/docs/en/models/haiku-5-5/overview)                                   |
| What Anthropic says     | "For high-volume, latency-sensitive tasks such as classification, extraction, and routing"     | Model page                                                                                                    |
| Released                | 7 October 2026                                                                                 | Model page                                                                                                    |
| Earliest shutdown       | Not sooner than 7 October 2027                                                                 | Model page                                                                                                    |
| Reads                   | Text, images, PDF                                                                              | Model page, [PDF support](https://platform.claude.com/docs/en/build-with-claude/pdf-support)                  |
| Most in / out           | 1 million / 128,000 tokens                                                                     | Model page                                                                                                    |
| Knowledge cutoff        | June 2026                                                                                      | Model page                                                                                                    |
| Replies in a fixed form | Yes, with a JSON schema                                                                        | [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)                |
| Free plan               | "The Claude API has no free tier or self-serve trial"                                          | [Pricing](https://platform.claude.com/docs/en/about-claude/pricing)                                           |
| Price                   | $0.10 in, $0.50 out, for 1 million tokens. Prompts over 100,000 tokens cost five times as much | Pricing                                                                                                       |
| Smallest payment        | $5                                                                                             | Pricing                                                                                                       |
| Uses what you send      | No: "Anthropic may not train models on Customer Content from Services"                         | [Commercial terms](https://www.anthropic.com/legal/commercial-terms)                                          |
| Keeps what you send     | Up to 30 days. Up to 2 years if it is flagged for breaking the rules                           | [Privacy Center](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data) |
| Age                     | "at least 18 years old to create and use a Claude account"                                     | [Age rule](https://support.claude.com/en/articles/13117299-minimum-age-requirement-access-restriction)        |

**Good at:** a low price with no training on what you send.

**Watch out for:** you must pay before you can try it. Claude Pro does not include API use.

## GPT-6 Luna

| Fact                    | Value                                                                                               | Source                                                                                               |
| ----------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Model code              | `gpt-6-luna`                                                                                        | [Model page](https://developers.openai.com/api/docs/models/gpt-6-luna)                               |
| What OpenAI says        | "our most efficient model for focused, high-volume tasks"                                           | Model page                                                                                           |
| Released                | Not stated                                                                                          | Model page                                                                                           |
| Earliest shutdown       | Not stated                                                                                          | Model page                                                                                           |
| Reads                   | Text and images. PDFs go through OpenAI's file input, whose guide does not name this model yet      | Model page                                                                                           |
| Most in / out           | 922,000 / 128,000 tokens                                                                            | Model page                                                                                           |
| Knowledge cutoff        | 18 May 2026                                                                                         | Model page                                                                                           |
| Replies in a fixed form | Yes, with a JSON schema                                                                             | Model page                                                                                           |
| Free plan               | "Not supported"                                                                                     | Model page                                                                                           |
| Price                   | $0.10 in, $0.50 out, for 1 million tokens. Prompts over 272,000 tokens cost more                    | [Pricing](https://developers.openai.com/api/docs/pricing)                                            |
| Smallest payment        | $5                                                                                                  | [Help page](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) |
| Uses what you send      | No, "unless you explicitly opt in"                                                                  | [Your data](https://developers.openai.com/api/docs/guides/your-data)                                 |
| Keeps what you send     | Up to 30 days, to look for misuse. The app also asks OpenAI not to store the reply (`store: false`) | Your data                                                                                            |
| Age                     | Its agreement forbids letting minors use it "without consent from their parent or guardian"         | [Services agreement](https://openai.com/policies/services-agreement/)                                |

**Good at:** the same low price as Claude, and it is the only one of the three that a student under 18 may use.

**Watch out for:** you must pay first, and the card must belong to an adult. ChatGPT Plus does not include API use.

## Why these three

### What the app needs from a model

The jobs are small and fixed: explain one question, mark one answer, write a few questions, copy out a page of handwriting. A model has to meet every point here:

1. **It can be called from a web page.** The app has no server, so the browser talks to the company directly. All three allow this. It was checked on 23 December 2026.
2. **It reads photos and PDFs.** Students write on paper, and "Check my answer sheet" depends on it.
3. **It can reply in a fixed form.** AI tests need JSON that matches a schema, so the app can check every reply.
4. **It is cheap enough for a student.** One answer should cost a small part of a cent.
5. **It can answer with little or no thinking.** This keeps answers quick and short.

### Why Gemini is recommended

It is free, and it is good enough for these jobs. Most students will not pay $5 to try something, and nobody should have to. The other two are cheaper once you pay, but free beats cheap.

"Good enough" is the owner's judgement. It is not a test result: see [what we do not know](#what-we-do-not-know). It also rests on the app not trusting any model blindly:

- each AI-made question is solved a second time without its answer, and replaced if the two do not agree
- the app caps the marks, and gives none for a point unless the model quotes words that are really in the answer
- the student checks what was read from a photo before anything is marked
- every answer says that AI can be wrong

### Why Claude and ChatGPT are still here

- **Claude Haiku 5.5** is for students who want to pay a little and not have their work used for training.
- **GPT-6 Luna** is the only choice for students under 18. Without it, most of the people this app is for would have no key option at all.
- **Two more companies** mean the app still works if one has an outage, raises its price or changes its rules.

### Why not a bigger model?

Each company sells stronger ones. They cost many times more per answer, and the student pays. For example, Claude Sonnet 5.6 costs 20 times as much as Haiku 5.5. For one school question at a time, that is hard to justify.

### Why not another Gemini?

Google has other models with a free plan:

| Model                   | Paid price in / out                                      | Why not                                                                                                                      |
| ----------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `gemini-2.5-flash-lite` | $0.10 in, $0.40 out                                      | Older                                                                                                                        |
| `gemini-3.5-flash-lite` | $0.30 in, $2.50 out                                      | Newer, but costs more for a student who pays. **It is the planned next step**, because Google suggests it as the replacement |
| `gemini-3.8-flash`      | $0.75 in, $3.75 out, and double that from 1 January 2027 | The strongest Flash model, but 3 to 6 times the price. Its free limits are not public, so it could run out sooner            |

The last main board exam in our date sheet is on 9 April 2027, before the earliest shutdown on 7 May 2027. So the model does not have to change in the middle of the exams. The dates of the second Class 10 exam are not out yet, and it could fall after that day. The change is on the list in [TODO.md](../TODO.md).

### Why Groq was removed

The app offered a fourth company, Groq, until 23 December 2026. Its model read only text, so photo answers and "Check my answer sheet" did not work with it, and its free plan allowed 100 requests a day. Gemini is free too and does everything. A Groq key that was saved in a browser is deleted the next time the app opens there. To cancel the key itself, delete it on Groq's site.

## What typical jobs cost

These come from the app's own estimates (`src/ai/estimate.js`), which are on the high side. On Gemini's free plan, all of them cost nothing.

| Job                                       | Requests | Gemini, if paid | Claude  | ChatGPT |
| ----------------------------------------- | -------- | --------------- | ------- | ------- |
| Explain or mark one question              | 1        | $0.0011         | $0.0004 | $0.0004 |
| Make a test, 10 multiple choice questions | 4        | $0.012          | $0.004  | $0.004  |
| Make a test, 10 written questions         | 12       | $0.026          | $0.009  | $0.009  |
| Mark 10 written answers                   | 4        | $0.012          | $0.004  | $0.004  |
| Read 4 photos of answers                  | 2        | $0.006          | $0.003  | $0.003  |

Replacing questions that fail the checks adds more. A run stops at three times the usual number of requests. Taxes and bank fees are extra.

## What we do not know

- **Which one gives the best answers.** `node scripts/compare-ai.mjs` runs the same 20 questions through all three and scores them, but nobody has run it with real keys yet.
- **Google's free limits.** They are not public, so the app cannot say how many answers a day are free.
- **Google's rule about young people.** Its terms say the API must not be used in a site "likely to be accessed by individuals under the age of 18", and that it is not meant "for consumer use". The app shows Gemini only to people who say they are 18 or older, but the rule is about the site and not only the user. Google could object. See [TODO.md](../TODO.md).
- **What a photo costs on GPT-6 Luna.** OpenAI's image guide does not list it yet, so the app uses the number for the model before it.

## Changing a model

1. Update `src/ai/providers.js`: model, prices, limits, links and the `checked` date.
2. Update `src/ai/abilities.js`: batch sizes, spacing and what a photo costs.
3. If it is a new company, add how to talk to it in `src/ai/call.js` and a tutorial in `src/ai/tutorials/`. The security policy picks up the new address by itself.
4. Update this page and the table in the [README](../README.md#the-three-models). A test compares models and prices with the app.
5. Run `node scripts/compare-ai.mjs`, then `npm run check`.
