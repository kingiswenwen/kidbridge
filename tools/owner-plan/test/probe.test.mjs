import test from 'node:test'
import assert from 'node:assert/strict'
import { inflateSync } from 'node:zlib'
import { registration } from '../vault.mjs'

const models = ['active', 'candidate', 'text-only']
function respond(body, overrides = {}) {
  const parts = body.input[0].content
  assert.equal(body.model, 'candidate')
  assert.equal(body.store, false)
  assert.equal(body.stream, true)
  assert.deepEqual(
    parts.map((x) => x.type),
    ['input_text', 'input_image'],
  )
  const numbers = parts[0].text.match(/\d+/g).map(Number)
  const image = Buffer.from(parts[1].image_url.split(',')[1], 'base64')
  const pixels = inflateSync(image.subarray(41, 41 + image.readUInt32BE(33)))
  const color = ['red', 'green', 'blue'][pixels.indexOf(255) - 1]
  const text = JSON.stringify({ sum: numbers[0] + numbers[1], color })
  const response = {
    status: 'completed',
    model: body.model,
    usage: { total_tokens: 123 },
    output: [{ type: 'message', content: [{ type: 'output_text', text }] }],
    ...overrides,
  }
  return new Response('data: ' + JSON.stringify({ type: 'response.completed', response }) + '\n\n')
}
async function setup({ respondWith = respond, profile = 'life', pause, mode = 'auto' } = {}) {
  let data = {
    grant: { expires: Date.now() + 3600000, access_token: 'private-test-token' },
    model: 'active',
    mode,
    pause,
    models: models.map((slug) => ({ slug })),
  }
  const storage = {
    async read() {
      return structuredClone(data)
    },
    async save(row) {
      data = structuredClone(row)
    },
  }
  const calls = []
  const reg = registration({
    profile,
    host: 'host',
    storage,
    request: async (url, options) => {
      if (url.endsWith('/models'))
        return Response.json({
          models: models.map((slug) => ({
            slug,
            visibility: 'list',
            input_modalities: slug === 'text-only' ? ['text'] : ['text', 'image'],
          })),
        })
      assert.ok(url.endsWith('/responses'))
      assert.equal(options.headers.Authorization, 'Bearer private-test-token')
      const body = JSON.parse(options.body)
      calls.push(body)
      return respondWith(body)
    },
  })
  const read = () => reg.settings({ operation: 'read' })
  const cmd = { operation: 'test', model: 'candidate', expected: (await read()).revision }
  const probe = (extra = {}) => reg.settings({ ...cmd, ...extra })
  const save = () =>
    reg.settings({
      operation: 'save',
      selection: { mode: 'plan', subscription: 'candidate' },
      expected: cmd.expected,
    })
  return { reg, read, probe, save, calls, storage }
}
test('one real multimodal completion, persisted receipt, no configuration change until explicitly saved', async () => {
  const { read, probe, calls, save, storage } = await setup()
  const before = await read()
  await assert.rejects(save(), { code: 'test_required' })
  const receipt = await probe()
  assert.equal(calls.length, 1)
  assert.equal(receipt.revision, before.revision)
  assert.equal(receipt.test.model, 'candidate')
  assert.equal(receipt.test.success, true)
  assert.equal(receipt.test.totalTokens, 123)
  const after = await read()
  assert.deepEqual(after.tests, [receipt.test])
  assert.deepEqual(after.settings, before.settings)
  assert.equal(after.revision, before.revision)
  assert.equal(JSON.stringify(after).includes('private-test-token'), false)
  assert.equal(JSON.stringify(after).includes('base64'), false)
  await save()
  assert.equal((await read()).settings.subscription, 'candidate')
  await assert.rejects(probe(), { code: 'stale' })
  assert.equal(calls.length, 1)
  assert.equal((await storage.read()).grant.access_token, 'private-test-token')
})
test('cannot send custom tasks, bypass the catalog, test a different profile, or test a paused grant', async () => {
  const { probe, calls } = await setup()
  for (const extra of [
    { expected: 'bad' },
    { model: 'unknown' },
    { model: 'text-only' },
    { prompt: 'other' },
    { model: 'http://other' },
    { messages: [] },
  ])
    await assert.rejects(probe(extra))
  assert.equal(calls.length, 0)
  await assert.rejects((await setup({ profile: 'family' })).probe(), { code: 'bad_input' })
  await assert.rejects((await setup({ pause: 'plan_limit' })).probe(), { code: 'plan_limit' })
})
test('unverified output, wrong model, failed stream and invalid responses never enable selection', async () => {
  for (const [respondWith, reason] of [
    [(b) => respond(b, { model: 'different' }), 'model_mismatch'],
    [
      (b) =>
        respond(b, {
          output: [{ type: 'message', content: [{ type: 'output_text', text: '{"sum":-1,"color":"red"}' }] }],
        }),
      'probe_mismatch',
    ],
    [() => new Response('data: {"type":"response.output_text.delta","delta":"{}"}\n\n'), 'incomplete'],
    [() => Response.json({ error: { code: 'unsupported' } }, { status: 400 }), 'unsupported'],
    [
      () => {
        throw Error('private transport error')
      },
      'plan_unavailable',
    ],
  ]) {
    const { probe, read, calls, save } = await setup({ respondWith })
    const { test } = await probe()
    assert.equal(test.success, false)
    assert.equal(test.reason, reason)
    assert.equal((await read()).settings.subscription, 'active')
    await assert.rejects(save(), { code: 'test_required' })
    assert.equal(calls.length, 1)
  }
})
test('concurrent probe cannot double spend or race a selection update', async () => {
  let release
  const gate = new Promise((r) => {
    release = r
  })
  const { probe, save, calls } = await setup({
    respondWith: async (b) => {
      await gate
      return respond(b)
    },
  })
  const pending = probe()
  await assert.rejects(probe(), { code: 'busy' })
  await assert.rejects(save(), { code: 'busy' })
  release()
  assert.ok((await pending).test.success)
  assert.equal(calls.length, 1)
})
test('explicit test works independently from routing, account limit stops further calls', async () => {
  const { probe, read, calls } = await setup({
    mode: 'api',
    respondWith: () =>
      Response.json({ error: { code: 'subscription_sharing_usage_limit_exceeded' } }, { status: 429 }),
  })
  assert.equal((await probe()).test.reason, 'plan_limit')
  assert.equal((await read()).settings.mode, 'api')
  await assert.rejects(probe(), { code: 'plan_limit' })
  assert.equal(calls.length, 1)
})

test('family-only test uses one bounded text challenge with the candidate and leaves routing unchanged', async () => {
  const { probe, read, calls } = await setup({
    profile: 'family',
    respondWith: (body) => {
      assert.equal(body.model, 'candidate')
      assert.equal(typeof body.input[0].content, 'string')
      const [a, b] = body.input[0].content.match(/\d+/g).map(Number)
      const text = JSON.stringify({ sum: a + b, blue: b })
      return new Response(
        'data: ' +
          JSON.stringify({
            type: 'response.completed',
            response: {
              model: body.model,
              status: 'completed',
              output: [{ type: 'message', content: [{ type: 'output_text', text }] }],
            },
          }) +
          '\n\n',
      )
    },
  })
  const original = await read()
  const result = await probe({ operation: 'family-test' })
  assert.equal(result.test.success, true)
  assert.equal(calls.length, 1)
  assert.deepEqual((await read()).settings, original.settings)
  await assert.rejects((await setup()).probe({ operation: 'family-test' }), { code: 'bad_input' })
})
