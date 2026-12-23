import crypto from 'node:crypto'
import { HOSTS } from '../src/ai/providers.js'

export const UMAMI = 'https://umami.parassharma.in'
const hash = (s) => `'sha256-${crypto.createHash('sha256').update(s).digest('base64')}'`
const inside = (html, tag) =>
  [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => hash(m[1]))

/** This site, the statistics server and the three AI providers. Nothing else can be loaded or contacted. */
export const policy = (html) =>
  [
    `default-src 'none'`,
    `script-src 'self' ${UMAMI} ${inside(html, 'script').join(' ')}`,
    `style-src 'self' ${inside(html, 'style').join(' ')}`,
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `manifest-src 'self'`,
    `worker-src 'self'`,
    `connect-src 'self' ${UMAMI} ${HOSTS.join(' ')}`,
    `base-uri 'none'`,
    `form-action 'none'`,
  ].join('; ')

/** Puts the policy in the finished page, so it also holds offline and on any host. Development runs without it. */
export const cspPlugin = () => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) =>
      html.replace(
        /<meta charset="utf-8" ?\/?>/i,
        (m) => `${m}\n    <meta http-equiv="Content-Security-Policy" content="${policy(html)}" />`,
      ),
  },
})
