const KEY = 'https://aistudio.google.com/docs/api-key',
  PAY = 'https://aistudio.google.com/docs/billing',
  START = 'https://aistudio.google.com/docs/quickstart'
const keysPage = 'aistudio.google.com/api-keys'

export default {
  checked: '2026-12-22',
  account: {
    title: 'Make an account',
    steps: [
      {
        say: 'Before you start',
        list: [
          'You must be 18 or older. Google checks the birthday on your Google account and may ask you to prove your age.',
          'You can start for free.',
          'On the free plan, Google may use what you send to improve its products, and people may read it.',
        ],
        source: 'https://aistudio.google.com/docs/troubleshoot-ai-studio',
      },
      {
        say: 'Sign in with your Google account, then tap “Next”.',
        more: 'The email here is made up.',
        url: 'accounts.google.com',
        open: 'https://aistudio.google.com/api-keys',
        blocks: [
          { h: 'Sign in' },
          { p: 'to continue to Google AI Studio' },
          { field: 'Email or phone', value: 'student@example.com' },
          { btn: 'Next', go: true },
          { btn: 'Create account' },
        ],
        source: 'https://aistudio.google.com/api-keys',
      },
      {
        say: 'Accept the terms on the real page',
        text: 'Read the Terms of Service and accept them if you agree. Google then makes a project and a first key for you.',
        check: 'Google AI Studio: the terms page after signing in for the first time',
        source: KEY,
      },
    ],
  },
  key: {
    title: 'Create a free key',
    steps: [
      {
        say: 'On the API keys page, tap “Create API key”.',
        more: 'New users already have one key here. You can copy that one instead.',
        url: keysPage,
        open: 'https://aistudio.google.com/api-keys',
        blocks: [{ h: 'API keys', btn: 'Create API key', go: true }, { blank: 2 }],
        source: START,
      },
      {
        say: 'Fill in the form on the real page',
        text: 'It makes a key inside a project. Name them “Pariksha Path” if it asks. You do not need a card for a free key.',
        check: 'Google AI Studio: the “Create API key” form',
        source: START,
      },
      {
        say: 'Copy your key.',
        more: 'A new key can take about a minute to start working.',
        url: keysPage,
        blocks: [{ h: 'API keys', btn: 'Create API key' }],
        dialog: { about: 'The window with your new key', blocks: [{ key: true, go: true }] },
        source: KEY,
      },
      {
        say: 'Keep it secret',
        text: 'Paste it straight into Pariksha Path. Do not put it in a chat, an email or a screenshot. Anyone who has it can use up your limit or your credit.',
        source: KEY,
      },
      {
        say: 'If your key ever leaks',
        text: 'Make a new key first. Then delete the old one on the API keys page, and save the new one in Pariksha Path.',
        open: 'https://aistudio.google.com/api-keys',
        check: 'Google AI Studio: where a key is deleted on the API keys page',
        source: KEY,
      },
    ],
  },
  money: {
    title: 'Add money',
    optional: true,
    steps: [
      {
        say: 'Before you pay',
        list: [
          'You do not need this for free use.',
          'An adult who owns the account must pay, with their own card.',
          'You pay first, usually at least $5. The page shows the exact amount.',
          'Google’s help page does not mention tax, so check the total. Your bank may charge extra.',
          'Credit ends after 12 months, and there are no refunds for it.',
          'On paid use, Google does not use what you send to improve its products.',
        ],
        source: PAY,
      },
      {
        say: 'On the API keys page, tap “Set up billing”.',
        more: 'It is in the “Billing Tier” column, next to your project.',
        url: keysPage,
        open: 'https://aistudio.google.com/api-keys',
        blocks: [
          { h: 'API keys', btn: 'Create API key' },
          { row: 'Practice project', note: 'Billing Tier', does: ['Set up billing'], go: ['Set up billing'] },
        ],
        source: PAY,
      },
      {
        say: 'Fill in your details on the real page',
        text: 'Choose your country and add your contact and payment details. We never show a practice screen for card details, and Pariksha Path never asks for them.',
        check: 'Google AI Studio: the billing set-up form',
        source: PAY,
      },
      {
        say: 'If you are asked, choose “Prepay”.',
        more: 'With Prepay, requests stop when your credit runs out. With Postpay you get a bill later.',
        url: 'aistudio.google.com/billing',
        blocks: [{ h: 'Billing' }, { quiet: true, pick: 'How to pay', from: ['Prepay', 'Postpay'], go: ['Prepay'] }],
        source: PAY,
      },
      {
        say: 'Your credit appears on the Billing page.',
        more: '“Buy credits” adds more later.',
        url: 'aistudio.google.com/billing',
        open: 'https://aistudio.google.com/billing',
        blocks: [
          { h: 'Billing' },
          { money: 'Available credits', from: '$0.00', to: '$5.00' },
          { btn: 'Buy credits' },
          { btn: 'Setup auto-reload' },
        ],
        source: PAY,
      },
      {
        say: 'Check that auto-reload is off',
        text: 'Look at “Available credits” on the Billing page. “Setup auto-reload” means it is off, so leave it. “Manage auto-reload” means it is on. Open it and turn it off, or set a small “Monthly Limit” and tap “Save”.',
        check: 'Google AI Studio: how auto-reload is turned off inside “Manage auto-reload”',
        source: PAY,
      },
      {
        say: 'Now set a limit. On the Spend page, tap “Edit spend cap”.',
        url: 'aistudio.google.com/spend',
        open: 'https://aistudio.google.com/spend',
        blocks: [{ h: 'Spend' }, { row: 'Monthly spend cap', does: ['Edit spend cap'], go: ['Edit spend cap'] }],
        source: PAY,
      },
      {
        say: 'Type a small number, such as 5, and save it',
        text: 'Google calls this cap experimental, so also look at your spending now and then. If your key leaks, delete it. The last step of “Create a free key” explains how.',
        check: 'Google AI Studio: the form after “Edit spend cap”',
        source: PAY,
      },
    ],
  },
}
