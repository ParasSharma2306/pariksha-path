import { useEffect, useRef, useState } from 'react'
import { askAI, OFFER_OTHER, PROBLEMS } from '../ai/call'
import { CONSENT, countOne, deleteKey, forgetAI, keyOf, saveKey, setAdult, use, useAI, usedToday } from '../ai/keys'
import { ACTIONS, copyText, LIMITS, missing } from '../ai/prompts'
import { allowed, answersFor, provider, PROVIDERS, TYPICAL } from '../ai/providers'
import { nice } from '../engine/dates'
import { CannotSee, useSight } from './see'
import AnswerPhoto from './answer-photo'
import { useBusy } from '../app/busy'
import { setNav, still, useBack, useNav } from '../app/nav'
import { Dialog, Field, NumberInput } from '../ui/kit'
import { copyForAI } from './ai-buttons'
import Tutorial, { TutorialList, useTutorials } from './tutorial'
import { REPO } from './question'

const Out = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
)
/** A public report. It names the provider and the task only, and the student decides what else to write. */
const reportUrl = (p, action) =>
  `${REPO}/issues/new?${new URLSearchParams({ title: 'Bad AI answer', labels: 'ai-answer', body: `**Provider:** ${p.company}, ${p.model}\n**Task:** ${action}\n\n**What was wrong?**\n\n\nThis page is public. Do not write your name, your school or your API key.\n` })}`

export default function AI() {
  const start = useNav().ai ?? {},
    [view, setView] = useState(start.view ?? 'ask'),
    [lesson, setLesson] = useState(null),
    [said, setSaid] = useState(null),
    box = useRef(null)
  const endLesson = () => {
    setLesson(null)
    requestAnimationFrame(() => box.current?.querySelector('.tuts')?.scrollIntoView({ block: 'center' }))
  }
  useBusy('ai')
  useBack(view === 'setup' && start.view !== 'setup', () => setView('ask'))
  useBack(!!lesson, endLesson)
  useEffect(() => {
    if (!said) return
    const t = setTimeout(() => setSaid(null), 4500)
    return () => clearTimeout(t)
  }, [said])
  const say = (text) => setSaid({ text }),
    title = lesson
      ? `${lesson.p.name}: ${lesson.list.find(([id]) => id === lesson.id)[1].title}`
      : view === 'setup'
        ? 'Set up AI help'
        : 'AI help'
  // What is not on top stays in place, so nothing typed is lost.
  return (
    <Dialog wide={lesson ? 'full' : true} title={title} onClose={() => setNav({ dialog: null, ai: null })}>
      <div ref={box}>
        <div hidden={view !== 'ask'}>
          <Ask start={start} say={say} onSetup={() => setView('setup')} />
        </div>
        {view === 'setup' && (
          <div hidden={!!lesson}>
            <Setup
              say={say}
              onLesson={setLesson}
              back={start.back ? 'Back to the test' : 'Back to the question'}
              onDone={() => (start.back ? setNav({ dialog: null, ai: null }) : setView('ask'))}
            />
          </div>
        )}
        {lesson && (
          <Tutorial key={lesson.id} {...lesson} onOpen={(id) => setLesson({ ...lesson, id })} onBack={endLesson} />
        )}
      </div>
      <p className="say" role="status">
        {said?.text}
      </p>
    </Dialog>
  )
}

const CHOICES = ACTIONS.flatMap((a) =>
  a.id === 'mark'
    ? [a, { id: 'photo', label: 'Mark from a photo', hint: 'Take a photo of your answer on paper.' }]
    : [a],
)
function Ask({ start, say, onSetup }) {
  const ai = useAI(),
    p = ai.using && provider(ai.using)
  const sight = useSight(),
    [choice, setChoice] = useState(start.action ?? 'explain'),
    // A photo is read first. Then it is marked like any other answer.
    [shots, setShots] = useState(null),
    photo = choice === 'photo',
    action = photo ? 'mark' : choice,
    [ask, setAsk] = useState({ question: '', answer: '', marks: null, scheme: '', ...start.ask }),
    [reply, setReply] = useState(null),
    [tried, setTried] = useState(false)
  const busy = useRef(null),
    out = useRef(null)
  useEffect(() => () => busy.current?.abort(), [])
  const set = (x) => setAsk({ ...ask, ...x })
  // A marking scheme belongs to the question it came with, so it goes when the question is changed.
  const change = (question) => set({ question, scheme: '', topic: false })
  const stop = photo && !shots ? 'Read your photo first.' : missing(action, ask)

  const send = async () => {
    setTried(true)
    if (stop) return
    const c = new AbortController()
    busy.current = c
    setReply({ wait: true })
    const got = await askAI(p, keyOf(p.id), action, ask, {
      signal: c.signal,
      images: photo && !sight.why ? shots?.drawn : undefined,
    })
    if (got.problem !== 'offline') countOne()
    if (busy.current !== c) return
    busy.current = null
    setReply(got.problem === 'stopped' ? null : { ...got, p, action })
    requestAnimationFrame(() => out.current?.scrollIntoView({ block: 'nearest' }))
  }
  const copy = () => {
    setTried(true)
    if (!stop) void copyForAI(action, ask, say)
  }
  return (
    <form
      className="stack ai"
      onSubmit={(e) => {
        e.preventDefault()
        if (p) void send()
        else copy()
      }}
    >
      <Field label="Question">
        <textarea
          rows={4}
          maxLength={LIMITS.question}
          value={ask.question}
          onChange={(e) => change(e.target.value)}
          placeholder="Type or paste one question"
        />
      </Field>
      <fieldset className="choices">
        <legend>What do you need?</legend>
        {CHOICES.map((a) => (
          <label key={a.id}>
            <input type="radio" name="ai-action" checked={choice === a.id} onChange={() => setChoice(a.id)} />
            <span>
              {a.label}
              <small>{a.hint}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {photo &&
        (sight.why ? (
          <CannotSee sight={sight} label="Take a photo" onFix={onSetup} />
        ) : (
          <AnswerPhoto
            p={p}
            onSetup={onSetup}
            onRead={(text, drawn) => {
              setShots({ drawn })
              set({ answer: text.slice(0, LIMITS.answer) })
            }}
          />
        ))}
      {action !== 'explain' && (!photo || shots) && (
        <Field
          label="Your answer"
          hint={
            photo
              ? 'This was read from your photo. Fix any word that was copied wrongly.'
              : action === 'mistake'
                ? 'You can leave this empty. Then you get the usual mistakes.'
                : undefined
          }
        >
          <textarea
            rows={4}
            maxLength={LIMITS.answer}
            value={ask.answer}
            onChange={(e) => set({ answer: e.target.value })}
          />
        </Field>
      )}
      {action === 'mark' && (
        <Field label="Marks for this question">
          <NumberInput
            label="Marks for this question"
            min={1}
            max={20}
            value={ask.marks}
            onChange={(marks) => set({ marks })}
          />
        </Field>
      )}
      {tried && stop && <p role="alert">{stop}</p>}
      <div className="row">
        {p && (
          <button className="main" disabled={!!reply?.wait}>
            Ask {p.name}
          </button>
        )}
        <button type={p ? 'button' : 'submit'} className={p ? '' : 'main'} onClick={p ? copy : undefined}>
          Copy for AI
        </button>
      </div>
      <details>
        <summary>See exactly what is {p ? 'sent' : 'copied'}</summary>
        {photo && p && (
          <p>
            First your photo, to read it.{' '}
            {shots?.drawn?.length > 0 && 'Then your photo again, for the drawing, with this:'}
          </p>
        )}
        <pre className="sent">{copyText(action, ask)}</pre>
      </details>
      <div aria-live="polite" ref={out}>
        {reply?.wait && (
          <div className="reply row between">
            <p>{p?.name} is working on it</p>
            <button type="button" onClick={() => busy.current?.abort()}>
              Stop
            </button>
          </div>
        )}
        {reply?.text && (
          <article className="reply">
            <p className="unsure">
              <b>AI can be wrong.</b> Check it against your textbook or ask your teacher.
            </p>
            <div className="said">{reply.text}</div>
            {reply.cut && <p>The answer was cut off because it got too long.</p>}
            <small>
              {reply.p.company}, {reply.p.model}. <Out href={reportUrl(reply.p, reply.action)}>Report a bad answer</Out>
            </small>
          </article>
        )}
        {reply?.problem && (
          <div className="notice bad">
            <p>
              <b>No answer.</b> {PROBLEMS[reply.problem]}
            </p>
            {OFFER_OTHER.includes(reply.problem) && (
              <div className="row">
                <button type="button" onClick={copy}>
                  Copy for AI
                </button>
                <button type="button" onClick={onSetup}>
                  Use another provider
                </button>
              </div>
            )}
            {['key', 'workspace'].includes(reply.problem) && (
              <button type="button" onClick={onSetup}>
                Change the key
              </button>
            )}
          </div>
        )}
      </div>
      {p ? (
        <div className="row between ai-foot">
          <small>
            {p.name}: {usedToday(ai)} {usedToday(ai) === 1 ? 'request' : 'requests'} today from this device
          </small>
          <button type="button" className="ghost" onClick={onSetup}>
            Key and provider
          </button>
        </div>
      ) : (
        <div className="ai-foot">
          <p>
            Copy for AI is free and needs no key. Paste the text into any AI app you are allowed to use. To get answers
            here instead, you can use your own API key.
          </p>
          <button type="button" onClick={onSetup}>
            Set up a key
          </button>
        </div>
      )}
    </form>
  )
}

function Setup({ say, onLesson, onDone, back }) {
  const ai = useAI(),
    shown = PROVIDERS.filter((p) => allowed(p, ai.adult)),
    // Nothing is chosen for the student. A key they already use is shown again.
    [pick, setPick] = useState(ai.using),
    p = shown.find((x) => x.id === pick)
  const top = useRef(null)
  const choose = (id) => {
    setPick(id)
    requestAnimationFrame(() =>
      top.current
        ?.querySelector('.key-form')
        ?.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' }),
    )
  }
  useEffect(() => {
    top.current?.closest('dialog')?.scrollTo(0, 0)
  }, [])
  return (
    <div className="stack ai" ref={top}>
      <fieldset className="choices">
        <legend>How old are you?</legend>
        <p>AI companies have age rules. Your answer stays on this device.</p>
        {[
          [true, 'I am 18 or older'],
          [false, 'I’m under 18'],
        ].map(([adult, text]) => (
          <label key={text}>
            <input type="radio" name="ai-age" checked={ai.adult === adult} onChange={() => setAdult(adult)} />
            <span>{text}</span>
          </label>
        ))}
      </fieldset>
      {ai.adult !== null && (
        <>
          <section className="stack">
            <h3>Choose a company</h3>
            <p>
              You need your own API key. You pay the company, never us.{' '}
              <b>{ai.adult ? 'Claude Pro and ChatGPT Plus do' : 'ChatGPT Plus does'} not include API use.</b>
              {ai.adult === false && ' Companies that only allow adults are not shown.'}
            </p>
            <Group title="Paid" list={shown.filter((x) => !x.free)} pick={p} onPick={choose} keys={ai.keys} />
            {shown.some((x) => x.free) ? (
              <Group title="Free options" list={shown.filter((x) => x.free)} pick={p} onPick={choose} keys={ai.keys} />
            ) : (
              <p className="notice">No free option allows your age. Copy for AI is always free and needs no key.</p>
            )}
            <Prices list={shown} />
          </section>
          {p && <KeyForm key={p.id} p={p} saved={ai.keys[p.id]} say={say} onLesson={onLesson} onDone={onDone} />}
          <button
            className="ghost"
            onClick={() => {
              forgetAI()
              setPick(null)
              say('AI settings and keys deleted from this device.')
            }}
          >
            Delete all AI settings and keys
          </button>
        </>
      )}
      <button onClick={onDone}>{back}</button>
    </div>
  )
}
const Group = ({ title, list, pick, onPick, keys }) => (
  <div className="providers" role="group" aria-label={title}>
    <h4>{title}</h4>
    {list.map((x) => (
      <button key={x.id} aria-pressed={x === pick} onClick={() => onPick(x.id)}>
        <b>{x.name}</b>
        <small>by {x.company}</small>
        {x.recommended && <small className="good">Recommended: good quality for the price</small>}
        {keys[x.id] && <small className="good">Key saved</small>}
      </button>
    ))}
  </div>
)
const money = (n) => `$${n.toFixed(2)}`
const Prices = ({ list }) => (
  <details className="prices" open>
    <summary>Prices</summary>
    <div className="scroll" tabIndex={0} role="region" aria-label="Prices">
      <table>
        <thead>
          <tr>
            <th scope="col">Company and model</th>
            <th scope="col">In / out</th>
            <th scope="col">Answers for $5</th>
            <th scope="col">Free</th>
          </tr>
        </thead>
        <tbody>
          {list.map((p) => (
            <tr key={p.id}>
              <th scope="row">
                {p.name}
                <small>{p.model}</small>
              </th>
              <td>
                <Out href={p.links.price}>
                  {money(p.price.input)} / {money(p.price.output)}
                </Out>
              </td>
              <td>about {answersFor(p).toLocaleString('en-IN')}</td>
              <td>{p.free ? p.free.short : 'None found'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <small>
      Prices are for 1 million tokens. Answers are an estimate, with about {TYPICAL.input} tokens in and{' '}
      {TYPICAL.output} out. Taxes and bank fees are extra. Checked on{' '}
      {nice(list[0].checked, { day: 'numeric', month: 'long', year: 'numeric' })}. Prices can change, so check the
      company’s page.
    </small>
  </details>
)

function KeyForm({ p, saved, say, onLesson, onDone }) {
  const list = useTutorials(p)
  const [key, setKey] = useState(''),
    [agree, setAgree] = useState(false)
  const pays =
    p.minimum === null
      ? 'You buy credit first. The Billing page shows the smallest amount.'
      : p.minimum
        ? `Paid use starts with at least $${p.minimum} of credit.`
        : 'Paid use is billed after you use it.'
  return (
    <section className="stack key-form" aria-label={`${p.name} key`}>
      <h3>{p.name}</h3>
      <p>
        Age rule: {p.age}. <Out href={p.links.age}>Read the rule</Out>
      </p>
      <p>{pays} Set a low spending limit on their site too, in case someone else gets your key.</p>
      {p.free && (
        <p>
          {p.free.text} <Out href={p.free.where}>See the limits</Out>
        </p>
      )}
      {p.warning && <p className="notice">{p.warning}</p>}
      <TutorialList p={p} list={list} onOpen={(id) => onLesson({ id, p, list })} />
      {saved ? (
        <>
          <p>
            A key is saved on this device. It ends in <code>{saved.slice(-4)}</code>.
          </p>
          <div className="row">
            <button
              className="main"
              onClick={() => {
                use(p.id)
                onDone()
              }}
            >
              Use {p.name}
            </button>
            <button
              onClick={() => {
                deleteKey(p.id)
                say('Key deleted from this device.')
              }}
            >
              Delete this key
            </button>
          </div>
          <small>
            Deleting it here does not cancel it. To do that, delete it on the{' '}
            <Out href={p.links.keys}>{p.company} keys page</Out> too.
          </small>
        </>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (!agree || !key.trim()) return
            const kept = saveKey(p.id, key)
            setKey('')
            say(
              kept
                ? 'Key saved on this device.'
                : 'This browser is not saving data. The key works until you close the page.',
            )
            onDone()
          }}
        >
          <label className="tick-row">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>{CONSENT}</span>
          </label>
          <Field
            label={`${p.company} API key`}
            hint="Saved only in this browser. Anyone who can use this browser could use it, so do not save it on a shared computer."
          >
            <input
              type="password"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              data-1p-ignore
              data-lpignore="true"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </Field>
          <button className="main" disabled={!agree || !key.trim()}>
            Save key
          </button>
        </form>
      )}
    </section>
  )
}
