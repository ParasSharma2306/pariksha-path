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
        Your subjects, ticks, marks and tasks are saved only on this device. There is no account and no server that
        receives them. If you clear this site’s data, they are gone unless you have a backup.
      </p>
      <p>
        Anonymous usage statistics are collected with Umami, on a server run by the maker of this site. They cover
        things like which of the four tabs was opened, the type of device and the country. Your subjects, marks and
        study data are never sent. The app works the same if you block it.
      </p>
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
