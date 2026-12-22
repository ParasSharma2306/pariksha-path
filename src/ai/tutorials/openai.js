const PAY = 'https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing',
  PROJECTS = 'https://help.openai.com/en/articles/9186755-managing-projects-in-the-api-platform',
  PHONE = 'https://help.openai.com/en/articles/8983040-what-does-phone-verification-look-like',
  FIND = 'https://help.openai.com/en/articles/4936850-where-do-i-find-my-openai-api-key'
const keysPage = 'platform.openai.com/api-keys',
  billing = 'platform.openai.com/account/billing',
  org = 'platform.openai.com/settings/organization'

export default {
  checked: '2026-12-22',
  account: {
    title: 'Make an account',
    steps: [
      {
        say: 'Before you start',
        list: [
          'You must be 13 or older. If you are under 18, a parent or guardian must agree first. Do this with them.',
          'ChatGPT and the API use the same OpenAI account. If you have ChatGPT, use that account.',
          'ChatGPT Plus does not include API use.',
        ],
        source: 'https://help.openai.com/en/articles/4936827',
      },
      {
        say: 'Sign in or sign up on the real page',
        text: 'Open platform.openai.com and follow what the page asks. Use your real name and age.',
        open: 'https://platform.openai.com/',
        check: 'OpenAI Platform: the sign-in and sign-up pages. They block automated visits, so we could not see them',
        source: PHONE,
      },
      {
        say: 'Have a mobile phone ready',
        text: 'OpenAI checks a phone number before your first key. The code comes by SMS, or by WhatsApp in India. Landlines and internet numbers do not work. Never share the code.',
        source: PHONE,
      },
    ],
  },
  key: {
    title: 'Create a key',
    steps: [
      {
        say: 'On the API keys page, tap “+ Create new secret key”.',
        url: keysPage,
        open: 'https://platform.openai.com/api-keys',
        blocks: [{ h: 'API keys', btn: '+ Create new secret key', go: true }, { blank: 2 }],
        source: PROJECTS,
      },
      {
        say: 'Fill in the form on the real page',
        text: 'Name the key “Pariksha Path”. If the form offers an end date, choose one. If it offers a monthly spend limit, set a small one, such as $5. Then finish the form.',
        check: 'OpenAI Platform: the fields and the last button of the “Create new secret key” form',
        source: PROJECTS,
      },
      {
        say: 'Tap “Copy” to copy your key.',
        more: 'The full key is shown only once. If you lose it, make a new one.',
        url: keysPage,
        blocks: [{ h: 'API keys', btn: '+ Create new secret key' }],
        dialog: { about: 'The window with your new key', blocks: [{ key: true, go: true }] },
        source: PROJECTS,
      },
      {
        say: 'Keep it secret',
        text: 'Paste it straight into Pariksha Path. Do not put it in a chat, an email or a screenshot. Anyone who has it can spend your credit.',
        source: 'https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety',
      },
      {
        say: 'If your key ever leaks, tap the bin next to it on the API keys page.',
        more: 'A deleted key stops working. Then make a new one.',
        url: keysPage,
        open: 'https://platform.openai.com/api-keys',
        blocks: [
          { h: 'API keys', btn: '+ Create new secret key' },
          { row: 'Pariksha Path', note: 'practice-key-…', bin: true, go: true },
        ],
        source: FIND,
      },
    ],
  },
  money: {
    title: 'Add money',
    steps: [
      {
        say: 'Before you pay',
        list: [
          'An adult must pay, with their own card. If you are under 18, stop here and ask your parent or guardian.',
          'The smallest amount is $5. The page suggests $10.',
          'Tax may be added. The page shows the total before you pay. Your bank may charge extra for paying in dollars.',
          'Credit ends one year after you buy it.',
          'OpenAI does not normally give refunds.',
        ],
        source: PAY,
      },
      {
        say: 'On the Billing page, tap “Add payment details”.',
        url: billing,
        open: 'https://platform.openai.com/account/billing',
        blocks: [{ h: 'Billing' }, { money: 'Credit balance', to: '$0.00' }, { btn: 'Add payment details', go: true }],
        source: PAY,
      },
      {
        say: 'Fill in the payment details on the real page',
        text: 'We never show a practice screen for card details, and Pariksha Path never asks for them.',
        check: 'OpenAI Platform: the payment details form',
        source: PAY,
      },
      {
        say: 'Change the amount from $10 to $5.',
        more: 'On the real page you may have to type it.',
        url: billing,
        blocks: [{ h: 'Billing' }],
        dialog: {
          about: 'The first purchase',
          blocks: [
            { quiet: true, pick: 'Amount', from: ['$10', '$5'], on: '$10', go: ['$5'] },
            { switch: 'Use auto-reload', on: true },
          ],
        },
        source: PAY,
      },
      {
        say: 'Turn off “Use auto-reload”.',
        more: 'It is on when you start. It buys more credit by itself when yours runs low.',
        url: billing,
        blocks: [{ h: 'Billing' }],
        dialog: {
          about: 'The first purchase',
          blocks: [
            { quiet: true, field: 'Amount', value: '$5' },
            { switch: 'Use auto-reload', on: true, go: true },
          ],
        },
        source: PAY,
      },
      {
        say: 'Check the total and confirm on the real page',
        text: 'Make sure auto-reload is still off before you confirm.',
        check: 'OpenAI Platform: the page that confirms the purchase, and where auto-reload is turned off later',
        source: PAY,
      },
      {
        say: 'Your credit appears after a few minutes.',
        url: billing,
        blocks: [{ h: 'Billing' }, { money: 'Credit balance', from: '$0.00', to: '$5.00' }],
        source: PAY,
      },
      {
        say: 'Now set a limit. In organization settings, choose your project, then tap “Limits”.',
        url: org,
        open: 'https://platform.openai.com/settings/organization',
        blocks: [{ menu: ['API Keys', 'Limits'], title: 'Your project', go: ['Limits'] }, { blank: 2 }],
        source: PROJECTS,
      },
      {
        say: 'Set a small monthly limit, then turn on “Enforce a hard limit”.',
        more: 'Without it, OpenAI only watches your spending and does not stop it.',
        url: org,
        blocks: [
          { menu: ['API Keys', 'Limits'], title: 'Your project', on: 'Limits' },
          { h: 'Limits' },
          { field: 'Monthly spend limit', value: '$5' },
          { field: 'Alert when spend reaches', value: '$3' },
          { switch: 'Enforce a hard limit', on: false, go: true },
        ],
        source: PROJECTS,
      },
      {
        say: 'Good to know',
        text: 'The limit takes a moment to act, so spending can go a little over it. If your key leaks, delete it. The last step of “Create a key” shows how.',
        source: PROJECTS,
      },
    ],
  },
}
