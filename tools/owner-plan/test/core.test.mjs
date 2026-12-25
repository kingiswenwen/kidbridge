import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, statSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { randomBytes, randomUUID } from 'node:crypto'
import { generateKeyPair, SignJWT } from 'jose'
import { attempt, exchange, issuer, resource } from '../identity.mjs'
import { registration, vault } from '../vault.mjs'
import { payload, completed } from '../plan.mjs'
const host = 'urn:uuid:' + randomUUID(),
  client = 'test_owner_app'
const timed = Date.now()
const session = {
  issuer,
  host,
  subject: 'test-user',
  client_id: client,
  scopes: ['chatgpt.tokens.use.direct', 'resource.invoke'],
  access_token: randomUUID(),
  refresh_token: randomUUID(),
  token_type: 'Bearer',
  savedAt: timed,
  expires: timed + 3600_000,
}
const task = {
  kind: 'story',
  messages: [
    { role: 'system', content: 'Return JSON' },
    { role: 'user', content: 'fictional rabbit' },
  ],
}
const catalog = () =>
  Response.json({
    models: [
      { slug: 'private', visibility: 'hidden' },
      { slug: 'sample-model', visibility: 'list' },
    ],
  })
const frame = (obj) => 'data: ' + JSON.stringify(obj) + '\r\n\r\n'
const final = () =>
  frame({
    type: 'response.completed',
    response: {
      status: 'completed',
      output: [{ type: 'message', content: [{ type: 'output_text', text: '{"title":"雪花"}' }] }],
      usage: { input_tokens: 11, output_tokens: 6, total_tokens: 17 },
    },
  })
const create = async (t, request, clock) => {
  const dir = mkdtempSync(tmpdir() + '/owner-plan-')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const key = randomBytes(32)
  const storage = vault(dir, key, 'family', host)
  const reg = registration({ profile: 'family', host, storage, request, clock })
  assert.equal((await reg.status()).ready, false)
  await reg.manage('link', { grant: session })
  return { dir, storage, reg, key }
}
test('PKCE, OIDC identity, consent and dynamic client binding', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const a = attempt({ host, redirect: 'http://127.0.0.1:41111/auth/callback', name: 'Owner Plan' })
  const u = new URL(a.url)
  assert.equal(u.searchParams.get('client_id'), 'dynamic_agent_client')
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256')
  assert.ok(!u.searchParams.has('code_verifier'))
  const params = new URLSearchParams({ state: a.state, code: 'test-only', client_id: client })
  const sign = (nonce) =>
    new SignJWT({ nonce })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer(issuer)
      .setIssuedAt()
      .setExpirationTime('1h')
      .setAudience(client)
      .setSubject('test-user')
      .sign(privateKey)
  const valid = {
    ...session,
    scope: session.scopes.join(' '),
    expires_in: 3600,
    id_token: await sign(a.nonce),
  }
  const post = async (url, init) => {
    assert.equal(url, issuer + '/api/accounts/oauth/token')
    assert.equal(init.body.get('client_id'), client)
    assert.equal(init.body.get('resource'), resource)
    return Response.json(valid)
  }
  const g = await exchange(a, params, post, publicKey)
  assert.equal(g.subject, 'test-user')
  await assert.rejects(exchange(a, new URLSearchParams({ code: 'a', state: 'x' }), post, publicKey))
  await assert.rejects(
    exchange(a, new URLSearchParams({ state: a.state, code: 'test-only' }), post, publicKey),
  )
  await assert.rejects(
    exchange(a, params, async () => Response.json({ ...valid, scope: 'openid' }), publicKey),
    { code: 'permission_missing' },
  )
  await assert.rejects(
    exchange(a, params, async () => Response.json({ ...valid, id_token: await sign('wrong') }), publicKey),
  )
  await assert.rejects(
    exchange({ ...a, prior: { subject: 'other', client_id: client } }, params, post, publicKey),
  )
})
test('no tools, external image URLs, wrong task types or client API keys', () => {
  const request = payload('family', { ...task, tools: [{ type: 'web_search' }], apiKey: 'secret' }, 'a')
  assert.equal(request.store, false)
  assert.equal(request.stream, true)
  assert.deepEqual(request.input, [{ role: 'user', content: 'fictional rabbit' }])
  assert.ok(!('tools' in request || 'apiKey' in request))
  assert.throws(() => payload('life', task, 'a'))
  assert.throws(() =>
    payload(
      'life',
      {
        kind: 'extraction',
        messages: [
          {
            role: 'user',
            content: [{ type: 'image_url', image_url: { url: 'https://example.org/remote' } }],
          },
        ],
      },
      'a',
    ),
  )
  const visual = payload(
    'life',
    {
      kind: 'extraction',
      messages: [
        {
          role: 'user',
          content: [{ type: 'image_url', image_url: { url: 'data:image/png;base64,YQ==' } }],
        },
      ],
    },
    'a',
  )
  assert.equal(visual.input[0].content[0].type, 'input_image')
})
test('terminal event required and multibyte boundaries are safe', async () => {
  const raw = Buffer.from(final())
  const stream = new ReadableStream({
    start(c) {
      for (const b of raw) c.enqueue(Uint8Array.of(b))
      c.close()
    },
  })
  assert.equal((await completed(new Response(stream))).value.title, '雪花')
  for (const data of [
    frame({ type: 'response.output_text.delta', delta: '{}' }),
    frame({ type: 'response.incomplete' }),
    'data: [DONE]\n\n',
    frame({ type: 'response.completed', response: { status: 'failed' } }),
  ]) {
    await assert.rejects(completed(new Response(data)))
  }
})
test('sealed per-profile storage and no credentials on status or completion', async (t) => {
  const { dir, key, reg } = await create(t, async (url) =>
    url.endsWith('/models') ? catalog() : new Response(final()),
  )
  const data = readFileSync(dir + '/family.jwe', 'utf8')
  assert.equal(statSync(dir + '/family.jwe').mode & 511, 0o600)
  assert.ok(!data.includes(session.refresh_token))
  await assert.rejects(vault(dir, key, 'family', 'urn:uuid:' + randomUUID()).read())
  const result = await reg.run(task)
  assert.equal(result.usage.totalTokens, 17)
  assert.equal(result.value.title, '雪花')
  for (const response of [result, await reg.status(), await reg.manage('status')]) {
    const view = JSON.stringify(response)
    assert.ok(!view.includes(session.access_token) && !view.includes(session.refresh_token))
  }
  await assert.rejects(reg.manage('link', { grant: { ...session, subject: 'another' } }))
})
test('rotated tokens are replaced exactly once under concurrent requests', async (t) => {
  let calls = 0
  const next = randomUUID()
  const { reg, storage } = await create(t, async (url, options) => {
    if (url.endsWith('/models')) return catalog()
    if (url.startsWith(issuer)) {
      calls++
      return Response.json({
        ...session,
        access_token: next,
        refresh_token: randomUUID(),
        expires_in: 3600,
      })
    }
    assert.equal(options.headers.Authorization, 'Bearer ' + next)
    return new Response(final())
  })
  const stale = await storage.read()
  stale.grant.expires = Date.now() - 10
  await storage.save(stale)
  await Promise.all([reg.run(task), reg.run(task)])
  assert.equal(calls, 1)
  assert.equal((await storage.read()).grant.access_token, next)
})
test('pause when streaming usage fails, no loop or silent charge', async (t) => {
  let calls = 0
  const { reg } = await create(t, async (url) => {
    if (url.endsWith('/models')) return catalog()
    calls++
    return new Response(
      frame({
        type: 'response.failed',
        response: { error: { code: 'subscription_sharing_usage_limit_exceeded' } },
      }),
    )
  })
  for (let n = 0; n < 2; n++) await assert.rejects(reg.run(task), { code: 'plan_limit' })
  assert.equal(calls, 1)
  assert.equal((await reg.status()).ready, false)
  await reg.manage('resume')
  assert.equal((await reg.status()).ready, true)
})
test('no application-managed retry of rejected auth or policy decisions', async (t) => {
  for (const status of [401, 403]) {
    let n = 0
    const { reg } = await create(t, async (url) => {
      if (url.endsWith('/models')) return catalog()
      ++n
      return Response.json({ detail: 'no' }, { status })
    })
    await assert.rejects(reg.run(task))
    await assert.rejects(reg.run(task))
    assert.equal(n, 1)
  }
})

test('project settings retain authorization, expose no identity, persist and reject stale edits', async (t) => {
  const { dir, key, storage, reg } = await create(t, async () => catalog())
  const read = await reg.settings({ operation: 'read' })
  assert.equal(read.settings.mode, 'auto')
  assert.equal(read.settings.subscription, 'sample-model')
  for (const forbidden of [
    session.access_token,
    session.refresh_token,
    session.subject,
    session.client_id,
    host,
  ])
    assert.ok(!JSON.stringify(read).includes(forbidden))
  const draft = {
    mode: 'api',
    subscription: 'sample-model',
    lesson: 'gpt-test-a',
    story: 'gpt-test-b',
    image: 'gpt-image-sample',
  }
  const edit = { expected: read.revision, selection: draft }
  assert.equal((await reg.settings({ ...edit, operation: 'validate' })).revision, read.revision)
  await assert.rejects(
    reg.settings({ ...edit, operation: 'save', selection: { ...draft, subscription: 'unlisted' } }),
    { code: 'unavailable_model' },
  )
  await assert.rejects(reg.settings({ ...edit, operation: 'save', selection: { ...draft, host: 'foo' } }), {
    code: 'bad_input',
  })
  assert.equal((await reg.settings({ operation: 'read' })).revision, read.revision)
  const saved = await reg.settings({ ...edit, operation: 'save' })
  assert.notEqual(saved.revision, read.revision)
  assert.equal(saved.previous.mode, 'auto')
  await assert.rejects(reg.settings({ ...edit, operation: 'save' }), { code: 'stale' })
  await assert.rejects(reg.run(task), { code: 'disabled' })
  const second = registration({ profile: 'family', host, storage: vault(dir, key, 'family', host) })
  assert.deepEqual((await second.settings({ operation: 'read' })).settings, draft)
  assert.equal((await storage.read()).grant.refresh_token, session.refresh_token)
})
test('new subscription selection applies to the correct profile, including subsequent inferences', async (t) => {
  const { storage } = await create(t, async () => catalog())
  let requested
  const r = registration({
    profile: 'family',
    host,
    storage,
    request: async (url, o) => {
      if (url.endsWith('/models'))
        return Response.json({
          models: [
            { slug: 'sample-model', visibility: 'list' },
            { slug: 'fresh-model', visibility: 'list' },
          ],
        })
      requested = JSON.parse(o.body).model
      return new Response(final())
    },
  })
  const a = await r.settings({ operation: 'refresh' })
  assert.deepEqual(a.subscriptionModels, ['sample-model', 'fresh-model'])
  const edit = {
    operation: 'save',
    expected: a.revision,
    selection: {
      mode: 'auto',
      subscription: 'fresh-model',
      lesson: 'gpt-a',
      story: 'gpt-b',
      image: 'gpt-image-c',
    },
  }
  await r.settings(edit)
  await r.run(task)
  assert.equal(requested, 'fresh-model')
  assert.equal((await r.status()).model, 'fresh-model')
  assert.equal((await r.manage('status')).model, 'fresh-model')
})

test('short-lived subscription directory is scoped per grant, forced refresh and expiry refetch it', async (t) => {
  let reads = 0,
    now = timed
  const { reg } = await create(
    t,
    async () => {
      reads++
      return catalog()
    },
    () => now,
  )
  const v = await reg.settings({ operation: 'read' })
  const cmd = {
    operation: 'validate',
    expected: v.revision,
    selection: {
      mode: 'auto',
      lesson: 'gpt-a',
      story: 'gpt-b',
      image: 'gpt-image-c',
      subscription: 'sample-model',
    },
  }
  await reg.settings(cmd)
  await reg.settings(cmd)
  assert.equal(reads, 1)
  await reg.settings({ operation: 'refresh' })
  assert.equal(reads, 2)
  now += 121000
  await reg.settings(cmd)
  assert.equal(reads, 3)
  await reg.settings({ ...cmd, operation: 'save' })
  assert.equal(reads, 3)
})

test('generic 429 never indicates quota exhaustion or pauses a grant', async (t) => {
  const { reg } = await create(t, async (url) =>
    url.endsWith('/models')
      ? catalog()
      : Response.json({ error: { code: 'rate_limit_exceeded' } }, { status: 429 }),
  )
  await assert.rejects(reg.run(task), { code: 'rate_limited' })
  assert.equal((await reg.status()).ready, true)
})
test('plan-first persists only for family and does not auto-retry a spent plan', async (t) => {
  let requests = 0
  const { reg } = await create(t, async (url, o) => {
    if (url.endsWith('/models')) return catalog()
    if (++requests === 1)
      return Response.json({ error: { code: 'subscription_sharing_usage_limit_exceeded' } }, { status: 429 })
    const body = JSON.parse(o.body)
    const [a, b] = body.input[0].content.match(/\d+/g).map(Number)
    return new Response(
      frame({
        type: 'response.completed',
        response: {
          status: 'completed',
          model: body.model,
          output: [
            {
              type: 'message',
              content: [{ type: 'output_text', text: JSON.stringify({ sum: a + b, blue: b }) }],
            },
          ],
        },
      }),
    )
  })
  const start = await reg.settings({ operation: 'read' })
  const saved = await reg.settings({
    operation: 'save',
    expected: start.revision,
    selection: { ...start.settings, mode: 'plan_first', lesson: 'aa', story: 'bb', image: 'cc' },
  })
  assert.equal(saved.plan.mode, 'plan_first')
  for (let i = 0; i < 2; i++) await assert.rejects(reg.run(task), { code: 'plan_limit' })
  assert.equal(requests, 1)
  const restored = await reg.settings({
    operation: 'family-test',
    expected: saved.revision,
    model: saved.settings.subscription,
  })
  assert.equal(restored.test.success, true)
  assert.equal((await reg.status()).ready, true)
})
