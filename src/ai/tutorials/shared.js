/** The last tutorial, about this app. {name} and {company} become the chosen provider. A test checks these labels. */
const url = 'pariksha-path.parassharma.com/practice'

export default {
  checked: '2026-12-22',
  add: {
    title: 'Add your key to Pariksha Path',
    steps: [
      {
        say: 'On Practice, tap “Get AI help”.',
        url,
        blocks: [{ h: 'Stuck on a question?' }, { btn: 'Get AI help', go: true }],
      },
      {
        say: 'Tap “Set up a key”.',
        url,
        blocks: [{ h: 'Practice' }],
        dialog: { title: 'AI help', blocks: [{ btn: 'Copy for AI' }, { btn: 'Set up a key', go: true }] },
      },
      {
        say: 'Choose your real age.',
        more: 'Some companies only allow adults.',
        url,
        blocks: [{ h: 'Practice' }],
        dialog: {
          title: 'Set up AI help',
          blocks: [
            {
              pick: 'How old are you?',
              from: ['I am 18 or older', 'I’m under 18'],
              go: ['I am 18 or older', 'I’m under 18'],
            },
          ],
        },
      },
      {
        say: 'Tap your company, {name}.',
        url,
        blocks: [{ h: 'Practice' }],
        dialog: { title: 'Set up AI help', blocks: [{ p: 'Choose a company' }, { btn: '{name}', go: true }] },
      },
      {
        say: 'Read the rules and tick the box.',
        more: 'You can only save a key after this.',
        url,
        blocks: [{ h: 'Practice' }],
        dialog: {
          title: 'Set up AI help',
          blocks: [
            { switch: 'I’m using my own API key, not someone else’s.', on: false, go: true },
            { btn: 'Save key' },
          ],
        },
      },
      {
        say: 'Paste your key and tap “Save key”.',
        more: 'It stays in this browser. It is never in a backup or a challenge link.',
        url,
        blocks: [{ h: 'Practice' }],
        dialog: {
          title: 'Set up AI help',
          blocks: [
            { switch: 'I’m using my own API key, not someone else’s.', on: true },
            { field: '{company} API key', value: 'practice-key-not-real' },
            { btn: 'Save key', go: true },
          ],
        },
      },
      {
        say: 'Type a question and tap “Ask {name}”.',
        more: 'AI can be wrong, so check the answer.',
        url,
        blocks: [{ h: 'Practice' }],
        dialog: {
          title: 'AI help',
          blocks: [
            { field: 'Question', value: 'Find the HCF of 12 and 18.' },
            { btn: 'Ask {name}', go: true },
            { btn: 'Copy for AI' },
          ],
        },
      },
      {
        say: 'To remove your key, open “Key and provider” and tap “Delete this key”.',
        more: 'This removes it from this device. To cancel it, delete it on the company’s site too.',
        url,
        blocks: [{ h: 'Practice' }],
        dialog: { title: 'Set up AI help', blocks: [{ btn: 'Use {name}' }, { btn: 'Delete this key', go: true }] },
      },
    ],
  },
}
