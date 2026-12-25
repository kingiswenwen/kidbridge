import { createServer } from 'node:http'
import { chmodSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { PlanFault, validHost } from './identity.mjs'
import { vault, registration } from './vault.mjs'

process.umask(0o077)
const root = process.env.STATE_DIRECTORY
const runtime = process.env.RUNTIME_DIRECTORY
const credentials = process.env.CREDENTIALS_DIRECTORY
const hosts = JSON.parse(readFileSync(join(credentials, 'hosts'), 'utf8'))
const master = readFileSync(join(credentials, 'owner-master'))
const registry = new Map()
for (const [profile, host] of Object.entries(hosts)) {
  if (!validHost(host)) throw new Error('invalid registration')
  registry.set(profile, registration({ profile, host, storage: vault(root, master, profile, host) }))
}

async function json(req, maximum) {
  const chunks = []
  let size = 0
  for await (const buf of req) {
    if ((size += buf.length) > maximum) throw new PlanFault('too_large', 413)
    chunks.push(buf)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString())
  } catch {
    throw new PlanFault('bad_input', 400)
  }
}
function serve(name, handler) {
  const path = join(runtime, name + '.sock')
  rmSync(path, { force: true })
  const server = createServer(
    { maxHeaderSize: 8192, headersTimeout: 5000, requestTimeout: 30000 },
    async (req, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'no-store')
      const stop = new AbortController()
      res.once('close', () => stop.abort())
      try {
        const reply = await handler(req, stop.signal)
        res.end(JSON.stringify(reply))
      } catch (e) {
        const exposed = e instanceof PlanFault
        res.statusCode = exposed ? e.status : 503
        res.end(JSON.stringify({ error: exposed ? e.code : 'plan_unavailable' }))
      }
    },
  )
  server.maxConnections = 12
  server.listen(path, () => chmodSync(path, name === 'family' ? 0o660 : 0o600))
}
for (const [name, profile] of registry) {
  serve(name, async (req, signal) => {
    if (req.url === '/status' && req.method === 'GET') return profile.status()
    if (req.url === '/settings' && req.method === 'POST')
      return profile.settings(await json(req, 4096), AbortSignal.any([signal, AbortSignal.timeout(50000)]))
    if (req.url !== '/complete' || req.method !== 'POST') throw new PlanFault('not_found', 404)
    return profile.run(
      await json(req, name === 'family' ? 64 * 1024 : 25 * 1024 * 1024),
      AbortSignal.any([signal, AbortSignal.timeout(130000)]),
    )
  })
}
serve('control', async (req) => {
  const match = /^\/(family|life)\/(status|link|resume|disconnect)$/.exec(req.url)
  if (!match || req.method !== 'POST' || !registry.has(match[1])) throw new PlanFault('not_found', 404)
  return registry.get(match[1]).manage(match[2], await json(req, 128 * 1024))
})
// An idle plan may go unused until API credits run out. Maintain the private grant before the 30-day renewal window closes.
const maintain = () => {
  for (const reg of registry.values()) reg.maintain().catch(() => {})
}
maintain()
setInterval(maintain, 12 * 3600_000).unref()
