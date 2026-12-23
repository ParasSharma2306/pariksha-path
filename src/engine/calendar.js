import { addDays } from './dates'

/**
 * A calendar file (RFC 5545) with exam dates and planned tasks.
 * Times have no time zone, like the times in the app: 10:30 is 10:30 on the student's own clock.
 */
const text = (s) =>
  String(s)
    .replace(/\\/g, '\\\\')
    .replace(/([,;])/g, '\\$1')
    .replace(/\r\n|\r|\n/g, '\\n')
    // Other control characters are not allowed in the file.
    .replace(/\p{Cc}/gu, ' ')
const day = (d) => d.replaceAll('-', '')
/** Lines may be 75 bytes long. A longer one goes on in the next line, after a space. */
function fold(line) {
  const out = [],
    size = (c) => new TextEncoder().encode(c).length
  let part = '',
    used = 0
  for (const c of line) {
    if (used + size(c) > 75) {
      out.push(part)
      part = ' '
      used = 1
    }
    part += c
    used += size(c)
  }
  return [...out, part].join('\r\n')
}
function clock(date, start, more = 0) {
  const [h = 0, m = 0] = start.split(':').map(Number),
    t = h * 60 + m + more,
    two = (n) => String(n).padStart(2, '0')
  return `${day(addDays(date, Math.floor(t / 1440)))}T${two(Math.floor(t / 60) % 24)}${two(t % 60)}00`
}

/** `exams`: [{ id, name, date, start, minutes }]. `tasks`: [{ id, title, date, minutes }]. `now` is a Date. */
export function calendar({ exams = [], tasks = [], now }) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '')
  const event = (id, lines) => [
    'BEGIN:VEVENT',
    `UID:${text(id)}@pariksha-path`,
    `DTSTAMP:${stamp}`,
    ...lines,
    'END:VEVENT',
  ]
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Pariksha Path//Study planner//EN',
      'CALSCALE:GREGORIAN',
      ...exams.flatMap((e) =>
        event(`exam-${e.id}`, [
          `DTSTART:${clock(e.date, e.start)}`,
          `DTEND:${clock(e.date, e.start, e.minutes)}`,
          `SUMMARY:${text(`${e.name} exam`)}`,
          `DESCRIPTION:${text('Check the date and time with your school. From Pariksha Path, which is not affiliated with CBSE.')}`,
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          'TRIGGER:-P1D',
          `DESCRIPTION:${text(`${e.name} exam tomorrow`)}`,
          'END:VALARM',
        ]),
      ),
      ...tasks.flatMap((t) =>
        event(`task-${t.id}`, [
          `DTSTART;VALUE=DATE:${day(t.date)}`,
          `DTEND;VALUE=DATE:${day(addDays(t.date, 1))}`,
          `SUMMARY:${text(`${t.title} (${t.minutes} min)`)}`,
          'TRANSP:TRANSPARENT',
        ]),
      ),
      'END:VCALENDAR',
    ]
      .map(fold)
      .join('\r\n') + '\r\n'
  )
}
