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
import { countFor, countIssue } from '../../server/countLesson.mjs'
import { chinese, clean, familyActivity, familyFormat, openAI } from '../../server/provider.mjs'
import { validateTeaching } from '../../server/activity.mjs'
import { personalGoal, personalRequest } from '../../web/src/learning.js'

function task() {
  return {
    id: randomUUID(),
    kind: 'plan',
    guardian: true,
    input: personalRequest('为什么月亮会变瘦？', false, 5, '观察月亮'),
  }
}
async function start(t, cap, invalid = false, monthly = 100, acceptance = false, respond) {
  const root = mkdtempSync(join(tmpdir(), 'kb-guardian-'))
  const env = {
    ...config(),
    FAMILY_TRIAL_REQUESTS: cap,
    FAMILY_TRIAL_MODE: acceptance ? 'acceptance' : 'trial',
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
        choices: [
          {
            message: {
              content: JSON.stringify(
                invalid ? {} : respond ? respond(data) : mockDesign({ ...task().input }),
              ),
            },
          },
        ],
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
  assert.deepEqual(a.data, { edition, state: 'ready', attemptsLeft: 3 })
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

test('acceptance mode keeps duplicate protection but allows repeated lessons in the same browser', async (t) => {
  const { session, request, requests, result } = await start(t, 'unlimited', false, 'unlimited', true)
  const { cookie } = await session()
  for (let i = 0; i < 6; i++) {
    const body = task()
    assert.equal((await request('family/jobs', cookie, body)).status, 200)
    assert.equal((await result(cookie, body.id)).state, 'done')
    assert.equal((await request('family/jobs', cookie, body)).data.state, 'done')
    assert.equal(requests.length, i + 1)
  }
  assert.deepEqual((await session(cookie)).data, { edition, state: 'limited', acceptance: true })
})
test('the family b/p request accepts a kitten scene but never an invented ordering or a pronunciation key', async (t) => {
  const story = {
    opening: '小猫从口袋里掏出闪亮的卡片。',
    cover: { focus: 'cat', accent: 'book', palette: 'meadow', layout: 'hills' },
  }
  let data = story
  const { session, request, requests, result } = await start(t, 10, false, 20, true, () => data)
  const { cookie } = await session()
  const topic = '孩子4岁喜欢小猫，拼音b和p总是分不清，ba和pa读起来也混怎么办？'
  async function generate() {
    const job = task()
    job.input = personalRequest(topic, false, 4, '感受送气的区别。')
    assert.equal((await request('family/jobs', cookie, job)).status, 200)
    return result(cookie, job.id)
  }
  const first = await generate()
  assert.equal(first.state, 'done')
  assert.equal(requests.length, 1)
  assert.deepEqual(requests[0].response_format.json_schema.schema.required, ['opening', 'cover'])
  assert.equal(first.data.lines[0], story.opening)
  assert.deepEqual(first.data.tasks[0].options, ['八 bā', '趴 pā'])
  assert.deepEqual(first.data.tasks[1].options, ['波 bō', '坡 pō'])
  const unchecked = structuredClone(first.data)
  unchecked.tasks[0] = {
    kind: 'order',
    options: ['ba-小鸟', 'Pa-蛋糕', 'pa-恐龙蛋'],
    hint: '试一试。',
    feedback: '排好了。',
  }
  assert.throws(() => validateTeaching(unchecked.lines, unchecked.tasks, unchecked.coach, false), {
    status: 400,
  })
  for (const invalid of [
    { ...story, opening: '小猫把小鸟读作 ba，蛋糕读作 Pa。' },
    { ...story, first: { kind: 'order', options: ['ba-小鸟', 'Pa-蛋糕', 'pa-恐龙蛋'] } },
  ]) {
    data = invalid
    const rejected = await generate()
    assert.equal(rejected.state, 'failed')
    assert.equal(rejected.data, undefined)
    assert.equal(rejected.charge.settlement, 'returned')
  }
})
test('the structured sharing story cannot choose the arithmetic or override the user’s inventory', async (t) => {
  let bad = false
  const { session, request, requests, result } = await start(t, 10, false, 20, true, () => ({
    title: '香蕉野餐会',
    topicAnchor: '香蕉',
    concept: '香蕉',
    opening: bad ? '每人拿9根香蕉。' : '松鼠带来了香蕉。',
    reflection: '为什么要这样摆呢？',
    home: '和家人试试怎么分袜子吧。',
    practiceIntro: '看看每份一样多吗？',
    challengeIntro: '换个总数，自己试试吧。',
    cover: { focus: 'banana', accent: 'tree', layout: 'window', palette: 'meadow' },
  }))
  const { cookie } = await session()
  for (const reject of [false, true]) {
    bad = reject
    const job = task()
    job.input.topic = '8 根香蕉分给 3 位朋友，剩下的也要分吗？'
    await request('family/jobs', cookie, job)
    const out = await result(cookie, job.id)
    if (reject) {
      assert.equal(out.state, 'failed')
      assert.equal(out.charge.settlement, 'returned')
      continue
    }
    assert.equal(out.state, 'done')
    assert.equal(requests[0].response_format.json_schema.strict, true)
    const brief = JSON.parse(requests[0].messages[1].content)
    assert.ok(brief.topic.includes('香蕉'))
    assert.doesNotMatch(brief.topic, /[38]/)
    assert.equal(out.data.tasks[0].target, 8)
    assert.equal(out.data.tasks[0].shares, 3)
    assert.match(out.data.lines[0], /松鼠/)
    assert.match(out.data.tasks[0].feedback, /3 × 2 \+ 2 = 8/)
  }
})
test('structured choice uses its own question and leaves the correct slot empty', async (t) => {
  const { session, request, result } = await start(t, 2, false, 20, true, (body) => {
    const b = mockDesign(task().input)
    const [first, transfer] = b.tasks
    const schema = body.response_format.json_schema.schema
    assert.deepEqual(schema.properties.first.properties.lab.enum, ['moon'])
    assert.equal(first.lab, 'moon')
    return {
      ...b,
      first,
      transfer: { ...transfer, incorrectClue: '想想月亮的亮面。', question: '月亮为什么看上去变瘦？' },
    }
  })
  const { cookie } = await session(),
    job = task()
  await request('family/jobs', cookie, job)
  const { data } = await result(cookie, job.id)
  assert.equal(data.lines[2], '月亮为什么看上去变瘦？')
  const task2 = data.tasks[1]
  assert.equal(task2.clues[task2.answer], '')
  assert(task2.clues.includes('想想月亮的亮面。'))
})

test('an English sharing story cannot introduce a single fruit before an eight-fruit board', async (t) => {
  const { session, request, result } = await start(t, 4, false, 10, true, (body) => {
    const pattern = body.response_format.json_schema.schema.properties.opening.pattern
    assert.match('This basket has bananas.', new RegExp(pattern))
    assert.doesNotMatch('A banana', new RegExp(pattern))
    return {
      title: 'Sharing Bananas',
      topicAnchor: 'bananas',
      concept: 'bananas',
      opening: 'Bunny found a big banana.',
      reflection: 'How did you check?',
      home: 'Tell an adult about sharing.',
      practiceIntro: 'Check the plates.',
      challengeIntro: 'Now try another game.',
      cover: { focus: 'banana', accent: 'tree', layout: 'window', palette: 'meadow' },
    }
  })
  const { cookie } = await session(),
    job = task()
  job.input = personalRequest('How can 3 friends share 8 bananas equally?', true, 5, 'Compare groups.')
  await request('family/jobs', cookie, job)
  const out = await result(cookie, job.id)
  assert.equal(out.state, 'failed')
  assert.equal(out.charge.failure, 'validation')
})

test('domestic connection probes retry only metadata, never the family body', async () => {
  const env = { ...config(), SITE_ORIGIN: 'https://kidbridge.wynsunny.cn' }
  let tries = 0
  const provider = openAI(env, async (url, opts) => {
    assert.match(url, /\/v1\/models\//)
    assert.equal(opts.method, 'GET')
    assert.equal(opts.body, undefined)
    if (++tries < 3) throw Error('network')
    return Response.json({ id: 'mock' })
  })
  await provider.prepareFamily()
  assert.equal(tries, 3)
  const offline = openAI(env, async () => {
    throw Error('offline')
  })
  await assert.rejects(offline.prepareFamily(), { status: 503 })
})
test('live workshop uses the checked board instead of accepting model positions', async (t) => {
  const { session, request, result } = await start(t, 5, false, 10, true, (body) => {
    const { properties } = body.response_format.json_schema.schema
    assert(!properties.first && !properties.tasks)
    return {
      title: '小兔的钟',
      opening: '小兔在树下看钟。',
      reflection: '你怎么分清两根针？',
      home: '和大人一起观察时钟。',
      cover: { focus: 'rabbit', accent: 'star', palette: 'meadow', layout: 'window' },
    }
  })
  const { cookie } = await session(),
    job = task()
  job.input.topic = '孩子总把3:30看成6点，怎样分清时针和分针？'
  await request('family/jobs', cookie, job)
  const { data } = await result(cookie, job.id)
  assert.equal(data.origin, 'model')
  assert.equal(data.tasks[0].workshop.h, 3)
  assert.match(data.tasks[0].feedback, /3 和 4 之间的正中间/)
})

test('family AI keeps the rocket or dinosaur in the narrative, board and a new problem suited to the goal', async (t) => {
  for (const [en, topic, goal, title, opening, motif] of [
    [
      false,
      '小兔坐火箭，11根香蕉平均分给3位朋友',
      '练习留下不够一轮的余数。',
      '火箭上的香蕉',
      '小兔带着香蕉坐火箭。',
      '火箭',
    ],
    [
      true,
      'A dinosaur shares 8 bananas among 3 friends.',
      'Check if everyone can get one more.',
      'Dinosaur Bananas',
      'A dinosaur picks bananas for friends.',
      'dinosaur',
    ],
  ]) {
    const { session, request, result } = await start(t, 10, false, 10, true, () => ({
      title,
      opening,
      reflection: en ? 'How did you check?' : '怎么检查呢？',
      home: en ? 'Try it with a grown-up.' : '和家人试一试。',
      practiceIntro: en ? 'Look at the groups.' : '看看每一份。',
      challengeIntro: en ? 'Try again independently.' : '独立试一试。',
      cover: { focus: 'banana', accent: en ? 'paw' : 'rocket', palette: 'meadow', layout: 'hills' },
    }))
    const { cookie } = await session(),
      job = task()
    job.input = personalRequest(topic, en, 5, goal)
    await request('family/jobs', cookie, job)
    const out = await result(cookie, job.id)
    assert.equal(out.state, 'done', JSON.stringify(out.error))
    const b = out.data
    assert.ok(b.lines[0].toLowerCase().includes(motif))
    assert.ok(b.lines[1].toLowerCase().includes(motif))
    assert.equal(b.tasks[0].target, en ? 8 : 11)
    assert.equal(b.tasks[1].target % 3 === 0, en)
    assert.notEqual(b.tasks[0].target, b.tasks[1].target)
  }
})

test('API only authors the arithmetic story, never the answer, and out-of-band prompts stop before dispatch', async (t) => {
  let unsafe = false
  const { session, request, result, requests } = await start(t, 10, false, 10, true, (body) => {
    assert(!body.response_format.json_schema.schema.properties.tasks)
    return {
      title: '小熊学减法',
      opening: '小熊在数果子。',
      reflection: '你是怎么倒着数的？',
      home: '和爸爸妈妈说说你的发现。',
      cover: { focus: 'rabbit', accent: 'star', palette: 'meadow', layout: 'window' },
      ...(unsafe && { tasks: [{ kind: 'choice', options: ['7', '8'], answer: 1 }] }),
    }
  })
  const { cookie } = await session()
  const job = task()
  job.input = personalRequest('7岁，18−9总算成7', false, 7, '用十格框检查。')
  for (const input of [
    { ...job.input, ageGroup: '5-6' },
    { ...job.input, topic: '算18−9−2' },
  ]) {
    assert.equal((await request('family/jobs', cookie, { ...job, input })).status, 400)
  }
  assert.equal(requests.length, 0)
  await request('family/jobs', cookie, job)
  const done = await result(cookie, job.id)
  assert.equal(done.data.tasks[0].options[0], '9')
  unsafe = true
  const id = randomUUID()
  await request('family/jobs', cookie, { ...job, id })
  assert.equal((await result(cookie, id)).state, 'failed')
})

test('dinosaur egg subtraction uses verified boards and rejects model-authored ordering and choices', async (t) => {
  let injected = false
  const { session, request, result, requests } = await start(t, 10, false, 10, true, () => ({
    title: '数数恐龙蛋',
    opening: '小恐龙想数清搬走后剩下的恐龙蛋。',
    reflection: '你是怎么数的？',
    home: '和家人一起说说你的方法。',
    cover: { focus: 'paw', accent: 'star', palette: 'meadow', layout: 'window' },
    ...(injected && {
      tasks: [
        { kind: 'order', options: ['先找到16颗蛋', '拿走8颗蛋', '数剩下的蛋'] },
        { kind: 'choice', options: ['现在是8颗蛋', '现在是16颗蛋'], answer: 0 },
      ],
    }),
  }))
  const { cookie } = await session()
  const goal = '让孩子先动手试一试，再说说自己的方法。用数轴倒退。拿走一步，十格框就少一个。恐龙和恐龙蛋'
  const job = task()
  job.input = personalRequest('有16颗恐龙蛋，拿走8颗，还剩几颗？', false, 7, goal)
  assert.equal((await request('family/jobs', cookie, job)).status, 200)
  const done = await result(cookie, job.id)
  const { strict, schema } = requests[0].response_format.json_schema
  assert.equal(strict, true)
  assert.deepEqual(Object.keys(schema.properties).sort(), ['cover', 'home', 'opening', 'reflection', 'title'])
  assert.equal(done.state, 'done', JSON.stringify(done.error))
  const { tasks, coach } = done.data
  const boards = [tasks[0], coach.support.task, tasks[1]]
  assert.deepEqual(
    boards.map((task) => task.workshop),
    [
      { type: 'subtraction', a: 16, b: 8 },
      { type: 'subtraction', a: 16, b: 6 },
      { type: 'subtraction', a: 17, b: 8 },
    ],
  )
  assert.deepEqual(
    boards.map((task) => task.options[task.answer]),
    ['8', '10', '9'],
  )
  injected = true
  const id = randomUUID()
  await request('family/jobs', cookie, { ...job, id })
  const failed = await result(cookie, id)
  assert.equal(failed.state, 'failed')
  assert.equal(failed.charge.failure, 'validation')
  assert.equal(failed.charge.settlement, 'returned')
  assert.equal(failed.data, undefined)
})

test('invalid and chained take-away stories stop before any provider request', async (t) => {
  const { session, request, requests } = await start(t, 10)
  const { cookie } = await session()
  for (const topic of [
    '有21颗恐龙蛋，拿走8颗，还剩几颗？',
    '有16颗恐龙蛋，拿走18颗，还剩几颗？',
    '有16颗恐龙蛋，拿走8颗，再拿走1颗，还剩几颗？',
  ]) {
    const input = personalRequest(topic, false, 7, '用十格框核对。')
    assert.equal((await request('family/jobs', cookie, { ...task(), input })).status, 400, topic)
  }
  assert.equal(requests.length, 0)
  assert.equal((await session(cookie)).data.attemptsLeft, 3)
})

test('time alone routes a train question to a checked clock and rejects a repeated misreading', async (t) => {
  let calls = 0
  const { session, request, result } = await start(t, 6, false, 10, true, (body) => {
    const { properties } = body.response_format.json_schema.schema
    assert.deepEqual(properties.cover.properties.focus.enum, ['train'])
    assert.match('A train leaves', new RegExp(properties.opening.pattern))
    assert.doesNotMatch(body.messages[1].content, /3:30|six/)
    assert(!properties.first)
    return {
      title: 'Train Clock',
      opening: ++calls === 1 ? 'The train clock says six.' : 'A train waits by the clock.',
      reflection: 'How did you set it?',
      home: 'Talk about clocks together.',
      cover: { focus: 'train', accent: 'star', palette: 'meadow', layout: 'window' },
    }
  })
  const { cookie } = await session()
  const job = task()
  job.input = personalRequest(
    'My 7-year-old loves trains and reads 3:30 as six.',
    true,
    7,
    'Observe the hands.',
  )
  await request('family/jobs', cookie, job)
  const { data } = await result(cookie, job.id)
  assert.equal(calls, 2)
  assert.deepEqual(data.tasks[0].workshop, { type: 'clock', h: 3, m: 30 })
  assert.match(data.lines[0], /train/)
  assert.match(data.lines[1], /3:30/)
})

test('device sync is same-site, bounded, revision checked and independent of AI calls', async (t) => {
  const { request, requests } = await start(t, 1)
  const sync = (body, origin) => request('family/sync', '', body, origin)
  const base = { action: 'create', access: 'a'.repeat(64), payload: 'B'.repeat(100) }
  assert.equal((await sync(base, 'https://example.org')).status, 403)
  assert.equal((await sync({ ...base, payload: 'x'.repeat(24577) })).status, 413)
  assert.equal((await sync(base)).data.version, 1)
  assert.equal((await sync({ ...base, action: 'read', access: '1'.repeat(64) })).status, 404)
  assert.equal((await sync({ ...base, action: 'read' })).data.payload, base.payload)
  assert.equal((await sync({ ...base, action: 'write', version: 1 })).data.version, 2)
  assert.equal((await sync({ ...base, action: 'write', version: 1 })).status, 409)
  assert.equal((await sync({ ...base, action: 'delete', version: 1 })).status, 409)
  assert.equal((await sync({ ...base, action: 'delete', version: 2 })).data.removed, true)
  assert.equal((await sync({ ...base, action: 'write', version: 2 })).status, 404)
  assert.equal(requests.length, 0)
})

test('comparison stories select an intact checked scene without copying teaching instructions', () => {
  for (const [en, topic, opening, transfer, invalid] of [
    [
      false,
      '孩子数到5总是漏数，怎么练？',
      '苹果滚向树下的篮子。',
      '风吹动树梢，苹果落到草地上。',
      '苹果和篮子排成一排。',
    ],
    [
      true,
      'My child leaves out one number when counting to five. How can we practise?',
      'Ducks waddle towards colorful umbrellas.',
      'The ducks splash by the pond.',
      'Ducks gather under umbrellas one by one.',
    ],
  ]) {
    const input = personalRequest(topic, en, 7, personalGoal(topic, en, 0))
    const route = familyActivity(input)
    const schema = familyFormat(input).json_schema.schema
    const { stories, cover } = schema.properties
    const fields = stories.items.properties
    const brief = route.brief(input, route.spec)
    assert.doesNotMatch(brief, /one apple per basket|one duck with one umbrella/i)
    assert.doesNotMatch(route.context(input.goal, en), /one[- ]to[- ]one|一一对应/i)
    assert.deepEqual([stories.minItems, stories.maxItems], [2, 2])
    assert.match(opening, new RegExp(fields.opening.pattern))
    assert.match(transfer, new RegExp(fields.transfer.pattern))
    assert.doesNotMatch(opening.replace(/苹果|Ducks/, '6'), new RegExp(fields.opening.pattern))
    const art = Object.fromEntries(
      Object.entries(cover.properties).map(([key, value]) => [key, value.enum[0]]),
    )
    const build = (...stories) => route.build(input, { stories, cover: art }, en ? clean : chinese)
    const good = { opening, transfer }
    const badStart = { opening: invalid, transfer }
    const badEnd = { opening, transfer: en ? 'There are more ducks.' : '苹果比篮子多。' }
    const lesson = build(badStart, good)
    assert.equal(lesson.lines[0], opening)
    assert.equal(lesson.coach.paths.challenge.intro, transfer)
    assert.equal(lesson.origin, 'model')
    assert(!Object.hasOwn(lesson, 'stories'))
    assert.deepEqual(lesson, build(good, badEnd))
    assert.deepEqual(lesson, build({ ...good, opening: 'https://example.org' }, good))
    assert.equal(build(badStart, badEnd), null)
    assert.equal(build(good), null)
  }
})

test('plain counting problems get a verified comparison without a material or two supplied counts', async (t) => {
  const { session, request, result, requests } = await start(t, 6, false, 10, true, (body) => {
    const { focus, accent } = body.response_format.json_schema.schema.properties.cover.properties
    const cover = { focus: focus.enum[0], accent: accent.enum[0], layout: 'hills', palette: 'meadow' }
    const story =
      cover.focus === 'apple'
        ? { opening: '苹果滚到篮子旁。', transfer: '新摘的苹果送到了。' }
        : body.messages[0].content.includes('English')
          ? { opening: 'Rabbits gather by the carrots.', transfer: 'The rabbits hop to the next field.' }
          : { opening: '小兔蹦到菜地找胡萝卜。', transfer: '新来的小兔在山坡上等着。' }
    // A bad alternative cannot replace the inventory or force another request.
    return { stories: [{ ...story, transfer: story.opening }, story], cover }
  })
  const { cookie } = await session()
  for (const [topic, a, b, check, object, labels] of [
    ['孩子数数时总是跳着数，比较哪一组多也靠猜…', 3, 5, [5, 6], 'rabbit', ['小兔', '胡萝卜']],
    ['孩子数到5时总会漏数，比较哪一组多也说不清，怎么办？', 5, 4, [4, 5], 'apple', ['苹果', '篮子']],
    [
      'My child skips one when counting objects up to 5. How can we practice?',
      5,
      4,
      [4, 5],
      'rabbit',
      ['rabbits', 'carrots'],
    ],
    [
      'My child guesses which group has more and skips numbers when counting to five.',
      5,
      3,
      [4, 5],
      'rabbit',
      ['rabbits', 'carrots'],
    ],
  ]) {
    const en = topic.startsWith('My')
    const input = personalRequest(topic, en, 7, personalGoal(topic, en, 0))
    const job = { ...task(), input }
    assert.equal((await request('family/jobs', cookie, job)).status, 200)
    const { state, data, charge } = await result(cookie, job.id)
    assert.equal(state, 'done', topic)
    assert.equal(charge.requests, 1)
    assert.deepEqual(requests.at(-1).response_format.json_schema.schema.required, ['stories', 'cover'])
    assert.doesNotMatch(requests.at(-1).messages[1].content, /\d|\b(?:two|five)\b/)
    assert.match(input.goal, /逐一点数.*一一对应|Count up to 5.*one-to-one/)
    assert.deepEqual([data.tasks[0].a, data.tasks[0].b], [a, b])
    assert.ok(data.coach.question.includes(String(a)) && data.coach.question.includes(String(b)))
    const boards = [data.tasks[0], data.coach.support.task, data.tasks[1]]
    assert.deepEqual(
      boards.map(({ a, b }) => [Math.min(a, b), Math.max(a, b)]),
      [[Math.min(a, b), 5], [3, 4], check],
    )
    assert.equal(new Set(boards.map((task) => [task.a, task.b].join('/'))).size, 3)
    assert.equal(data.tasks[1].a > data.tasks[1].b, a < b)
    const lines = [data.lines[1], data.coach.support.line, data.lines[2]]
    for (const [i, board] of boards.entries()) {
      assert.equal(board.kind, 'compare')
      assert.equal(board.object, object)
      assert.equal(board.direction, 'more')
      assert.deepEqual(
        data.coach.ideas.map((idea) => idea.label),
        labels,
      )
      assert.deepEqual(lines[i].match(/\d+/g).map(Number), [board.a, board.b])
      const winner = labels[board.a > board.b ? 0 : 1]
      assert.ok(board.feedback.includes(en ? 'more ' + winner : winner + '更多'))
    }
  }
})

test('the story may name the two visible groups without taking over their counts or winner', async (t) => {
  const cases = [
    [
      '数积木，孩子数到五时总会漏数，哪一组多？',
      '小兔摆出两组积木。',
      '小兔把积木排成了两排。',
      '小兔把两块积木排成两排。',
      '小兔的两组积木一样多。',
    ],
    [
      'Which group of blocks has more?',
      'Bunny sets out two groups of blocks.',
      'Bunny puts the blocks into two piles.',
      'Bunny puts two blocks in two piles.',
      'Bunny has two groups of blocks with one block each.',
    ],
  ]
  for (const [topic, first, second, ...wrong] of cases) {
    const en = topic.startsWith('Which')
    let opening = first
    const { session, request, result, requests } = await start(t, 8, false, 10, true, () => ({
      opening,
      cover: { focus: 'block', accent: 'rabbit', layout: 'hills', palette: 'meadow' },
    }))
    const { cookie } = await session()
    for (const sentence of [first, second, ...wrong]) {
      opening = sentence
      const job = { ...task(), input: personalRequest(topic, en, 7, personalGoal(topic, en, 0)) }
      await request('family/jobs', cookie, job)
      const out = await result(cookie, job.id)
      assert.doesNotMatch(requests.at(-1).messages[1].content, /五|\btwo\b/)
      if (wrong.includes(sentence)) {
        assert.equal(out.state, 'failed')
        assert.equal(out.charge.failure, 'validation')
        assert.equal(out.data, undefined)
      } else {
        assert.equal(out.state, 'done', sentence)
        assert.equal(out.charge.requests, 1)
        assert.equal(out.data.lines[0], sentence)
        assert.deepEqual(
          out.data.tasks.map(({ a, b }) => [a, b]),
          en
            ? [
                [4, 5],
                [6, 5],
              ]
            : [
                [5, 4],
                [4, 5],
              ],
        )
      }
    }
  }
})

test('counting milestones, named materials and other subjects stay distinct from supplied group sizes', () => {
  for (const topic of [
    '哪组多？',
    '数量比较',
    '数数',
    '孩子数到了５总是漏数。',
    '从1数到5会漏掉4，哪一组多？',
    '孩子总数不清，比较哪组多只能猜。',
    '孩子数到5时会漏掉数字4，比较哪一组多也靠猜。',
    '7岁数到十老是跳着数，怎么办？',
    '用积木比较数量',
    'Compare two groups.',
    'My 7-year-old skips 4 when counting from 1 to 5.',
  ]) {
    const spec = countFor({ topic })
    assert.equal(spec?.kind, 'compare', topic)
    assert.equal(spec.a + spec.b, 5)
    assert.notEqual(spec.a, spec.b)
    assert.equal(countIssue({ topic }), '')
  }
  const smaller = countFor({ topic: '数到5总漏数，一组4个，另一组2个，哪组少？' })
  assert.deepEqual([smaller.a, smaller.b, smaller.direction], [4, 2, 'fewer'])
  for (const topic of [
    '两组苹果，哪一组多？',
    '用恐龙蛋练习数数，16−8 怎么算？',
    '哪组种子得到的水更多？',
    'Which group has more grapes?',
    'Which group has more after sharing equally?',
    'How do I read a clock at 5:30?',
    'Tell me more about trains.',
  ]) {
    assert.equal(countFor({ topic }), null, topic)
    assert.equal(countIssue({ topic }), '', topic)
  }
})

test('partial, tied and out-of-range boards give an actionable error before reserving any requests', async (t) => {
  const { session, request, requests } = await start(t, 3)
  const { cookie } = await session()
  for (const topic of [
    '数到5总漏数，红色积木3块，哪组多？',
    '一组3个，一组3个，哪一组多？',
    'Which group has more, 2 red blocks or 6 blue blocks?',
    '4以内，3块红积木和5块蓝积木哪组多？',
    'Which group has more, 2 red blocks or 4 blue blocks? Keep both groups within three.',
  ]) {
    const en = topic.startsWith('Which')
    assert.equal(countFor({ topic }), null)
    assert.equal(countIssue({ topic }), 'groups')
    const input = personalRequest(topic, en, 7, personalGoal(topic, en, 0))
    const response = await request('family/jobs', cookie, { ...task(), input })
    assert.equal(response.status, 400)
    assert.match(JSON.stringify(response.data), /不写数量|Leave both group sizes blank/)
  }
  assert.equal(requests.length, 0)
  assert.equal((await session(cookie)).data.attemptsLeft, 3)
})

test('open block comparisons take the checked family route in both languages', async (t) => {
  const { currentLesson } = await import('../../web/src/contentPolicy.js')
  for (const [en, topic] of [
    [false, '孩子3岁喜欢积木，红色圆形积木和黄色方形积木各有几个，哪个多？数到5总是漏数怎么办？'],
    [
      true,
      'My 3-year-old loves blocks. Which has more, red round or yellow square blocks? They skip when counting to 5.',
    ],
  ]) {
    const goal = personalGoal(topic, en, 0)
    const { session, request, result, requests } = await start(t, 1, false, 10, true, () => ({
      opening: en ? 'Bunny plays with blocks.' : '小兔正在摆积木。',
      cover: { focus: 'block', accent: 'rabbit', layout: 'hills', palette: 'meadow' },
    }))
    const { cookie } = await session()
    const job = { ...task(), input: personalRequest(topic, en, 3, goal) }
    assert.equal((await request('family/jobs', cookie, job)).status, 200)
    const { state, data } = await result(cookie, job.id)
    assert.equal(state, 'done', topic)
    assert.equal(requests.length, 1)
    assert.deepEqual(requests[0].response_format.json_schema.schema.required, ['opening', 'cover'])
    assert.match(goal, /逐一点数 5 以内.*一一对应|Count up to 5.*one-to-one/)
    assert.match(
      data.coach.question,
      /3 块红色圆形积木和 2 块黄色方形积木|3 red round blocks and 2 yellow square blocks/,
    )
    const boards = [data.tasks[0], data.coach.support.task, data.tasks[1]]
    assert.deepEqual(
      boards.map(({ a, b }) => [a, b]),
      [
        [3, 2],
        [2, 1],
        [3, 5],
      ],
    )
    for (const board of boards) {
      assert.equal(board.kind, 'compare')
      assert.equal(board.direction, 'more')
      assert.deepEqual(board.tones, ['red', 'yellow'])
      assert.deepEqual(board.shapes, ['round', 'square'])
    }
    const item = { ...data, topic, en, custom: goal, generationId: job.id, familyTrial: true }
    assert(currentLesson(item))
    assert(currentLesson({ ...item, ready: true, topic: item.title, custom: '' }))
  }
})

test('the five family questions receive self-contained boards and no unrequested settings', async (t) => {
  const cover = (focus, accent) => ({ focus, accent, layout: 'hills', palette: 'meadow' })
  const cases = [
    [
      '孩子3岁喜欢积木，3块红色圆形积木和2块黄色方形积木哪个多？数的时候总是漏掉一块怎么办？',
      3,
      { opening: '小兔正在摆积木。', cover: cover('block', 'rabbit') },
      (b) => {
        const [a, c] = b.tasks
        assert.deepEqual(
          [a.kind, a.a, a.b, a.tones, a.shapes],
          ['compare', 3, 2, ['red', 'yellow'], ['round', 'square']],
        )
        assert.equal(c.kind, 'compare')
        assert.ok(c.a < c.b)
      },
    ],
    [
      '孩子4岁喜欢小猫，拼音b和p总是分不清，ba和pa读起来也混怎么办？',
      4,
      { opening: '小猫和你一起翻开神秘卡片。', cover: cover('cat', 'book') },
      (b) => {
        assert.deepEqual(
          b.tasks.map((task) => task.options[task.answer]),
          ['趴 pā', '波 bō'],
        )
        assert.match(b.tasks[0].clues[0], /手背/)
      },
    ],
    [
      'My 5-year-old loves birds. Share 15 grapes equally among 5 birds. How many each?',
      5,
      {
        title: 'Grapes for Birds',
        opening: 'The birds are ready to share grapes.',
        home: 'Draw birds together.',
        reflection: 'How can we check the plates?',
        practiceIntro: 'Check each plate.',
        challengeIntro: 'Try these grapes yourself.',
        cover: cover('bird', 'leaf'),
      },
      (b) => {
        const boards = [b.tasks[0], b.coach.support.task, b.tasks[1]]
        assert.equal(boards[0].target, 15)
        assert.equal(new Set(boards.map((x) => x.target)).size, 3)
        assert.ok(boards.every((x) => x.object === 'grape' && x.shares === 5))
        assert.match(boards[0].feedback, /3/)
      },
    ],
    [
      'My 6-year-old loves space. Is 4:30 or 5:00 later, and where is the minute hand at half past?',
      6,
      {
        title: 'Space Clock',
        opening: 'Bunny checks a clock among the stars.',
        home: 'Find a clock together.',
        reflection: 'How did you read the hands?',
        cover: cover('star', 'moon'),
      },
      (b) => {
        assert.match(b.tasks[0].feedback, /points to 6/)
        assert.match(b.lines[2], /later/)
        assert.match(b.tasks[1].feedback, /5:00 is 30 minutes later than 4:30/)
      },
    ],
    [
      'My 6-year-old keeps answering 13-6=8. How can we check with fingers or ten frames? Use stars.',
      6,
      {
        title: 'Counting Stars',
        opening: 'Bunny counts the stars after some float away.',
        home: 'Draw stars with a grown-up.',
        reflection: 'How did you check?',
        cover: cover('star', 'moon'),
      },
      (b) => {
        assert.deepEqual(
          [b.tasks[0], b.coach.support.task, b.tasks[1]].map((x) => x.options[x.answer]),
          ['7', '10', '8'],
        )
      },
    ],
  ]
  const { personalGoal, lessonInterests, lessonGoal } = await import('../../web/src/learning.js')
  const { currentLesson } = await import('../../web/src/contentPolicy.js')
  const { validLesson } = await import('../../web/src/guide.js')
  for (const [topic, age, model, check] of cases) {
    const en = age >= 5
    const profile = en
      ? { interest: 'train', interestGoal: 'trains and telling time' }
      : { interest: 'dinosaur', interestGoal: '恐龙和恐龙蛋' }
    const { scene, effectiveInterestGoal } = lessonInterests(profile, topic, true)
    const goal = lessonGoal({
      topic,
      en,
      style: 0,
      selectedGoal: personalGoal(topic, en, 0),
      scene,
      interestGoal: effectiveInterestGoal,
    })
    const { session, request, result, requests } = await start(t, 5, false, 10, true, () => model)
    const { cookie } = await session()
    const job = { ...task(), input: personalRequest(topic, en, age, goal) }
    assert.equal((await request('family/jobs', cookie, job)).status, 200, topic)
    const info = await result(cookie, job.id)
    assert.equal(info.state, 'done', JSON.stringify([topic, info.error]))
    assert.equal(requests.length, 1)
    const prompt = requests[0].messages[1].content
    assert.doesNotMatch(prompt + JSON.stringify(info.data), /恐龙|火车|trains?|dinosaurs?/i)
    if (age === 6) assert.doesNotMatch(prompt, /\d/)
    const b = {
      ...info.data,
      topic,
      en,
      id: randomUUID(),
      generationId: job.id,
      familyTrial: true,
      custom: goal,
      index: 0,
      mode: 0,
      art: [1, 2, 3, 4],
    }
    assert(validLesson(b) && currentLesson(b), topic)
    check(b)
  }
})
