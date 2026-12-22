/*
 * A tutorial is a list of steps. A step is either a practice screen (`blocks`, or a `dialog` on top of them)
 * or plain text (`text`, `list`). See tutorial.jsx for the kinds of block. The control to tap has `go`.
 *
 * Every label in a practice screen was read on the page in `source` on the date in `checked`. Names, amounts and the
 * key are made up. Where the official page does not give a label, use `about` for a window or `quiet` for a field:
 * screen readers get our description, and nothing is drawn that looks like the real page's words.
 * If a screen could not be seen, the step is text and has `check`, which says what to look at. Never draw a guess.
 */
const GET_KEY = 'https://platform.claude.com/docs/en/get-api-key',
  KEYS = 'https://platform.claude.com/docs/en/manage-claude/api-keys',
  PAY = 'https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage',
  LIMITS = 'https://platform.claude.com/docs/en/api/rate-limits',
  LOGIN = 'https://platform.claude.com/login'
const keysPage = 'platform.claude.com/keys/api-keys',
  billing = 'platform.claude.com/spending/billing'

export default {
  checked: '2026-12-22',
  account: {
    title: 'Make an account',
    steps: [
      {
        say: 'Before you start',
        list: [
          'You must be 18 or older.',
          'You need a Claude Console account. It is made for API use.',
          'Claude Pro does not include API use. Claude Max, Ultra and Team include some API credit each month.',
        ],
        source: 'https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers',
      },
      {
        say: 'Tap “Continue with email”.',
        more: 'You can use Google instead if you like.',
        url: 'platform.claude.com/login',
        open: LOGIN,
        blocks: [
          { h: 'Claude Console' },
          { btn: 'Continue with Google' },
          { p: 'OR' },
          { btn: 'Continue with email', go: true },
        ],
        source: LOGIN,
      },
      {
        say: 'Finish signing up on the real page',
        text: 'Type your email and follow what the page asks. Use your real name and age. If a code is sent to you, never share it.',
        open: LOGIN,
        check: 'Claude Console: the sign-up pages after “Continue with email”',
        source: GET_KEY,
      },
    ],
  },
  key: {
    title: 'Create a key',
    steps: [
      {
        say: 'On the API keys page, tap “Create key”.',
        url: keysPage,
        open: 'https://platform.claude.com/keys/api-keys',
        blocks: [{ h: 'API keys', btn: 'Create key', go: true }, { blank: 2 }],
        source: GET_KEY,
      },
      {
        say: 'Tap “Somewhere else”.',
        more: 'You may not see this. The page sometimes offers other ways to connect first.',
        url: keysPage,
        blocks: [{ h: 'API keys', btn: 'Create key' }, { blank: 2 }],
        dialog: { about: 'The window that opens', blocks: [{ blank: 2 }, { btn: 'Somewhere else', go: true }] },
        source: GET_KEY,
      },
      {
        say: 'Name the key, then choose “30 days” under Expires.',
        more: 'A key that stops by itself is safer. You get an email before it ends. You cannot change this later.',
        url: keysPage,
        blocks: [{ h: 'API keys', btn: 'Create key' }],
        dialog: {
          about: 'The window that opens',
          blocks: [
            { field: 'Name', value: 'Pariksha Path' },
            { pick: 'Expires', from: ['3 hours', '1 day', '7 days', '30 days', 'Never'], go: ['30 days'] },
          ],
        },
        source: KEYS,
      },
      {
        say: 'Under Linked account, choose your own name.',
        more: 'It has “(you)” after it.',
        url: keysPage,
        blocks: [{ h: 'API keys', btn: 'Create key' }],
        dialog: {
          about: 'The window that opens',
          blocks: [
            { field: 'Name', value: 'Pariksha Path' },
            { field: 'Expires', value: '30 days' },
            { pick: 'Linked account', from: ['Practice Student (you)', 'Not linked'], go: ['Practice Student (you)'] },
          ],
        },
        source: GET_KEY,
      },
      {
        say: 'Under Scope, choose your workspace.',
        more: 'Do not choose Organization. This app cannot use that kind of key.',
        url: keysPage,
        blocks: [{ h: 'API keys', btn: 'Create key' }],
        dialog: {
          about: 'The window that opens',
          blocks: [
            { field: 'Expires', value: '30 days' },
            { field: 'Linked account', value: 'Practice Student (you)' },
            { pick: 'Scope', from: ['Practice workspace', 'Organization'], go: ['Practice workspace'] },
          ],
        },
        source: KEYS,
      },
      {
        say: 'Finish the form on the real page',
        text: 'Press the button at the end of the form. Your key appears next.',
        check:
          'Claude Console: the name of the last button in the “Create key” form, and how your workspace is written under Scope',
        source: GET_KEY,
      },
      {
        say: 'Copy your key.',
        more: 'The full key is shown only once. If you lose it, make a new one.',
        url: keysPage,
        blocks: [{ h: 'API keys', btn: 'Create key' }],
        dialog: { about: 'The window with your new key', blocks: [{ key: true, go: true }] },
        source: GET_KEY,
      },
      {
        say: 'Keep it secret',
        text: 'Paste it straight into Pariksha Path. Do not put it in a chat, an email or a screenshot. Anyone who has it can spend your credit.',
        source: KEYS,
      },
      {
        say: 'If your key ever leaks, tap “Delete” on the API keys page.',
        more: 'Delete is for good. “Disable” only stops the key until you turn it on again.',
        url: keysPage,
        open: 'https://platform.claude.com/keys/api-keys',
        blocks: [
          { h: 'API keys', btn: 'Create key' },
          { row: 'Pariksha Path', note: 'practice-key-…', does: ['Disable', 'Delete'], go: ['Delete'] },
        ],
        source: KEYS,
      },
    ],
  },
  money: {
    title: 'Add money',
    steps: [
      {
        say: 'Before you pay',
        list: [
          'An adult who owns the account must pay, with their own card.',
          'You buy credit first. The Billing page shows the smallest amount. We could not find it on a public page.',
          'Tax is added. Your bank may charge extra for paying in dollars.',
          'Credit ends one year after you buy it.',
          'There are no refunds. Buy the smallest amount.',
        ],
        source: PAY,
      },
      {
        say: 'On the Billing page, tap “Buy credits”.',
        url: billing,
        open: 'https://platform.claude.com/spending/billing',
        blocks: [{ h: 'Billing' }, { money: 'Credit balance', to: '$0.00' }, { btn: 'Buy credits', go: true }],
        source: PAY,
      },
      {
        say: 'Pay on the real page',
        text: 'Enter the smallest amount and confirm. We never show a practice screen for card details, and Pariksha Path never asks for them.',
        check: 'Claude Console: the “Buy credits” form and its smallest amount',
        source: PAY,
      },
      {
        say: 'Your credit is ready to use at once.',
        url: billing,
        blocks: [{ h: 'Billing' }, { money: 'Credit balance', from: '$0.00', to: '$5.00' }],
        source: PAY,
      },
      {
        say: 'Check auto-reload. If you see “Manage auto-reload”, it is on. Tap it.',
        more: 'If you see “Set up auto-reload”, it is off. Leave it and skip the next two steps.',
        url: billing,
        blocks: [
          { h: 'Billing' },
          { money: 'Credit balance', to: '$5.00' },
          { btn: 'Buy credits' },
          { btn: 'Manage auto-reload', go: true },
        ],
        source: PAY,
      },
      {
        say: 'Tap “Turn off”.',
        more: 'Auto-reload buys more credit by itself when yours runs low.',
        url: billing,
        blocks: [{ h: 'Billing' }, { money: 'Credit balance', to: '$5.00' }],
        dialog: {
          about: 'The auto-reload window',
          blocks: [
            { field: 'When credit balance reaches', value: '$5.00' },
            { field: 'Bring credit balance back up to', value: '$10.00' },
            { btn: 'Turn off', go: true },
            { btn: 'Update' },
          ],
        },
        source: PAY,
      },
      {
        say: 'Tap “Turn off” again to confirm.',
        url: billing,
        blocks: [{ h: 'Billing' }, { money: 'Credit balance', to: '$5.00' }],
        dialog: { about: 'The auto-reload window', blocks: [{ btn: 'Turn off', go: true }] },
        source: PAY,
      },
      {
        say: 'Now set a limit. On the spend limits page, tap “Set limit”.',
        more: 'It says “Adjust limit” if there is one already. It is next to “Monthly spend limit”.',
        url: 'platform.claude.com/spending/spend-limits',
        open: 'https://platform.claude.com/spending/spend-limits',
        blocks: [{ h: 'Spend limits' }, { row: 'Monthly spend limit', does: ['Set limit'], go: ['Set limit'] }],
        source: LIMITS,
      },
      {
        say: 'Type a small number, such as 5, and save it',
        text: 'When you reach the limit, requests stop until you raise it. If your key leaks, delete it. The last step of “Create a key” shows how.',
        check: 'Claude Console: the form after “Set limit”',
        source: LIMITS,
      },
    ],
  },
}
