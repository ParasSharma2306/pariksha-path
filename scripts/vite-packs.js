import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { readReviews, tally } from './reviews.js'

const root = path.resolve(import.meta.dirname, '..')
const packDir = path.join(root, 'packs/2026-27')
const questionDir = path.join(root, 'questions')

/** Cards and written questions need two reviewers before they may ship. */
export const REVIEWS_NEEDED = 2

export function buildPack(file, showUnreviewed) {
  const pack = JSON.parse(fs.readFileSync(path.join(packDir, file), 'utf8'))
  const qPath = path.join(questionDir, `${pack.id}.json`)
  const questions = fs.existsSync(qPath) ? JSON.parse(fs.readFileSync(qPath, 'utf8')) : []
  const { names, held } = tally(readReviews())
  const ok = (x) => showUnreviewed || (x.reviewers.length >= REVIEWS_NEEDED && !held(x))
  const checked = (list) => list.map((x) => ({ ...x, reviewers: names(x) })).filter(ok)
  return { ...pack, cards: checked(pack.cards), questions: checked(questions) }
}

/** Emits one hashed JSON file per pack and exposes a small index as `virtual:packs`. */
export function packsPlugin(showUnreviewed) {
  const id = '\0virtual:packs'
  let serve = false
  const all = () =>
    fs
      .readdirSync(packDir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => buildPack(f, showUnreviewed))
  return {
    name: 'pariksha-packs',
    configResolved(c) {
      serve = c.command === 'serve'
    },
    resolveId: (s) => (s === 'virtual:packs' ? id : undefined),
    load(s) {
      if (s !== id) return
      const index = all().map((p) => {
        const body = JSON.stringify(p)
        const hash = crypto.createHash('sha256').update(body).digest('hex').slice(0, 10)
        const fileName = `assets/pack-${p.id}-${hash}.json`
        if (!serve) this.emitFile({ type: 'asset', fileName, source: body })
        return {
          id: p.id,
          class: p.class,
          code: p.code,
          name: p.name,
          short: p.short,
          url: serve ? `/@packs/${p.id}.json` : `/${fileName}`,
        }
      })
      return `export default ${JSON.stringify(index)}`
    },
    configureServer(server) {
      server.middlewares.use('/@packs', (req, res) => {
        const file = path.basename((req.url ?? '').split('?')[0])
        if (!fs.existsSync(path.join(packDir, file))) {
          res.statusCode = 404
          res.end()
          return
        }
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify(buildPack(file, showUnreviewed)))
      })
    },
  }
}
