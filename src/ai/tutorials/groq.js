const KEYS = 'https://console.groq.com/keys',
  LOGIN = 'https://console.groq.com/login',
  PAY = 'https://console.groq.com/docs/billing-faqs',
  LIMITS = 'https://console.groq.com/docs/spend-limits'
const top = ['Playground', 'API Keys', 'Dashboard', 'Docs'],
  settings = ['General', 'Billing', 'Team', 'Profile', 'Limits', 'Usage', 'Model Terms', 'Projects', 'Data Controls']

export default {
  checked: '2026-12-22',
  account: {
    title: 'Make an account',
    steps: [
      {
        say: 'Before you start',
        list: [
          'You must be 18 or older.',
          'You can start for free. You only add a payment method if you upgrade.',
          'Groq says it does not normally keep what you send.',
        ],
        source: 'https://console.groq.com/docs/your-data',
      },
      {
        say: 'Tap “Continue with email”.',
        more: 'You can use Google or GitHub instead if you like.',
        url: 'console.groq.com/login',
        open: LOGIN,
        blocks: [
          { h: 'Create Account or Login' },
          { btn: 'Continue with Google' },
          { btn: 'Continue with GitHub' },
          { btn: 'Continue with SSO' },
          { p: 'or' },
          { btn: 'Continue with email', go: true },
        ],
        source: LOGIN,
      },
      {
        say: 'Finish signing up on the real page',
        text: 'Type your email and follow what the page asks. If a code or a link is sent to you, never share it.',
        open: LOGIN,
        check: 'GroqCloud: the sign-up pages after “Continue with email”',
        source: LOGIN,
      },
    ],
  },
  key: {
    title: 'Create a free key',
    steps: [
      {
        say: 'Tap “API Keys” at the top.',
        url: 'console.groq.com',
        open: KEYS,
        blocks: [{ tabs: top, on: 'Playground', go: ['API Keys'] }, { blank: 3 }],
        source: KEYS,
      },
      {
        say: 'Tap “Create API Key”.',
        url: 'console.groq.com/keys',
        blocks: [{ tabs: top, on: 'API Keys' }, { h: 'API Keys', btn: 'Create API Key', go: true }, { blank: 2 }],
        source: KEYS,
      },
      {
        say: 'Fill in the form on the real page',
        text: 'Name the key “Pariksha Path” and finish the form. You do not need a card.',
        check: 'GroqCloud: the “Create API Key” form',
        source: KEYS,
      },
      {
        say: 'Copy your key.',
        more: 'Do it before you close the window.',
        url: 'console.groq.com/keys',
        blocks: [
          { tabs: top, on: 'API Keys' },
          { h: 'API Keys', btn: 'Create API Key' },
        ],
        dialog: { about: 'The window with your new key', blocks: [{ key: true, go: true }] },
        source: KEYS,
      },
      {
        say: 'Keep it secret',
        text: 'Paste it straight into Pariksha Path. Do not put it in a chat, an email or a screenshot. Free use allows 10 requests a minute and 100 a day.',
        source: 'https://console.groq.com/docs/rate-limits',
      },
      {
        say: 'If your key ever leaks',
        text: 'Delete it on the API Keys page. Then make a new one and save it in Pariksha Path.',
        open: KEYS,
        check: 'GroqCloud: how a key is deleted on the API Keys page',
        source: KEYS,
      },
    ],
  },
  money: {
    title: 'Upgrade to paid',
    optional: true,
    steps: [
      {
        say: 'Before you upgrade',
        list: [
          'You do not need this for free use.',
          'An adult who owns the account must pay, with their own card.',
          'There is no top-up. Groq sends the bill after you use it, at the end of the month or sooner. In India it also bills when you reach $1, $10 and then every $100.',
          'Nothing is billed until you owe at least $0.50.',
          'Groq’s help page does not mention tax, so check the bill. Your bank may charge extra.',
          'Refunds are decided one by one. There is no credit that can end.',
        ],
        source: PAY,
      },
      {
        say: 'In Settings, tap “Billing”.',
        url: 'console.groq.com/settings',
        open: 'https://console.groq.com/settings/billing',
        blocks: [
          { menu: settings, title: 'Organization', on: 'General', go: ['Billing'] },
          { h: 'General' },
          { blank: 3 },
        ],
        source: 'https://console.groq.com/settings/billing/limits',
      },
      {
        say: 'Upgrade on the real page',
        text: 'Choose the Developer tier and add a payment method. It starts at once. We never show a practice screen for card details, and Pariksha Path never asks for them.',
        check: 'GroqCloud: the upgrade button and the payment form',
        source: PAY,
      },
      {
        say: 'Set a limit straight away. Under Billing, Limits, tap “Add Limit”.',
        more: 'A bill comes after you spend, so this step matters most.',
        url: 'console.groq.com/settings/billing/limits',
        open: 'https://console.groq.com/settings/billing/limits',
        blocks: [
          { menu: settings, title: 'Organization', on: 'Billing' },
          { h: 'Limits' },
          { btn: 'Add Limit', go: true },
          { p: 'Usage Alerts' },
          { btn: 'Add Alert' },
        ],
        source: LIMITS,
      },
      {
        say: 'Enter a small amount, such as $5, then tap “Save”.',
        url: 'console.groq.com/settings/billing/limits',
        blocks: [
          { menu: settings, title: 'Organization', on: 'Billing' },
          { h: 'Limits' },
          { quiet: true, field: 'Monthly amount in US dollars', value: '$5' },
          { btn: 'Save', go: true },
        ],
        source: LIMITS,
      },
      {
        say: 'Good to know',
        text: 'Groq counts spending 10 to 15 minutes late, so it can go a little over the limit. You can go back to the free plan in Settings, Billing, after you pay the last bill. If your key leaks, delete it on the API Keys page.',
        source: LIMITS,
      },
    ],
  },
}
