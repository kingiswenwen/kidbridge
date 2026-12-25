import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { config, fixture, input } from './fixture.mjs'
import { openAI } from '../../server/provider.mjs'
import { service } from '../../server/service.mjs'

const lesson = { ageGroup: '3-4', topic: '种子', goal: '小树怎么长高', en: false }
async function setup(t, { env = {}, apiError, linked = true, handle } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'kb-'))
  const socket = join(root, 'family.sock')
  const plans = [],
    calls = []
  const configData = { ...config(), KB_OWNER_PLAN_SOCKET: socket, ...env }
  const state = {
    connected: linked,
    ready: linked,
    reason: linked ? null : 'not_linked',
    model: 'test-plan',
    irrelevant: 'sensitive',
  }
  const server = createServer(async (req, res) => {
    if (req.url === '/status') return res.end(JSON.stringify(state))
    const chunks = []
    for await (const b of req) chunks.push(b)
    const task = JSON.parse(Buffer.concat(chunks).toString())
    plans.push(task)
    if (handle) return res.end(JSON.stringify(await handle(state, task)))
    const value =
      task.kind === 'lesson' ? await fixture.generatePlan(lesson) : await fixture.generateStory(input)
    res.end(JSON.stringify({ value }))
  })
  server.listen(socket)
  await once(server, 'listening')
  const provider = openAI(configData, async (url, options) => {
    calls.push(url)
    if (apiError) return Response.json({ error: { code: apiError[1] } }, { status: apiError[0] })
    const req = JSON.parse(options.body)
    const value = req.messages[0].content.includes('preschool')
      ? await fixture.generatePlan(lesson)
      : await fixture.generateStory(input)
    return Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] })
  })
  await provider.refreshPlan()
  const api = service({ root, env: configData, provider, alert: () => {} })
  t.after(async () => {
    await api.close()
    await new Promise((r) => server.close(r))
    rmSync(root, { recursive: true, force: true })
  })
  return { api, plans, calls, state, provider }
}
test('API wins with a connected personal plan; no credentials cross the socket', async (t) => {
  const { api, plans, calls } = await setup(t)
  assert.equal((await api.plan('owner', lesson)).tasks.length, 2)
  assert.equal(calls.length, 1)
  assert.equal(plans.length, 0)
  assert.equal(api.quota('owner').ownerPlan.active, false)
  assert.ok(!JSON.stringify(api.quota('owner')).includes('sensitive'))
})
test('one API rejection switches the unfinished request; keep drafts and block illustration calls', async (t) => {
  for (const apiError of [
    [429, 'insufficient_quota'],
    [401, 'invalid_api_key'],
    [402, 'billing_not_active'],
  ]) {
    const { api, plans, calls } = await setup(t, { apiError })
    const book = await api.story('owner', input)
    assert.equal(book.scenes.length, input.pages)
    assert.equal(api.totals().text, 1)
    const q = api.quota('owner')
    assert.equal(q.ownerPlan.active, true)
    assert.equal(q.textOnly, true)
    assert.ok(q.imageReason)
    assert.throws(() => api.start('owner', { ...book, style: input.style }))
    await api.plan('owner', lesson)
    assert.deepEqual(
      plans.map((x) => x.kind),
      ['story', 'lesson'],
    )
    assert.ok(!/authorization|fixture|api_key|secret/i.test(JSON.stringify(plans)))
    assert.equal(calls.length, 1)
    assert.equal(api.totals().image, 0)
  }
})
test('missing key and expired free window go directly to the grant without sending an API request', async (t) => {
  for (const env of [
    { OPENAI_API_KEY: '' },
    { FREE_ONLY_MONTH: '2000-01' },
    { FREE_UNTIL: '2010-02-01T00:00:00Z' },
  ]) {
    const { api, plans, calls } = await setup(t, { env })
    assert.equal(api.health().configured, true)
    assert.equal(api.health().imageAvailable, false)
    assert.equal(api.health().textAvailable, true)
    assert.equal((await api.story('owner', input)).scenes.length, input.pages)
    assert.equal(calls.length, 0)
    assert.equal(plans.length, 1)
  }
})
test('rate limits, permission errors, invalid input, outages and server failures do not switch', async (t) => {
  for (const apiError of [
    [403, 'policy'],
    [401, 'access_denied'],
    [429, 'rate_limit_exceeded'],
    [400, 'invalid_request_error'],
    [503, 'outage'],
  ]) {
    const { api, calls, plans } = await setup(t, { apiError })
    await assert.rejects(api.plan('owner', lesson))
    assert.equal(calls.length, 1)
    assert.equal(plans.length, 0)
  }
})
test('independent daily and monthly site limits and owner off switch always apply', async (t) => {
  for (const env of [{ STORYBOOK_ENABLED: 'no' }, { TEXT_MONTH_LIMIT: 0 }, { DAILY_PLAN_LIMIT: 0 }]) {
    const { api, plans, calls } = await setup(t, { env: { ...env, OPENAI_API_KEY: '' } })
    await assert.rejects(api.plan('owner', lesson))
    assert.equal(plans.length + calls.length, 0)
  }
  const { api, plans } = await setup(t, { env: { OPENAI_API_KEY: '', TEXT_MONTH_LIMIT: 1 } })
  await api.plan('owner', lesson)
  await assert.rejects(api.story('owner', input))
  assert.equal(plans.length, 1)
})
test('expired owner permissions and plan limits never substitute fixed content', async (t) => {
  const disabled = await setup(t, { linked: false, env: { OPENAI_API_KEY: '' } })
  await assert.rejects(disabled.api.plan('owner', lesson))
  assert.equal(disabled.calls.length + disabled.plans.length, 0)
  const limited = await setup(t, {
    apiError: [429, 'credit_balance_exhausted'],
    handle: (s) => {
      s.ready = false
      s.reason = 'plan_limit'
      return { error: 'plan_limit' }
    },
  })
  await assert.rejects(limited.api.plan('owner', lesson), { status: 429 })
  await assert.rejects(limited.api.plan('owner', lesson))
  assert.equal(limited.plans.length, 1)
  assert.equal(limited.calls.length, 1)
})
test('a subscription does not bypass preschool safety checks', async (t) => {
  const { api, plans } = await setup(t, {
    env: { OPENAI_API_KEY: '' },
    handle: async () => ({ value: { ...(await fixture.generateStory(input)), title: '真实姓名' } }),
  })
  await assert.rejects(api.story('owner', input), { status: 422 })
  assert.equal(plans.length, 2)
  assert.deepEqual(api.assets('owner'), [])
})

async function primary(t, options) {
  const f = await setup(t, options)
  f.state.mode = 'plan_first'
  await f.provider.refreshPlan()
  return f
}
test('owner lessons and stories prefer the plan even with healthy API keys', async (t) => {
  const { api, calls, plans } = await primary(t)
  assert.equal(api.health().usingPlan, true)
  await api.plan('owner', lesson)
  await api.story('owner', input)
  assert.deepEqual(
    plans.map((x) => x.kind),
    ['lesson', 'story'],
  )
  assert.equal(calls.length, 0)
  assert.equal(api.health().imageAvailable, true)
})
const atLimit = (state) => {
  state.ready = false
  state.reason = 'plan_limit'
  return { error: 'plan_limit' }
}
test('explicit plan exhaustion completes the same task via API once, then skips the limited plan', async (t) => {
  const { api, calls, plans, provider, state } = await primary(t, { handle: atLimit })
  await api.plan('owner', lesson)
  assert.equal(api.totals().text, 1)
  assert.equal(api.health().usingPlan, false)
  await api.story('owner', input)
  assert.equal(calls.length, 2)
  assert.equal(plans.length, 1)
  state.ready = true
  state.reason = null
  await provider.refreshPlan()
  assert.equal(api.health().usingPlan, true)
})
test('plan-first never falls back for ordinary faults or without explicit limit, and respects API gates', async (t) => {
  for (const error of [
    'rate_limited',
    'reconnect',
    'refused',
    'plan_unavailable',
    'invalid_result',
    'access_denied',
    'plan_paused',
  ]) {
    const { api, calls } = await primary(t, { handle: () => ({ error }) })
    await assert.rejects(api.plan('owner', lesson))
    assert.equal(calls.length, 0)
  }
  for (const options of [
    { linked: false },
    { env: { OPENAI_API_KEY: '' } },
    { env: { FREE_ONLY_MONTH: '2000-01' } },
  ]) {
    const { api, calls } = await primary(t, { ...options, handle: atLimit })
    await assert.rejects(api.plan('owner', lesson))
    assert.equal(calls.length, 0)
  }
})
test('quota failure in both routes cannot bounce back or spend another request', async (t) => {
  const { api, calls, plans } = await primary(t, { handle: atLimit, apiError: [429, 'insufficient_quota'] })
  await assert.rejects(api.plan('owner', lesson))
  assert.equal(api.health().textAvailable, false)
  assert.equal(calls.length, 1)
  assert.equal(plans.length, 1)
})
