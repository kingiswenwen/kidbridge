import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { sign, randomUUID, generateKeyPairSync } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openAI } from '../../server/provider.mjs'
import { createApp } from '../../server/http.mjs'
import { config, fixture, input, png } from './fixture.mjs'

const initial = {
  mode: 'auto',
  subscription: 'plan-a',
  lesson: 'gpt-a',
  story: 'gpt-a',
  image: 'gpt-image-one',
}
const next = { ...initial, lesson: 'gpt-b', story: 'gpt-c', image: 'gpt-image-two' }
async function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'kb-set-'))
  const socket = join(root, 'owner.sock')
  const keys = generateKeyPairSync('ed25519')
  const env = {
    ...config(),
    TEXT_MODEL: 'gpt-a',
    IMAGE_MODEL: 'gpt-image-one',
    SITE_ORIGIN: 'https://kidbridge.test',
    KB_OWNER_PLAN_SOCKET: socket,
    KB_CONSOLE_PUBLIC_KEY: keys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
  }
  let revision = 'a'.repeat(64),
    selected = initial,
    saves = 0
  const calls = [],
    lookups = []
  const state = () => ({
    connected: true,
    ready: true,
    mode: selected.mode,
    model: selected.subscription,
    apiModels: { lesson: selected.lesson, story: selected.story, image: selected.image },
  })
  const channel = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const data = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}
    const send = (value) => res.end(JSON.stringify(value))
    if (req.url === '/status') return send(state())
    if (req.url === '/complete') {
      calls.push('personal')
      return send({ value: await fixture.generatePlan({}) })
    }
    assert.equal(req.url, '/settings')
    if (data.operation === 'save') {
      assert.equal(data.expected, revision)
      selected = data.selection
      revision = 'b'.repeat(64)
      saves++
    }
    send({
      revision,
      settings: selected,
      plan: { ...state(), email: 'do-not-share' },
      subscriptionModels: ['plan-a', 'plan-b'],
    })
  })
  channel.listen(socket)
  await once(channel, 'listening')
  const provider = openAI(env, async (url, opts) => {
    if (opts.method === 'GET') {
      lookups.push(url)
      const ids = [
        'gpt-a',
        'gpt-b',
        'gpt-c',
        'gpt-image-one',
        'gpt-image-two',
        'text-embedding-sample',
        'gpt-audio-preview',
        'gpt-6-luna-healthcare',
        'gpt-live-1',
        'gpt-5-search-api',
      ]
      if (url.endsWith('/models')) return Response.json({ data: ids.map((id) => ({ id })) })
      return Response.json({}, { status: 404 })
    }
    const body = JSON.parse(opts.body)
    calls.push(body.model)
    if (url.includes('/images/')) return Response.json({ data: [{ b64_json: png.toString('base64') }] })
    return Response.json({ choices: [{ message: { content: '{"ok":true}' } }] })
  })
  await provider.refreshPlan()
  const { server, api } = createApp({ root, env, provider, alert: () => {} })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await api.close()
    await Promise.all([server, channel].map((s) => new Promise((r) => s.close(r))))
    rmSync(root, { recursive: true, force: true })
  })
  const execute = async (command, overrides = {}, modifyBody = null, customHeaders = {}) => {
    const envelope = {
      version: 1,
      origin: env.SITE_ORIGIN,
      nonce: randomUUID(),
      issued: Date.now(),
      command,
      ...overrides,
    }
    const signed = sign(
      null,
      Buffer.from('kidbridge-project-settings\n' + JSON.stringify(envelope)),
      keys.privateKey,
    ).toString('base64url')
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/storybook/project-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Project-Signature': signed, ...customHeaders },
      body: JSON.stringify(modifyBody ? modifyBody(envelope) : envelope),
    })
    return { status: r.status, value: await r.json() }
  }
  return { api, execute, provider, origin: env.SITE_ORIGIN, calls, lookups, saves: () => saves }
}
test('only a fresh server signature, issued for this site and command, can access model settings', async (t) => {
  const { execute, saves } = await setup(t)
  const cmd = { operation: 'read' }
  const nonce = randomUUID()
  assert.equal((await execute(cmd, { nonce })).status, 200)
  assert.equal((await execute(cmd, { nonce })).status, 403)
  for (const variant of [{ origin: 'https://other.test' }, { issued: Date.now() - 120000 }, { version: 2 }])
    assert.equal((await execute(cmd, variant)).status, 403)
  assert.equal((await execute(cmd, {}, (data) => ({ ...data, command: { operation: 'save' } }))).status, 403)
  assert.equal((await execute(cmd, {}, null, { cookie: 'kb=not-a-control-session' })).status, 403)
  assert.equal((await execute(cmd, {}, null, { 'x-project-signature': 'rejected' })).status, 403)
  assert.equal(saves(), 0)
})
test('scoped model discovery, non-billable validation and atomic, versioned changes', async (t) => {
  const { execute, calls, provider, saves } = await setup(t)
  const { value } = await execute({ operation: 'read' })
  assert.deepEqual(value.settings, initial)
  assert.ok(!JSON.stringify(value).includes('do-not-share'))
  assert.deepEqual(value.choices.text, ['gpt-a', 'gpt-b', 'gpt-c'])
  assert.deepEqual(value.choices.image, ['gpt-image-one', 'gpt-image-two'])
  const command = { expected: value.revision, selection: next }
  assert.equal((await execute({ ...command, operation: 'validate' })).status, 200)
  assert.equal(saves(), 0)
  assert.deepEqual(calls, [])
  for (const selection of [
    { ...next, image: 'gpt-a' },
    { ...next, story: 'gpt-image-two' },
    { ...next, lesson: 'gpt-absent' },
    { ...next, token: 'not allowed' },
  ]) {
    assert.ok([400, 422].includes((await execute({ ...command, selection, operation: 'save' })).status))
  }
  assert.equal(saves(), 0)
  assert.equal((await execute({ ...command, operation: 'save' })).status, 200)
  assert.deepEqual((await execute({ operation: 'read' })).value.settings, next)
  assert.equal((await execute({ ...command, operation: 'save' })).status, 409)
  assert.equal(saves(), 1)
  await provider.generatePlan({}, false)
  await provider.generateStory(input, false)
  await provider.generateImage({ style: 'ink', scene: { zh: '月光' }, character: '小兔' })
  assert.deepEqual(calls, [next.lesson, next.story, next.image])
})
test('subscription-only text leaves illustrations on their separate API route', async (t) => {
  const { execute, api, calls } = await setup(t)
  const saved = await execute({
    operation: 'save',
    expected: 'a'.repeat(64),
    selection: { ...initial, mode: 'plan' },
  })
  assert.equal(saved.value.usingPlan, true)
  assert.equal(saved.value.imageAvailable, true)
  await api.plan('owner', { topic: '苹果', goal: '数一数', ageGroup: '3-4', en: false })
  assert.deepEqual(calls, ['personal'])
  assert.equal(api.quota('owner').textOnly, false)
})

test('checking and saving reuse a successful directory and explicit refresh bypasses it', async (t) => {
  const { execute, lookups } = await setup(t)
  const { value } = await execute({ operation: 'read' })
  const cmd = { expected: value.revision, selection: next }
  assert.equal((await execute({ ...cmd, operation: 'validate' })).status, 200)
  assert.equal((await execute({ ...cmd, operation: 'save' })).status, 200)
  assert.equal(lookups.length, 1)
  assert.equal((await execute({ operation: 'refresh' })).status, 200)
  assert.equal(lookups.length, 2)
  for (const id of ['gpt-live-1', 'gpt-6-luna-healthcare', 'gpt-5-search-api']) {
    const checked = await execute({
      operation: 'save',
      expected: 'b'.repeat(64),
      selection: { ...next, lesson: id },
    })
    assert.equal(checked.status, 400)
  }
})
