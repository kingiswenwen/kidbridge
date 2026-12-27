import { ownerHash } from '../../server/owner.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { config, fixture, input, png } from './fixture.mjs'
import { createApp } from '../../server/http.mjs'
import { service } from '../../server/service.mjs'
import { openAI, ServiceError, exhausted } from '../../server/provider.mjs'

function setup(t, overrides = {}) {
  const root = mkdtempSync(join(tmpdir(), 'book-'))
  const options = { root, env: config(), provider: fixture, alert: () => {}, ...overrides }
  const api = service(options)
  t.after(async () => {
    await api.close()
    rmSync(root, { recursive: true, force: true })
  })
  return api
}
async function finish(api, id) {
  for (let i = 0; i < 100; i++) {
    const progress = api.progress('a', id)
    if (!progress.running) return progress
    await delay(5)
  }
  assert.fail('job still running')
}
test('closed by default, missing credentials, wrong month, or zero cap', async (t) => {
  for (const patch of [
    { STORYBOOK_ENABLED: 'no' },
    { FREE_ONLY_MONTH: '' },
    { OPENAI_API_KEY: '' },
    { TEXT_MONTH_LIMIT: 0 },
    { IMAGE_MONTH_LIMIT: 0 },
  ]) {
    const api = setup(t, { env: { ...config(), ...patch } })
    await assert.rejects(api.story('a', input), { status: 503 })
    assert.equal(api.totals().text, 0)
  }
})
test('concurrent reservations and per-device 2/day, 10/month in Shanghai', async (t) => {
  let now = Date.parse('2026-01-10T15:59:59Z')
  const api = setup(t, { now: () => now, env: config(now) })
  const results = await Promise.allSettled(Array.from({ length: 4 }, () => api.story('a', input)))
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 2)
  assert.equal(api.quota('a').daily, 0)
  assert.equal(api.quota('b').daily, 2)
  now += 2000
  for (let day = 0; day < 4; day++) {
    await api.story('a', input)
    await api.story('a', input)
    now += 86400000
  }
  await assert.rejects(api.story('a', input), { status: 429 })
  assert.equal(api.quota('a').monthly, 0)
  assert.equal(api.totals().text, 10)
})
test('unsafe or malformed inputs never reach model, edits and other devices cannot bypass validation', async (t) => {
  const api = setup(t)
  for (const patch of [
    { name: '暴 力' },
    { idea: '真人照片' },
    { idea: '13812345678' },
    { idea: 'a@b.com' },
    { pages: 9 },
    { style: 'constructor' },
    { ageGroup: '9' },
  ])
    await assert.rejects(api.story('a', { ...input, ...patch }), { status: 400 })
  assert.equal(api.totals().text, 0)
  const story = { ...(await api.story('a', input)), style: input.style }
  assert.throws(() => api.start('b', story), { status: 404 })
  assert.throws(() => api.start('a', { ...story, page: -1 }), { status: 400 })
  for (const zh of ['玩火', '长'.repeat(41), '']) {
    story.scenes[1].zh = zh
    assert.throws(() => api.start('a', story), { status: 400 })
  }
  assert.equal(api.totals().image, 0)
})
test('one rewrite only, invalid output releases book reservation but counts both model calls', async (t) => {
  const api = setup(t, { provider: { generateStory: async () => ({ title: '恐怖' }) } })
  await assert.rejects(api.story('a', input), { status: 422 })
  assert.equal(api.quota('a').daily, 2)
  assert.equal(api.totals().text, 2)
})
test('character reuse, reference anchoring, double submit, one retry, missing page only', async (t) => {
  const calls = []
  const api = setup(t, {
    provider: {
      ...fixture,
      async generateImage(params) {
        calls.push(params)
        if ([3, 4].includes(calls.length)) throw new ServiceError(502, 'failed')
        return png
      },
    },
  })
  const book = { ...(await api.story('a', input)), style: input.style }
  book.scenes[0].zh = '小兔子采花。'
  api.start('a', book)
  api.start('a', book)
  const partial = await finish(api, book.storyId)
  assert.equal(partial.urls.filter(Boolean).length, 7)
  assert.equal(partial.urls[2], '')
  assert.equal(calls.length, 9)
  assert.equal(calls[0].scene.zh, '小兔子采花。')
  assert(calls.slice(1).every((c) => c.character === calls[0].character && c.reference.equals(png)))
  api.start('a', { ...book, page: 2 })
  assert.equal((await finish(api, book.storyId)).urls.filter(Boolean).length, 8)
  api.start('a', book)
  assert.equal(api.totals().image, 10)
  assert.equal(api.totals().completedImages, 8)
  book.scenes[0].zh = '新内容'
  assert.throws(() => api.start('a', book), { status: 409 })
})
test('global hard stop is shared, persisted, and counts retry attempts', async (t) => {
  const alerts = []
  const root = mkdtempSync(join(tmpdir(), 'book-restart-'))
  const options = {
    root,
    provider: {
      ...fixture,
      async generateImage() {
        throw new ServiceError(502, 'failed')
      },
    },
    env: { ...config(), IMAGE_MONTH_LIMIT: 8 },
    alert: (...args) => alerts.push(args),
  }
  let api = service(options)
  const book = { ...(await api.story('a', input)), style: input.style }
  api.start('a', book)
  await finish(api, book.storyId)
  await api.close()
  api = service(options)
  assert.equal(api.totals().image, 8)
  assert.equal(api.quota('b').reason, '插画不足六页')
  assert.equal(api.quota('b').imageReason, '本月插画请求已用完')
  assert.equal(api.quota('b').planReason, '')
  assert.throws(() => api.start('a', book), { status: 429 })
  assert.equal(alerts.length, 1)
  await api.close()
  rmSync(root, { recursive: true, force: true })
})
test('provider quota stops all subsequent requests immediately', async (t) => {
  const api = setup(t, {
    provider: {
      ...fixture,
      async generateImage() {
        throw new ServiceError(402, exhausted)
      },
    },
  })
  const book = { ...(await api.story('a', input)), style: input.style }
  api.start('a', book)
  assert.equal((await finish(api, book.storyId)).message, exhausted)
  assert.equal(api.totals().image, 1)
  await assert.rejects(api.story('b', input), { status: 429 })
})
test('OpenAI adapter sends the card unchanged and uses only the first page as edit input', async () => {
  const calls = []
  const provider = openAI(config(), async (url, opts) => {
    calls.push([url, opts])
    return Response.json({ data: [{ b64_json: png.toString('base64') }] })
  })
  const args = { style: 'ink', character: '兔子红衣', scene: { zh: '找种子' } }
  await provider.generateImage(args)
  await provider.generateImage({ ...args, reference: png })
  assert(calls[0][0].endsWith('/images/generations'))
  assert(calls[1][0].endsWith('/images/edits'))
  assert(JSON.parse(calls[0][1].body).prompt.includes(args.character))
  assert(calls[1][1].body.get('prompt').includes(args.character))
  assert.equal(calls[1][1].body.get('image[]').size, png.length)
})
test('HTTP endpoints enforce owner login and do not echo private token or story card', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'book-http-'))
  const salt = 'aa'.repeat(24)
  const owner = { username: 'fixture', salt, hash: (await ownerHash('testing', salt)).toString('hex') }
  const { server, api } = createApp({
    owner,
    root,
    env: { ...config(), OPENAI_API_KEY: 'fake-private-token' },
    provider: fixture,
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    server.close()
    await api.close()
    rmSync(root, { recursive: true, force: true })
  })
  const base = 'http://127.0.0.1:' + server.address().port + '/api/storybook/'
  const login = (password, username = 'fixture') =>
    fetch(base + 'login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
  assert.equal((await login('invalid')).status, 401)
  assert.equal((await login('testing', 'other')).status, 401)
  assert.equal((await fetch(base + 'quota')).status, 401)
  const caps = await fetch(base + 'limits')
  assert.equal(caps.status, 200)
  assert.deepEqual(await caps.json(), {
    dailyLessons: 2,
    dailyBooks: 2,
    monthlyBooks: 10,
    monthlyText: 100,
    monthlyImages: 100,
  })
  const session = await login('testing')
  assert.equal(session.status, 200)
  const cookie = session.headers.get('set-cookie').split(';')[0]
  assert.match(session.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/)
  assert.equal((await fetch(base + 'quota', { headers: { cookie } })).status, 200)
  const post = (cookie, origin) =>
    fetch(base + 'story', {
      method: 'POST',
      body: JSON.stringify(input),
      headers: {
        cookie,
        'content-type': 'application/json',
        ...(origin && { origin }),
      },
    })
  assert.equal((await post('bad')).status, 401)
  assert.equal((await post(cookie, 'https://example.test')).status, 403)
  const response = await post(cookie)
  assert.equal(response.status, 200)
  const saved = await response.text()
  assert.doesNotMatch(saved, /fake-private-token|character/)
  const b = JSON.parse(saved)
  api.start('owner', { ...b, style: input.style, page: 0 })
  for (let i = 0; i < 50 && api.progress('owner', b.storyId).running; i++) await delay(10)
  const file = new URL('/storybook-images/' + b.storyId + '/0.png', base)
  const previewUrl = file.href + '?preview=read'
  assert.equal((await fetch(previewUrl)).status, 401)
  const tinyUrl = file.href + '?preview=tiny'
  assert.equal((await fetch(tinyUrl)).status, 401)
  const [preview, mini] = await Promise.all(
    [previewUrl, tinyUrl].map((url) => fetch(url, { headers: { cookie } })),
  )
  const thumbnail = Buffer.from(await mini.arrayBuffer())
  assert.equal(mini.headers.get('cache-control'), 'no-store')
  assert.equal(thumbnail.readUInt16BE(0), 0xffd8)
  assert(thumbnail.length < 10000)
  assert.equal(preview.headers.get('content-type'), 'image/jpeg')
  assert.equal(preview.headers.get('cache-control'), 'no-store')
  const compressed = Buffer.from(await preview.arrayBuffer())
  assert.equal(compressed.subarray(0, 2).toString('hex'), 'ffd8')
  assert.deepEqual(Buffer.from(await (await fetch(file, { headers: { cookie } })).arrayBuffer()), png)
  assert.equal((await post(cookie)).status, 200)
  assert.equal((await post(cookie)).status, 429)
  const logout = await fetch(base + 'logout', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: '{}',
  })
  assert.equal(logout.status, 200)
  assert.equal((await post(cookie)).status, 401)
  for (const path of ['story', 'images', 'plan', 'register']) {
    const r = await fetch(base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    })
    assert.equal(r.status, 401)
  }
  assert.equal((await fetch(base + 'images?storyId=abc')).status, 401)
  assert.equal((await fetch(new URL('/storybook-images/' + 'a'.repeat(36) + '/0.png', base))).status, 401)
  for (let i = 0; i < 6; i++) assert.equal((await login('wrong')).status, 401)
  assert.equal((await login('testing')).status, 429)
})
test('unsupported reference uses exactly one metered prompt-only retry', async (t) => {
  const seen = []
  const api = setup(t, {
    provider: {
      ...fixture,
      async generateImage({ reference }) {
        seen.push(!!reference)
        if (reference) throw new ServiceError(415, 'unsupported')
        return png
      },
    },
  })
  const book = { ...(await api.story('a', input)), style: input.style }
  api.start('a', book)
  assert.equal((await finish(api, book.storyId)).urls.filter(Boolean).length, 8)
  assert.deepEqual(seen, [false, true, false, false, false, false, false, false, false])
  assert.equal(api.totals().image, 9)
})
test('a throttled job retains pictures and resumes without redrawing finished pages', async (t) => {
  let attempts = 0
  const api = setup(t, {
    provider: {
      ...fixture,
      async generateImage() {
        if (++attempts === 3) throw new ServiceError(429, '稍后继续')
        return png
      },
    },
  })
  const book = { ...(await api.story('a', input)), style: input.style }
  api.start('a', book)
  const paused = await finish(api, book.storyId)
  assert.equal(paused.urls.filter(Boolean).length, 2)
  assert.equal(paused.message, '稍后继续')
  api.start('a', book)
  assert.equal((await finish(api, book.storyId)).urls.filter(Boolean).length, 8)
  assert.equal(attempts, 9)
})
test('lesson plans are gated and share the text budget, with no answer history', async (t) => {
  const plan = { topic: '种子', goal: '知道发芽需要水', ageGroup: '3-4', en: false }
  const off = setup(t, { env: { ...config(), STORYBOOK_ENABLED: 'no' } })
  await assert.rejects(off.plan('a', plan), { status: 503 })
  const provider = {
    ...fixture,
    generatePlan: async () => ({
      lines: ['小兔种树', '猜一猜', '再试试', '讲一讲'],
      tasks: Array(2).fill({
        options: ['水', '石子'],
        answer: 0,
        hint: '它渴了',
        feedback: '水能帮助种子发芽',
      }),
    }),
  }
  const api = setup(t, { provider })
  await assert.rejects(api.plan('a', { ...plan, topic: '真人照片' }), { status: 400 })
  assert.equal((await api.plan('a', plan)).tasks.length, 2)
  await api.plan('a', plan)
  await assert.rejects(api.plan('a', plan), { status: 429 })
  assert.equal(api.totals().text, 2)
  assert.equal(api.totals().image, 0)
  assert.equal(api.quota('a').daily, 2)
})
test('the platform credit_balance_exhausted response stops generation', async () => {
  const provider = openAI(config(), async () =>
    Response.json({ error: { code: 'credit_balance_exhausted' } }, { status: 429 }),
  )
  await assert.rejects(provider.generateStory(input, false), { status: 402 })
})
test('production host requires same-origin login and secure, expiring owner sessions', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'kb-owner-'))
  const salt = '00'.repeat(24)
  const owner = { username: 'test', salt, hash: (await ownerHash('test-only', salt)).toString('hex') }
  let clock = Date.now()
  const { server, api } = createApp({
    root,
    env: { ...config(), SITE_ORIGIN: 'https://books.example' },
    owner,
    provider: fixture,
    now: () => clock,
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    server.close()
    await api.close()
    rmSync(root, { recursive: true, force: true })
  })
  const { request } = await import('node:http')
  const send = (endpoint, origin, cookie = '') =>
    new Promise((resolve, reject) => {
      const req = request(
        {
          port: server.address().port,
          host: '127.0.0.1',
          path: '/api/storybook/' + endpoint,
          method: endpoint === 'login' ? 'POST' : 'GET',
          headers: {
            host: 'books.example',
            cookie,
            'content-type': 'application/json',
            ...(origin && { origin }),
          },
        },
        (r) => {
          r.resume()
          resolve({ status: r.statusCode, cookie: r.headers['set-cookie']?.[0] })
        },
      )
      req.on('error', reject)
      req.end(endpoint === 'login' ? JSON.stringify({ username: 'test', password: 'test-only' }) : undefined)
    })
  assert.equal((await send('login')).status, 403)
  assert.equal((await send('login', 'http://books.example')).status, 403)
  const login = await send('login', 'https://books.example')
  assert.match(login.cookie, /^__Host-kb_owner=.*Secure$/)
  const cookie = login.cookie.split(';')[0]
  assert.equal((await send('quota', null, cookie)).status, 200)
  clock += 9 * 3600000
  assert.equal((await send('quota', null, cookie)).status, 401)
})
