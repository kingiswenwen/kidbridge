import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, existsSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { createApp } from '../../server/http.mjs'
import { service } from '../../server/service.mjs'
import { ownerHash } from '../../server/owner.mjs'
import { chinese, validateInput, validateScenes, openAI, ServiceError } from '../../server/provider.mjs'
import { config, fixture, input, png } from './fixture.mjs'

function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kb-family-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
function isolated(t, extra = {}) {
  const root = temp(t)
  const options = { root, env: config(), provider: fixture, alert() {}, ...extra }
  const api = service(options)
  t.after(() => api.close())
  return { api, root, options }
}
async function waiting(api, id) {
  for (let i = 0; i < 100; i++) {
    const info = api.progress('owner', id)
    if (!info.running) return info
    await sleep(10)
  }
  assert.fail('illustration did not finish')
}
const draft = async (api) => ({ ...(await api.story('owner', input)), style: input.style })

test('punctuation, character controls and model prompt are consistent', async () => {
  assert.equal(chinese('你好, 3.5厘米! 月亮呢?', 40), '你好，3.5厘米！月亮呢？')
  assert.equal(chinese('小兔，快来！', 40), '小兔，快来！')
  for (const patch of [
    { color: 'undefined' },
    { pronoun: 'test' },
    { animal: 'constructor' },
    { animal: [] },
    { age: 5 },
    { science: 1 },
  ]) {
    assert.throws(() => validateInput({ ...input, ...patch }), { status: 400 })
  }
  const messages = []
  const provider = openAI(config(), async (url, opts) => {
    messages.push(JSON.parse(opts.body).messages)
    return Response.json({ choices: [{ message: { content: '{}' } }] })
  })
  await provider.generateStory(
    validateInput({ ...input, age: 4, animal: 'hedgehog', color: 'blue', idea: '月亮变圆' }),
  )
  const system = messages[0][0].content
  for (const word of ['小刺猬', '蓝色', '月相', '4岁', 'they', '标点']) assert(system.includes(word))
  assert(!system.includes('月亮变圆'))
})

test('pause drains the active page, restart skips it, redraw uses the latest revision and preserves the original on error', async (t) => {
  let count = 0,
    shouldFail = false
  const { api, root } = isolated(t, {
    provider: {
      ...fixture,
      async generateImage() {
        count++
        await sleep(10)
        if (shouldFail) throw new ServiceError(429, '稍后再试')
        return Buffer.concat([png, Buffer.from([count])])
      },
    },
  })
  const b = await draft(api),
    storyId = b.storyId
  assert.equal(api.progress('owner', storyId).started, false)
  const info = api.start('owner', b)
  assert(info.running && info.started)
  assert.equal(info.currentPage, 0)
  assert.throws(() => api.pause('other', { storyId }), { status: 404 })
  assert.throws(() => api.erase('owner', { storyId, confirm: true }), { status: 409 })
  assert(api.pause('owner', { storyId }).pausing)
  const first = await waiting(api, storyId)
  assert.equal(first.urls.filter(Boolean).length, 1)
  assert(!first.pausing)
  assert.throws(() => api.start('owner', { ...b, redraw: true }), { status: 400 })
  const redraw = { ...b, redraw: true, page: 0, expectedVersion: first.versions[0] }
  assert.throws(() => api.start('owner', { ...redraw, expectedVersion: 0 }), { status: 409 })
  assert.throws(() => api.start('other', redraw), { status: 404 })
  const path = join(root, 'images', storyId, '0.png')
  const old = readFileSync(path)
  const beforeFailure = api.quota('owner')
  shouldFail = true
  api.start('owner', redraw)
  const failure = await waiting(api, storyId)
  assert(failure.message)
  assert.equal(api.quota('owner').imageRemaining, beforeFailure.imageRemaining)
  assert.equal(api.quota('owner').requestRemaining, beforeFailure.requestRemaining - 1)
  assert.deepEqual(readFileSync(path), old)
  shouldFail = false
  api.start('owner', redraw)
  api.start('owner', redraw)
  const after = await waiting(api, storyId)
  assert.equal(count, 3)
  assert.notDeepEqual(readFileSync(path), old)
  assert(after.versions[0] > first.versions[0])
  assert.throws(() => api.start('owner', redraw), { status: 409 })
  api.start('owner', b)
  assert.equal((await waiting(api, storyId)).urls.filter(Boolean).length, 8)
  assert.equal(count, 10)
  assert.equal(api.assets('owner')[0].images, 8)
  assert.deepEqual(api.assets('other'), [])
})

test('old scene hashes still allow fixing missing pages, edits after illustration stay locked', async (t) => {
  const { api, root } = isolated(t)
  const book = await draft(api)
  book.scenes[1].zh = '早上, 种子醒了!'
  const old = validateScenes(book.scenes, input, true)
  const db = new DatabaseSync(join(root, 'usage.sqlite'))
  db.prepare('UPDATE books SET sceneHash=? WHERE id=?').run(
    createHash('sha256').update(JSON.stringify(old)).digest('hex'),
    book.storyId,
  )
  db.close()
  api.start('owner', { ...book, page: 1 })
  assert((await waiting(api, book.storyId)).urls[1])
  book.scenes[0].zh = '不能换掉整本。'
  assert.throws(() => api.start('owner', book), { status: 409 })
})

test('server erasure requires explicit owner action, clears files and content, keeps spent quota', async (t) => {
  const { api, root } = isolated(t)
  const b = await draft(api),
    storyId = b.storyId
  api.start('owner', { ...b, page: 0 })
  await waiting(api, storyId)
  const before = api.quota('owner')
  assert.throws(() => api.erase('owner', { storyId }), { status: 400 })
  assert.throws(() => api.erase('owner', { storyId: '../', confirm: true }), { status: 400 })
  assert.throws(() => api.erase('other', { storyId, confirm: true }), { status: 404 })
  assert(api.erase('owner', { storyId, confirm: true }).erased)
  assert(!existsSync(join(root, 'images', storyId)))
  assert.throws(() => api.progress('owner', storyId), { status: 404 })
  assert.deepEqual(api.quota('owner'), before)
  assert.deepEqual(api.assets('owner'), [])
  assert.throws(() => api.erase('owner', { storyId, confirm: true }), { status: 404 })
  await draft(api)
  await assert.rejects(draft(api), { status: 429 })
  assert.equal(api.quota('owner').monthly, 8)
})

test('owner password changes survive restart, expire all sessions and preserve origin protection', async (t) => {
  const root = temp(t)
  const salt = 'fa'.repeat(24)
  const before = 'fixture original',
    after = 'fixture changed 123'
  const owner = { username: 'preview', salt, hash: (await ownerHash(before, salt)).toString('hex') }
  async function boot() {
    const { api, server } = createApp({ root, env: config(), provider: fixture, owner })
    await new Promise((done) => server.listen(0, '127.0.0.1', done))
    let closed = false
    const close = async () => {
      if (!closed) {
        closed = true
        await new Promise((done) => server.close(done))
        await api.close()
      }
    }
    t.after(close)
    const endpoint = 'http://127.0.0.1:' + server.address().port + '/api/storybook/'
    function call(path, body, cookie = '', origin) {
      return fetch(endpoint + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'content-type': 'application/json', cookie, ...(origin ? { origin } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      })
    }
    const login = (password) => call('login', { username: 'preview', password })
    return { call, close, login }
  }
  const { call, login, close } = await boot()
  for (const name of ['password', 'pause', 'erase', 'assets'])
    assert.equal((await call(name, name === 'assets' ? null : {})).status, 401)
  const first = await login(before)
  const cookie = first.headers.get('set-cookie').split(';')[0]
  const other = (await login(before)).headers.get('set-cookie').split(';')[0]
  const profile = await first.json()
  assert(
    profile.features.password && profile.features.erase && profile.features.redraw && profile.features.pause,
  )
  assert.equal(profile.quota.planRemaining, 2)
  const body = { password: after, currentPassword: before }
  assert.equal((await call('password', body, cookie, 'https://elsewhere.invalid')).status, 403)
  assert.equal((await call('password', { ...body, password: 'short' }, cookie)).status, 400)
  assert.equal((await call('password', { ...body, currentPassword: 'wrong' }, cookie)).status, 401)
  assert.equal((await call('password', body, cookie)).status, 200)
  assert.equal((await call('assets', null, other)).status, 401)
  assert.equal((await call('quota', null, cookie)).status, 401)
  const stored = join(root, 'owner-override.json')
  assert.equal(statSync(stored).mode & 0o777, 0o600)
  assert(!readFileSync(stored, 'utf8').includes(after))
  await close()
  const next = await boot()
  assert.equal((await next.login(before)).status, 401)
  assert.equal((await next.login(after)).status, 200)
})

test('cancellation returns one credit and a refreshed client can resume without duplicate work', async (t) => {
  let attempts = 0
  const { api } = isolated(t, {
    provider: {
      ...fixture,
      async generateImage({ signal }) {
        if (++attempts > 1) return png
        return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
      },
    },
  })
  const b = await draft(api)
  const before = api.quota('owner')
  api.start('owner', b)
  assert(api.progress('owner', b.storyId).running)
  api.pause('owner', { storyId: b.storyId, cancel: true })
  const stopped = await waiting(api, b.storyId)
  assert.match(stopped.message, /取消/)
  assert.equal(stopped.urls.filter(Boolean).length, 0)
  assert.equal(api.quota('owner').imageRemaining, before.imageRemaining)
  api.start('owner', { ...b, page: 0 })
  assert((await waiting(api, b.storyId)).urls[0])
  assert.equal(attempts, 2)
  assert.equal(api.quota('owner').imageRemaining, before.imageRemaining - 1)
})

test('illustrations bind the current page, exclude unrelated moons and accept corrections', async () => {
  const prompts = []
  const provider = openAI(config(), async (_, opts) => {
    prompts.push(JSON.parse(opts.body).prompt)
    return Response.json({ data: [{ b64_json: png.toString('base64') }] })
  })
  for (const zh of ['栗栗寻找另一只雨靴。', '栗栗仰头看弯月。'])
    await provider.generateImage({
      character: '小刺猬',
      style: 'cartoon',
      scene: { zh },
      page: 2,
      correction: '保留围巾',
    })
  for (const word of ['第2页', '固定主角', '小刺猬', '隐藏目标', '保留围巾', '不要出现月亮'])
    assert(prompts[0].includes(word))
  assert(!prompts[1].includes('不要出现月亮'))
})

test('page-specific illustration rules exclude spoilers and preserve totals and tracks', async () => {
  const { pageConstraints } = await import('../../server/provider.mjs')
  const scenes = [
    '小兔找到一只红雨靴。',
    '小兔看到两枚鞋印。',
    '两只红雨靴合成一双。',
    '它听到响声。',
    '小刺猬跑来和小兔玩。',
  ].map((zh) => ({ zh }))
  assert.match(pageConstraints(scenes, 0, '小兔'), /禁止提前出现.*刺猬/)
  assert.match(pageConstraints(scenes, 1, '小兔'), /两枚鞋印.*|鞋底纹/)
  assert.match(pageConstraints(scenes, 2, '小兔'), /两只红雨靴/)
  assert.match(pageConstraints(scenes, 2, '小兔'), /不能多画第三只/)
  assert.match(pageConstraints(scenes, 4, '小兔'), /画全.*刺猬/)
  assert.doesNotMatch(pageConstraints(scenes, 0, '小刺猬，黄围巾'), /禁止提前出现.*刺猬/)
})

test('job id survives refresh, deduplicates, scopes results and clears payload on save', async (t) => {
  const { api } = isolated(t)
  const args = { id: 'b'.repeat(36), kind: 'story', input }
  assert.equal(api.submit('owner', args).state, 'running')
  assert.equal(api.submit('owner', args).state, 'running')
  assert.throws(() => api.submit('owner', { ...args, input: { ...input, idea: '别的故事' } }), {
    status: 409,
  })
  assert.throws(() => api.jobStatus('other', args.id), { status: 404 })
  await sleep(30)
  const done = api.jobStatus('owner', args.id)
  assert.equal(done.state, 'done')
  assert.equal(done.data.scenes.length, 8)
  assert.equal(api.submit('owner', args).data.storyId, done.data.storyId)
  assert.equal(api.totals().text, 1)
  assert.equal(api.jobStatus('owner', args.id, true).state, 'saved')
  assert.equal(api.jobStatus('owner', args.id).data, undefined)
  assert.equal(api.submit('owner', args).state, 'saved')
  assert.equal(api.totals().text, 1)
})

test('six illustrations settle six credits, a failed redraw releases one, history has no story text', async (t) => {
  let fail = false
  const { api } = isolated(t, {
    provider: {
      ...fixture,
      async generateImage() {
        if (fail) throw new ServiceError(429, '稍后再试')
        return png
      },
    },
  })
  const book = { ...(await api.story('owner', { ...input, pages: 6 })), style: input.style }
  const before = api.quota('owner')
  api.start('owner', book)
  const result = await waiting(api, book.storyId)
  assert.equal(result.urls.filter(Boolean).length, 6)
  const after = api.quota('owner')
  assert.equal(before.imageRemaining - after.imageRemaining, 6)
  assert.equal(after.accounting.netImages, 6)
  assert.deepEqual(
    after.ledger.filter((x) => x.kind === 'image' && x.state === 'spent').map((x) => x.page),
    [6, 5, 4, 3, 2, 1],
  )
  fail = true
  api.start('owner', { ...book, page: 4, redraw: true, expectedVersion: result.versions[4] })
  await waiting(api, book.storyId)
  const final = api.quota('owner')
  assert.equal(final.imageRemaining, after.imageRemaining)
  assert.equal(final.accounting.returned, 1)
  assert.equal(final.ledger[0].kind, 'redraw')
  assert.equal(final.ledger[0].state, 'returned')
  assert(!JSON.stringify(final.ledger).includes(book.title))
  assert.deepEqual(api.quota('other').ledger, [])
})

test('page directions are validated and bound to the requested page only', async (t) => {
  const calls = []
  const { api } = isolated(t, {
    provider: {
      ...fixture,
      async generateImage(params) {
        calls.push(params)
        return png
      },
    },
  })
  const b = await draft(api)
  const notes = Array(8).fill('')
  notes[4] = '小刺猬必须出现，红雨靴一共两只。'
  assert.throws(() => api.start('owner', { ...b, notes: ['长度不符'] }), { status: 400 })
  assert.throws(() => api.start('owner', { ...b, notes: notes.map(() => '<bad>') }), { status: 400 })
  assert.equal(api.progress('owner', b.storyId).started, false)
  api.start('owner', { ...b, notes })
  await waiting(api, b.storyId)
  assert.equal(calls.length, 8)
  for (const item of calls) assert.equal(item.correction, notes[item.page - 1].normalize('NFKC'))
})

test('completed result survives a restart, expires without regenerating or releasing a successful book', async (t) => {
  let time = Date.now()
  const root = temp(t)
  const opts = { root, env: config(time), provider: fixture, now: () => time }
  let api = service(opts)
  const args = { id: 'c'.repeat(36), kind: 'story', input }
  api.submit('owner', args)
  await api.close()
  api = service(opts)
  t.after(() => api.close())
  assert.equal(api.jobStatus('owner', args.id).state, 'done')
  time += 3600001
  assert.equal(api.jobStatus('owner', args.id).state, 'expired')
  assert.equal(api.submit('owner', args).data, undefined)
  assert.equal(api.totals().text, 1)
})

test('animal tracks remain visible on page 3 and the apple is visible in the closing scene', async () => {
  const { pageConstraints } = await import('../../server/provider.mjs')
  const scenes = [
    '小兔出门。',
    '它在寻找苹果。',
    '泥地上出现一串小脚印。',
    '前面有个篮子。',
    '它找到了苹果。',
    '朋友们围成圈，分享红苹果。',
  ].map((zh) => ({ zh }))
  const cue = (i) => pageConstraints(scenes, i, '小兔')
  assert.match(cue(2), /必须画出.*小爪印.*末端完整.*四枚.*小圆趾垫.*不要脚掌轮廓、鞋底纹、防滑横条/)
  assert.doesNotMatch(cue(1), /必须清晰可见的实物：苹果/)
  assert.match(cue(5), /结尾.*苹果/)
  assert.match(pageConstraints([{ zh: '雨靴留下两个鞋印。' }], 0, '小兔'), /鞋底纹/)
})

test('usable quota takes the lower daily or monthly limit, separate from public caps', async (t) => {
  const { api } = isolated(t, {
    env: { ...config(), DAILY_PLAN_LIMIT: 10, TEXT_MONTH_LIMIT: 8, IMAGE_MONTH_LIMIT: 13 },
  })
  const q = api.quota('owner')
  assert.equal(api.publicLimits().dailyLessons, 10)
  assert.equal(q.dailyLessonRemaining, 10)
  assert.equal(q.planRemaining, 8)
  assert.equal(q.availableImages, 13)
  const b = await draft(api)
  assert.equal(api.quota('owner').planRemaining, 7)
  assert.equal(api.quota('owner').dailyLessonRemaining, 10)
  api.start('owner', { ...b, page: 0 })
  await waiting(api, b.storyId)
  assert.equal(api.quota('owner').availableImages, 12)
})

test('timeout releases the lesson, retains request and receipt, never returns a draft or replays a submitted job', async (t) => {
  let calls = 0
  const { api } = isolated(t, {
    provider: {
      ...fixture,
      generatePlan: async () => {
        calls++
        throw new DOMException('timeout', 'TimeoutError')
      },
    },
  })
  const args = {
    id: 'd'.repeat(36),
    kind: 'plan',
    input: { en: false, ageGroup: '3-4', topic: '小树', goal: '认识种子' },
  }
  const before = api.quota('owner')
  api.submit('owner', args)
  await sleep(10)
  const job = api.submit('owner', args)
  assert.equal(calls, 1)
  assert.equal(job.state, 'failed')
  assert.equal(job.data, undefined)
  assert.equal(job.error.status, 504)
  assert.equal(job.charge.failure, 'timeout')
  assert.equal(job.charge.requests, 1)
  const after = api.quota('owner')
  assert.equal(after.ledger[0].ref, args.id.slice(0, 8))
  assert.equal(after.ledger[0].delivery, 'failed')
  assert.equal(after.ledger[0].state, 'returned')
  assert.equal(after.dailyLessonRemaining, before.dailyLessonRemaining)
  assert.equal(after.textRemaining, before.textRemaining - 1)
  assert.equal(api.jobStatus('owner', args.id, true).state, 'failed')
  assert.equal(api.quota('owner').ledger[0].delivery, 'failed')
})
test('only pre-send errors retry automatically and an eventual success links one local receipt', async (t) => {
  let calls = 0
  const provider = openAI(config(), async () => {
    if (++calls === 1)
      throw Object.assign(new Error('connect'), { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } })
    const data = await fixture.generatePlan({ topic: '天平小商店' })
    return Response.json({ choices: [{ message: { content: JSON.stringify(data) } }] })
  })
  const { api } = isolated(t, { provider })
  const job = {
    id: 'e'.repeat(36),
    kind: 'plan',
    input: { topic: '天平小商店', goal: '比较水果', en: false, ageGroup: '5-6' },
  }
  api.submit('owner', job)
  for (let i = 0; i < 100 && api.jobStatus('owner', job.id).state === 'running'; i++) await sleep(10)
  const done = api.jobStatus('owner', job.id)
  assert.equal(done.state, 'done')
  assert.equal(done.charge.settlement, 'spent')
  assert.equal(calls, 2)
  assert.equal(api.quota('owner').ledger[0].requests, 1)
  api.jobStatus('owner', job.id, true)
  assert.equal(api.quota('owner').ledger[0].delivery, 'saved')
})

test('low image headroom is scoped to new books and does not block lessons or the last single images', async (t) => {
  for (const slots of [1, 2]) {
    const { api } = isolated(t, { env: { ...config(), IMAGE_MONTH_LIMIT: slots } })
    const q = api.quota('owner')
    assert.equal(q.reason, '插画不足六页')
    assert.equal(q.imageReason, '')
    assert.equal(q.availableImages, slots)
    assert.equal(q.availableBooks, 0)
    assert.equal(q.planReason, '')
    assert(q.planRemaining > 0)
  }
})
