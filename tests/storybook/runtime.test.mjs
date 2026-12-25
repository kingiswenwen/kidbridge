import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createConnection } from 'node:net'
import { config, fixture, input } from './fixture.mjs'
import { openAI } from '../../server/provider.mjs'
import { service } from '../../server/service.mjs'

function temp(t) {
  const root = mkdtempSync(join(process.platform === 'darwin' ? '/private/tmp' : tmpdir(), 'kb-runtime-'))
  t.after(() => rmSync(root, { force: true, recursive: true }))
  return root
}
function probe(path, command) {
  return new Promise((done, fail) => {
    const conn = createConnection(path)
    let data = ''
    conn.setTimeout(2500, () => conn.destroy(Error('test socket timed out')))
    conn.on('error', fail)
    conn.once('connect', () => conn.write(command + '\n'))
    conn.on('data', (buf) => (data += buf.toString()))
    conn.on('end', () => done(data))
  })
}
async function runRuntime(root, check) {
  const path = join(root, 'check.sock')
  const child = spawn(process.execPath, [fileURLToPath(new URL('../../server/index.mjs', import.meta.url))], {
    env: {
      ...config(),
      OPENAI_API_KEY: 'not-a-fallback',
      PORT: '0',
      KB_USE_SYSTEMD_AI: 'yes',
      CREDENTIALS_DIRECTORY: root,
      STORYBOOK_DATA: root,
      KB_KEY_SOCKET: path,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const exited = once(child, 'close')
  let log = ''
  child.stderr.on('data', (b) => (log += b))
  try {
    await Promise.race([
      once(child.stdout, 'data'),
      exited.then(() => {
        throw Error('Runtime stopped')
      }),
    ])
    await check(path)
    assert(!log.includes('not-a-fallback'))
  } finally {
    child.kill()
    await exited
  }
}
test(
  'managed key stays isolated from environment and socket, reloads after restart, and fails closed',
  { timeout: 20000 },
  async (t) => {
    const root = temp(t)
    const file = join(root, 'kidbridge-ai')
    const sample = () => ['sk', randomBytes(33).toString('hex')].join('-')
    const health = async (path) => JSON.parse(await probe(path, 'status'))
    await runRuntime(root, async (path) => assert.equal((await health(path)).configured, false))
    writeFileSync(file, 'malformed', { mode: 0o600 })
    await runRuntime(root, async (path) => assert.equal((await health(path)).imageAvailable, false))
    writeFileSync(file, sample() + '\n', { mode: 0o600 })
    for (let i = 0; i < 2; i++) {
      await runRuntime(root, async (path) => {
        assert.deepEqual(await health(path), {
          configured: true,
          textAvailable: true,
          imageAvailable: true,
          busy: false,
        })
        assert.equal(await probe(path, sample()), '')
      })
    }
  },
)
test('discovery verifies the exact two model names without generation or returning secrets', async () => {
  const cfg = config()
  let requests = 0
  const provider = openAI(cfg, async (url, options) => {
    requests++
    assert.equal(url, 'https://api.openai.com/v1/models')
    assert.equal(options.method, 'GET')
    assert.equal(options.body, undefined)
    assert.equal(options.redirect, 'error')
    return Response.json({ data: [{ id: cfg.TEXT_MODEL }, { id: cfg.IMAGE_MODEL }] })
  })
  const result = await provider.checkModels()
  assert.deepEqual(result, { reachable: true, status: 200, authenticated: true, text: true, image: true })
  assert.equal(requests, 1)
  const rejected = await openAI(cfg, async () => new Response('hidden', { status: 401 })).checkModels()
  assert.deepEqual(rejected, { reachable: true, status: 401, authenticated: false })
  const missing = await openAI({ ...cfg, OPENAI_API_KEY: '' }, () => assert.fail()).checkModels()
  assert.deepEqual(missing, { configured: false })
})
test('picture budget only blocks books, remaining text requests still fund lesson plans', async (t) => {
  const root = temp(t)
  const api = service({
    root,
    provider: fixture,
    env: { ...config(), IMAGE_MONTH_LIMIT: 6, TEXT_MONTH_LIMIT: 2, DAILY_PLAN_LIMIT: 10 },
    alert() {},
  })
  t.after(() => api.close())
  const b = await api.story('test', { ...input, pages: 6 })
  api.start('test', { storyId: b.storyId, scenes: b.scenes, style: input.style })
  for (let i = 0; i < 100 && api.progress('test', b.storyId).running; i++)
    await new Promise((done) => setTimeout(done, 10))
  assert.equal(api.quota('test').imageRemaining, 0)
  assert(api.quota('test').reason)
  assert.equal(api.quota('test').planRemaining, 1)
  await api.plan('test', { topic: '种子', goal: '浇水', en: false, ageGroup: '3-4' })
  assert.equal(api.quota('test').textRemaining, 0)
  assert.equal(api.quota('test').planRemaining, 0)
  assert(api.quota('test').planReason)
})

test('verified credit dates cross a month boundary without enabling an unbounded extension', async (t) => {
  const root = temp(t),
    deadline = '2027-01-09T16:00:00Z'
  let time = Date.parse('2026-12-31T15:59:59Z')
  const env = { ...config(time), FREE_ONLY_MONTH: '2026-12,2027-01', FREE_UNTIL: deadline }
  const api = service({ root, env, provider: fixture, now: () => time })
  t.after(() => api.close())
  assert(api.health().textAvailable)
  time += 1000
  assert(api.health().imageAvailable)
  env.FREE_UNTIL = ''
  assert(!api.health().textAvailable)
  env.FREE_UNTIL = deadline
  time = Date.parse(deadline)
  assert(!api.health().textAvailable)
  assert.equal(api.quota('owner').planRemaining, 0)
  await assert.rejects(api.story('owner', input), { status: 503 })
  assert.equal(api.totals().text, 0)
})

test('connection checks require sign-in, are cached, and never return provider content', async (t) => {
  const { ownerHash } = await import('../../server/owner.mjs')
  const { createApp } = await import('../../server/http.mjs')
  const root = temp(t)
  const salt = randomBytes(24).toString('hex')
  const password = randomBytes(22).toString('hex')
  const owner = { username: 'preview', salt, hash: (await ownerHash(password, salt)).toString('hex') }
  let checked = 0
  const provider = {
    ...fixture,
    async checkModels() {
      checked++
      return { reachable: true, authenticated: true, text: true, image: true, unexpected: 'private' }
    },
  }
  const { server, api } = createApp({ root, owner, env: config(), provider })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    await api.close()
  })
  const post = (path, body = {}, cookie = '') =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/storybook/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(body),
    })
  assert.equal((await post('connection')).status, 401)
  assert.equal(checked, 0)
  const logged = await post('login', { username: owner.username, password })
  const token = logged.headers.get('set-cookie').split(';')[0]
  const state = await logged.json()
  assert.equal(state.ai, true)
  assert(state.features.checkModels)
  assert.equal(state.models.text, 'mock')
  for (let i = 0; i < 2; i++) {
    const response = await post('connection', {}, token)
    assert.deepEqual(await response.json(), { reachable: true, authenticated: true, text: true, image: true })
  }
  assert.equal(checked, 1)
  assert.equal(api.totals().text + api.totals().image, 0)
})
