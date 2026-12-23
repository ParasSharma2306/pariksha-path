/**
 * Stands in for an AI model in the tests of AI tests. It reads the prompt it is given and really does the sums,
 * so a question that leaks its key, loses its options or mixes up numbers makes a test fail.
 */
const kindOf = (schema) => {
  const [list] = Object.keys(schema.properties),
    item = Object.keys(schema.properties[list].items.properties)
  if (list === 'questions')
    return item.includes('wrong1') ? 'make-mcq' : item.includes('chapter') ? 'make-written' : 'plan'
  if (list === 'answers') return item.includes('pick') ? 'solve-mcq' : 'solve-written'
  if (list === 'pages') {
    const part = Object.keys(schema.properties.pages.items.properties.parts.items.properties)
    return part.includes('points') ? 'scheme' : part.includes('marks') ? 'paper' : 'read'
  }
  return item.includes('same') ? 'compare' : 'mark'
}
const sumIn = (s) => {
  const m = /(\d+) \+ (\d+)/.exec(s)
  return Number(m[1]) + Number(m[2])
}
const inTag = (tag, s) => [...s.matchAll(new RegExp(`<${tag}>\\n([\\s\\S]*?)\\n</${tag}>`, 'g'))].map((m) => m[1])

/** `twist(kind, reply, text, call)` may change or replace a reply, or return { problem }. */
export function fakeModel({ twist = (_, r) => r, pages = [], paper = [], scheme = [] } = {}) {
  let seed = 10,
    call = 0
  const calls = []
  const reply = {
    'make-mcq': (text) => ({
      questions: wanted(text).map(({ number, chapter }) => {
        const a = seed++
        return {
          number,
          chapter,
          question: `What is ${a} + 7 when both are counted in ${chapter}?`,
          working: `${a} + 7 = ${a + 7}`,
          correct: `${a + 7}`,
          wrong1: `${a + 8}`,
          wrong2: `${a + 6}`,
          wrong3: `${a - 7}`,
        }
      }),
    }),
    'make-written': (text) => ({
      questions: wanted(text).map(({ number, chapter, marks }) => {
        const a = seed++
        return {
          number,
          chapter,
          question: `Work out ${a} + 9 and explain each step in ${chapter}.`,
          answer: `Write ${a} and 9 one below the other. Add them. The sum is ${a + 9}.`,
          // Long answers have no single number, so they take the comparing step.
          final: marks === 5 ? '' : `${a + 9}`,
          points: [
            { text: `States the sum ${a + 9}`, marks: 1, diagram: false },
            { text: 'Shows the steps of the addition', marks: marks - 1, diagram: false },
          ],
        }
      }),
    }),
    'solve-mcq': (text) => ({
      answers: asked(text).map(({ number, body }) => {
        const right = String(sumIn(body)),
          pick = [...body.matchAll(/^([A-D])\) (.*)$/gm)].find((m) => m[2] === right)
        return { number, working: `It is ${right}`, pick: pick?.[1] ?? 'none', problem: 'none' }
      }),
    }),
    'solve-written': (text) => ({
      answers: asked(text).map(({ number, body }) => ({
        number,
        answer: `Adding gives ${sumIn(body)}`,
        final: String(sumIn(body)),
        problem: 'none',
      })),
    }),
    compare: (text) => ({
      results: text
        .split(/^Number /m)
        .slice(1)
        .map((x) => ({
          number: parseInt(x, 10),
          reason: 'Same sum',
          same: inTag('solution', x)[0].includes(String(sumIn(inTag('question', x)[0]))),
        })),
    }),
    // Gives each point its marks if the answer has the sum, or at least three words, and quotes the answer.
    mark: (text) => ({
      results: text
        .split(/^Number (?=\d+, \d+ marks)/m)
        .slice(1)
        .map((x) => {
          const answer = inTag('student_answer', x)[0],
            right = answer.includes(String(sumIn(inTag('question', x)[0])))
          return {
            number: parseInt(x, 10),
            points: inTag('marking_points', x)[0]
              .split('\n')
              .map((line, i) => ({
                point: i + 1,
                quote: right ? answer : '',
                reason: right ? 'You wrote this.' : 'This is not in your answer.',
                marks: right ? Number(/\[([\d.]+)\]$/.exec(line)[1]) : 0,
              })),
            missing: right ? '' : 'You did not reach the sum.',
          }
        }),
    }),
    read: (text) => ({ pages: seen(text, pages) }),
    paper: (text) => ({ pages: seen(text, paper).map((p) => ({ rules: '', ...p })) }),
    scheme: (text) => ({ pages: seen(text, scheme) }),
    plan: (text) => ({
      questions: asked(text).map(({ number, body }) => ({
        number,
        answer: `The sum is ${sumIn(body)}.`,
        points: [
          { text: `States the sum ${sumIn(body)}`, marks: Number(/\. (\d+) marks/.exec(body)[1]), diagram: false },
        ],
      })),
    }),
  }
  const answer = (job) => {
    const kind = kindOf(job.schema),
      n = calls.filter((c) => c.kind === kind).length
    calls.push({ kind, text: job.text, images: job.images ?? [], system: job.system })
    return twist(kind, reply[kind](job.text), job.text, n, ++call)
  }
  return {
    calls,
    answer,
    /** In the place of `askJSON`. */
    ask: async (job) => {
      const data = answer(job)
      return data?.problem ? data : { data, used: { input: 100, output: 100 } }
    },
  }
}
/** The pages the prompt asks for, by number. */
const seen = (text, pages) =>
  [.../Copy out pages? ([\d, and]+)/.exec(text)[1].matchAll(/\d+/g)].map((m) => ({
    page: Number(m[0]),
    readable: true,
    parts: [],
    ...pages[m[0] - 1],
  }))
const wanted = (text) =>
  inTag('wanted', text)[0]
    .split('\n')
    .map((l) => /^(\d+)\. chapter (c\d+), (\d+) marks?, \w+$/.exec(l))
    .map((m) => ({ number: Number(m[1]), chapter: m[2], marks: Number(m[3]) }))
const asked = (text) =>
  inTag('question', text).map((body) => ({ number: Number(/^Number (\d+)\./.exec(body)[1]), body }))

/** A job, read back from the body of a request to any of the four companies. */
export function jobFrom(id, body) {
  const b = JSON.parse(body)
  if (id === 'anthropic') {
    const c = b.messages[0].content
    return {
      system: b.system,
      schema: b.output_config.format?.schema,
      text: typeof c === 'string' ? c : c.at(-1).text,
      images: typeof c === 'string' ? [] : c.filter((x) => x.source).map((x) => x.source.data),
    }
  }
  if (id === 'openai') {
    const c = typeof b.input === 'string' ? null : b.input[0].content
    return {
      system: b.instructions,
      schema: b.text?.format.schema,
      text: c ? c.at(-1).text : b.input,
      images: c ? c.filter((x) => x.type !== 'input_text').map((x) => (x.image_url ?? x.file_data).split(',')[1]) : [],
    }
  }
  if (id === 'google') {
    const c = b.contents[0].parts
    return {
      system: b.systemInstruction.parts[0].text,
      schema: b.generationConfig.responseFormat?.text.schema,
      text: c.at(-1).text,
      images: c.filter((x) => x.inlineData).map((x) => x.inlineData.data),
    }
  }
  return {
    system: b.messages[0].content,
    schema: b.response_format?.json_schema.schema,
    text: b.messages[1].content,
    images: [],
  }
}
