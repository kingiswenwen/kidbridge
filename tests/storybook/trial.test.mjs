import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { createApp } from '../../server/http.mjs'
import { config } from './fixture.mjs'
import { mockDesign } from './lesson-response.mjs'
import { edition } from '../../server/taskBrief.mjs'
import { openAI } from '../../server/provider.mjs'
import { personalRequest } from '../../web/src/learning.js'

function task() {
  return {
    id: randomUUID(),
    kind: 'plan',
    guardian: true,
    input: personalRequest('为什么月亮会变瘦？', false, 5, '观察月亮'),
  }
}
async function start(t, cap, invalid = false, monthly = 100) {
  const root = mkdtempSync(join(tmpdir(), 'kb-guardian-'))
  const env = {
    ...config(),
    FAMILY_TRIAL_REQUESTS: cap,
    TEXT_MONTH_LIMIT: monthly,
    FREE_UNTIL: new Date(Date.now() + 86400000).toISOString(),
    DAILY_PLAN_LIMIT: 0,
  }
  const requests = []
  const provider = {
    ...openAI(env, async (url, options) => {
      const data = JSON.parse(options.body)
      requests.push(data)
      await wait(15)
      return Response.json({
        choices: [{ message: { content: JSON.stringify(invalid ? {} : mockDesign({ ...task().input })) } }],
      })
    }),
    planStatus: () => ({ mode: 'plan_first', ready: true }),
  }
  const { api, server } = createApp({ root, env, provider })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    server.close()
    await api.close()
    rmSync(root, { recursive: true, force: true })
  })
  async function request(route, cookie = '', body, origin) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/storybook/' + route, {
      method: body ? 'POST' : 'GET',
      headers: { cookie, 'content-type': 'application/json', ...(origin && { origin }) },
      body: body ? JSON.stringify(body) : undefined,
    })
    return {
      status: response.status,
      data: await response.json(),
      cookie: response.headers.get('set-cookie')?.split(';')[0],
    }
  }
  const session = async (cookie) => request('family/status', cookie)
  async function result(cookie, id) {
    for (let i = 0; i < 50; i++) {
      const { data } = await request('family/jobs?id=' + id, cookie)
      if (data.state !== 'running') return data
      await wait(10)
    }
    throw Error('not completed')
  }
  return { api, session, request, result, requests }
}
test('guardian-only API trial is optional, isolated and idempotent under concurrent requests', async (t) => {
  const { session, api, request, result, requests } = await start(t, 2)
  const a = await session(),
    b = await session()
  assert.deepEqual(a.data, { edition, state: 'ready' })
  const body = task()
  assert.equal((await request('jobs', a.cookie, body)).status, 401)
  assert.equal((await request('family/jobs', '', body)).status, 403)
  assert.equal((await request('family/jobs', a.cookie, body, 'https://invalid.example')).status, 403)
  for (const wrong of [
    { guardian: false },
    { kind: 'story' },
    { input: { ...body.input, ageGroup: '2' } },
    { input: { ...body.input, topic: 'call 123-456-7890' } },
    { input: { ...body.input, profile: 'Bunny' } },
  ])
    assert.equal((await request('family/jobs', a.cookie, { ...body, ...wrong })).status, 400)
  assert.equal(requests.length, 0)
  const post = (body) => request('family/jobs', a.cookie, body)
  const responses = await Promise.all([post(body), post(body), post(task())])
  assert.deepEqual(
    responses.map((r) => r.status),
    [200, 200, 429],
  )
  assert.equal((await request('family/jobs?id=' + body.id, b.cookie)).status, 404)
  assert.equal((await request('family/ack', b.cookie, { id: body.id })).status, 404)
  const done = await result(a.cookie, body.id)
  assert.equal(done.state, 'done')
  assert.equal(done.data.origin, 'model')
  assert.equal(done.charge.route, 'api')
  assert.equal(done.charge.settlement, 'spent')
  assert.equal((await session(a.cookie)).data.state, 'used')
  assert.equal((await session(b.cookie)).data.state, 'ready')
  assert.equal((await request('family/ack', a.cookie, { id: body.id })).data.state, 'saved')
  assert.equal((await post(body)).data.data, undefined)
  assert.equal((await post(task())).status, 429)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].max_completion_tokens, 2200)
  assert.equal(api.totals().text, 1)
  assert.equal(api.quota('owner').ledger.length, 0)
})
test('a failed validation releases the browser slot and charges every attempt to the pool', async (t) => {
  const { session, request, result, requests } = await start(t, 3, true)
  const { cookie } = await session()
  for (const n of [2, 3]) {
    const body = task()
    await request('family/jobs', cookie, body)
    const info = await result(cookie, body.id)
    assert.equal(info.charge.settlement, 'returned')
    assert.equal(requests.length, n)
    assert.equal((await session(cookie)).data.state, n === 2 ? 'ready' : 'full')
  }
  assert.equal((await request('family/jobs', cookie, task())).status, 429)
})
test('no configured pool fails closed even if the private plan is available', async (t) => {
  const { session, requests } = await start(t, 0)
  assert.equal((await session()).data.state, 'closed')
  assert.equal(requests.length, 0)
})
test('a network cannot reset its attempt budget by changing browser cookies', async (t) => {
  const { session, request, result } = await start(t, 20, true)
  for (let i = 0; i < 4; i++) {
    const { cookie } = await session()
    const body = task()
    await request('family/jobs', cookie, body)
    await result(cookie, body.id)
  }
  assert.equal((await session()).data.state, 'limited')
})

test('family requests cannot exceed the site monthly text ceiling', async (t) => {
  const { session, request, result, requests } = await start(t, 20, true, 1)
  const { cookie } = await session()
  const body = task()
  await request('family/jobs', cookie, body)
  const info = await result(cookie, body.id)
  assert.equal(info.charge.settlement, 'returned')
  assert.equal(requests.length, 1)
  assert.equal((await session()).data.state, 'full')
})
