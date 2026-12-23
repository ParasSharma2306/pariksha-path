import { EXAM_SOURCE } from '../app/data'
import { go } from '../app/nav'
import { REPO } from './question'

export default function About() {
  return (
    <article className="prose">
      <p>
        <b>Unofficial. Not affiliated with CBSE or NCERT.</b>
      </p>
      <p>
        A free study tracker for CBSE Classes 9 to 12, asked for by students on Reddit. It shows where your next marks
        are.
      </p>
      <h2>Your data</h2>
      <p>
        Your subjects, ticks, notes, cards, marks and tasks are saved only on this device. There is no account and no
        server that receives them. If you clear this site’s data, they are gone unless you have a backup.
      </p>
      <p>
        Anonymous usage statistics are collected with Umami, on a server run by the maker of this site. They cover
        things like which of the four tabs was opened, the type of device and the country. Your subjects, marks and
        study data are never sent. The app works the same if you block it. The syllabus pages at /cbse are ordinary web
        pages, so a visit to one is counted with its address.
      </p>
      <h2>AI help</h2>
      <p>
        AI help is optional and off until you set it up. “Copy for AI” only copies text on your device. Nothing is sent.
      </p>
      <p>
        If you add your own API key, your question, its marks, the marking scheme and your answer go straight from your
        browser to the company you chose. Your name and progress are never sent, and we never see any of it. That
        company’s own privacy rules apply. On Google’s free plan, Google may use what you send to improve its products,
        and people may read it.
      </p>
      <p>
        Your key is saved only in this browser, apart from your study data. It is never put in a backup, a challenge
        link, an address or the usage statistics. You can delete it with one tap in Theme and settings, AI help. Your
        answer about your age and today’s number of requests are kept there too.
      </p>
      <p>
        If you make a test with AI, the class, subject, chapter names and your choices for that test are sent too. When
        you ask for marks, the written questions, their marking points and your answers are sent. Multiple choice is
        marked on this device. Nobody reviews those questions. They are marked “AI generated, not reviewed” and are kept
        apart from the questions people have checked. The marks are an estimate.
      </p>
      <p>
        If you add photos or PDFs of your answers, a question paper or a marking scheme, they are sent to the company
        you chose to be read. An answer with a drawing is sent with its photo again to be marked. Hidden details in
        photos, such as the place and the phone, are removed first. A PDF is sent as it is. Crop out your name, roll
        number and school yourself. Photos and PDFs are kept on this device only, are never in a backup, and are deleted
        when you get your marks. The company may keep what it was sent, under its own rules.
      </p>
      <p>AI answers can be wrong. Check them against your textbook or ask your teacher.</p>
      <h2>Where the facts come from</h2>
      <p>
        Chapters and marks come from the CBSE curriculum for 2026-27, linked under each subject. Exam dates come from
        the{' '}
        {EXAM_SOURCE.url ? (
          <a href={EXAM_SOURCE.url} target="_blank" rel="noreferrer">
            CBSE date sheet for 2027
          </a>
        ) : (
          'CBSE date sheet for 2027'
        )}
        . Always check your admit card and the CBSE website, because dates can change.
      </p>
      <h2>Questions</h2>
      <p>
        Number questions are made by small programs and tested thousands of times. A named person checks each set before
        it appears here. Written questions and cards need two people. Until then you will see “not available yet”.
      </p>
      <h2>Help out</h2>
      <p>
        The code is open under the MIT licence. You can check a question set, add a subject or report a mistake on{' '}
        <a href={REPO} target="_blank" rel="noreferrer">
          GitHub
        </a>
        .
      </p>
      <button className="main" onClick={() => go('today')}>
        Back to the app
      </button>
    </article>
  )
}
