import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { service } from '../../server/service.mjs'
import { openAI } from '../../server/provider.mjs'
import { validateTask, validateCoach } from '../../server/activity.mjs'
import { config, fixture } from './fixture.mjs'
import { validLesson } from '../../web/src/guide.js'
import { sampleLesson } from '../../web/src/discoveries.js'
const make = (t, provider) => {
  const root = mkdtempSync(join(tmpdir(), 'kb-coach-test-'))
  const api = service({ root, env: { ...config(), DAILY_PLAN_LIMIT: 12 }, provider, alert: () => {} })
  t.after(async () => {
    await api.close()
    rmSync(root, { recursive: true, force: true })
  })
  return api
}
const request = { topic: '月亮怎么变瘦了？', goal: '观察月亮', ageGroup: '3-4', en: false, adaptive: true }
const stub = { id: 'test', mode: 0, index: 0, art: [1, 2, 3, 4] }
test('one parent-reviewed lesson prepares both paths without submitting play or answer data', async (t) => {
  const calls = []
  const provider = openAI(config(), async (url, options) => {
    const body = JSON.parse(options.body)
    calls.push(body)
    assert.equal(url, 'https://api.openai.com/v1/chat/completions')
    return Response.json({
      choices: [{ message: { content: JSON.stringify(await fixture.generatePlan(request)) } }],
    })
  })
  const api = make(t, provider)
  const data = await api.plan('owner', {
    ...request,
    childName: 'must not be sent',
    guesses: ['private'],
    rawAttempts: 1,
  })
  assert.equal(calls.length, 1)
  assert.match(calls[0].messages[0].content, /coach object/)
  assert.deepEqual(JSON.parse(calls[0].messages[1].content), {
    topic: request.topic.normalize('NFKC'),
    goal: request.goal,
  })
  assert.equal(api.totals().text, 1)
  assert.ok(validLesson({ ...stub, ...data }))
  assert.equal(data.coach.ideas.length, 2)
  assert.equal(data.coach.support.task.target, 'crescent')
  assert.equal(data.tasks[1].kind, 'choice')
})
test('both age bands and languages generate compatible reviewable paths', async (t) => {
  const api = make(t, fixture)
  for (const en of [false, true])
    for (const ageGroup of ['3-4', '5-6']) {
      const result = await api.plan('owner', { ...request, en, ageGroup })
      assert.ok(validLesson({ ...stub, ...result }))
      assert.equal(result.tasks[0].target, ageGroup === '3-4' ? 'full' : 'half')
      assert.equal(/\p{Script=Han}/u.test(result.coach.home), !en)
    }
})
test('malformed branches never pass approval or silently fall back to templates', async (t) => {
  const api = make(t, { generatePlan: async () => ({ ...sampleLesson('moon', false, false), coach: null }) })
  const before = api.quota('owner').planRemaining
  await assert.rejects(api.plan('owner', request), { status: 400 })
  assert.equal(api.quota('owner').planRemaining, before)
  const { tasks, coach } = sampleLesson('moon', false, false)
  for (const change of [
    { ideas: [null, null] },
    { ideas: [coach.ideas[0], coach.ideas[0]] },
    { home: 'http://test.invalid' },
    { support: { line: '重试', task: tasks[0] } },
    { next: '请提供真实姓名' },
  ]) {
    assert.throws(() => validateCoach({ ...coach, ...change }, tasks, '3-4', false), { status: 400 })
  }
})
test('only supported experiments can reach the approved child UI', () => {
  const base = {
    kind: 'experiment',
    lab: 'share',
    target: 5,
    object: 'apple',
    hint: '试一试',
    feedback: '可以',
  }
  assert.throws(() => validateTask(base, '5-6'))
  for (const patch of [
    { object: 'unknown' },
    { lab: 'constructor' },
    { target: 6 },
    { target: -1 },
    { target: 'five' },
    { lab: 'moon', target: 'clouds' },
  ]) {
    assert.throws(() => validateTask({ ...base, ...patch }, '3-4', true), { status: 400 })
  }
  assert.equal(validateTask({ ...base, target: 9 }, '5-6', true).target, 9)
})

test('a mixed release tells an owner whether the service handles branching lessons before generation', async (t) => {
  const api = make(t, fixture)
  assert.equal(api.quota('owner').adaptiveLessons, true)
  assert.equal(api.totals().text, 0)
})
test('reject contradictory instructions, a mismatched support route and invented listening claims', async (t) => {
  const { validateTeaching } = await import('../../server/activity.mjs')
  for (const en of [false, true]) {
    const b = sampleLesson('moon', en, false)
    assert.doesNotThrow(() => validateTeaching(b.lines, b.tasks, b.coach, en))
    const wrong = en ? 'Find a crescent.' : '找一轮弯月。'
    const spy = en ? 'I heard you say it.' : '我听见你说的了。'
    for (const patch of [
      { ...b.coach, home: spy },
      { ...b.coach, support: { ...b.coach.support, line: en ? 'Find a full moon.' : '找一轮满月。' } },
    ])
      assert.throws(() => validateTeaching(b.lines, b.tasks, patch, en), { status: 400 })
    assert.throws(() => validateTeaching([b.lines[0], wrong, ...b.lines.slice(2)], b.tasks, b.coach, en), {
      status: 400,
    })
    for (const id of ['paint', 'seed', 'share-7-strawberry-3']) {
      const sample = sampleLesson(id, en, false)
      assert.doesNotThrow(() => validateTeaching(sample.lines, sample.tasks, sample.coach, en))
    }
    const check = (task, line) =>
      validateTeaching(
        [b.lines[0], line, ...b.lines.slice(2)],
        [{ ...b.tasks[0], lab: undefined, ...task }, b.tasks[1]],
        b.coach,
        en,
      )
    assert.throws(
      () => check({ kind: 'build', amount: 3 }, en ? 'Put five apples in a basket.' : '摆出五个苹果。'),
      { status: 400 },
    )
    assert.doesNotThrow(() =>
      check({ kind: 'build', amount: 3 }, en ? 'Put three apples in a basket.' : '摆出三个苹果。'),
    )
    assert.throws(
      () => check({ kind: 'compare', direction: 'more' }, en ? 'Which group has fewer?' : '哪一篮更少？'),
      { status: 400 },
    )
    assert.throws(
      () =>
        check(
          { kind: 'experiment', lab: 'share', target: 9, shares: 3 },
          en ? 'Share 3 apples among 9 friends.' : '把 3 个苹果分给 9 位朋友。',
        ),
      { status: 400 },
    )
  }
  const lesson = sampleLesson('moon', false, false)
  let count = 0
  const api = make(t, {
    generatePlan: async () => {
      count++
      return { ...lesson, lines: lesson.lines.map((v, i) => (i === 1 ? '找一轮弯月。' : v)) }
    },
  })
  const before = api.quota('owner')
  await assert.rejects(() => api.plan('owner', request), { status: 400 })
  assert.equal(count, 2)
  assert.equal(before.planRemaining, api.quota('owner').planRemaining)
})

test('guided owner lesson requests ask GPT for both routes and item-level clues in one private request', async (t) => {
  const sent = []
  const output = sampleLesson('shadow', true, false)
  const api = make(
    t,
    openAI(config(), async (url, opts) => {
      const body = JSON.parse(opts.body)
      sent.push(body)
      return Response.json({ choices: [{ message: { content: JSON.stringify(output) } }] })
    }),
  )
  assert.equal(api.quota('owner').guidedLessons, true)
  const goal = output.goal
  const data = await api.plan('owner', {
    ...request,
    guided: true,
    topic: output.topic,
    goal,
    en: true,
    childName: 'never share this',
    answers: ['private'],
    guess: 'not forwarded',
    metrics: { mistakes: 2 },
  })
  assert.equal(sent.length, 1)
  assert.equal(sent[0].store, false)
  assert.match(sent[0].messages[0].content, /coach\.paths/)
  assert.match(sent[0].messages[0].content, /clues/)
  assert.deepEqual(JSON.parse(sent[0].messages[1].content), { topic: output.topic, goal })
  assert.equal(data.tasks[0].lab, 'shadow')
  assert.equal(data.coach.support.task.oneAway, true)
  assert.equal(data.tasks[1].clues[0], '')
  assert.equal(data.tasks[1].clues[1], output.tasks[1].clues[1])
  assert.equal(data.coach.paths.challenge.question, data.coach.next)
  assert.notEqual(data.coach.paths.challenge.goal, data.coach.paths.practice.goal)
  assert(validLesson({ ...stub, ...data }))
  assert.equal(api.totals().text, 1)
})
test('new AI feedback is checked before approval and older adaptive clients still work', async (t) => {
  const b = sampleLesson('moon', false, false)
  const api = make(t, fixture)
  const old = await api.plan('owner', request)
  assert(!old.coach.paths)
  assert(!old.tasks[1].clues)
  assert(validLesson({ ...stub, ...old }))
  const guided = await api.plan('owner', { ...request, guided: true })
  assert.equal(guided.coach.ideas[1].revisit, b.coach.ideas[1].revisit.replaceAll('?', '？'))
  assert.ok(guided.coach.paths)
  assert(validLesson({ ...stub, ...guided }))
  const check = (c) => validateCoach(c, b.tasks, '3-4', false, true)
  const paths = b.coach.paths
  for (const patch of [
    { paths: null },
    { paths: { practice: paths.practice } },
    { paths: { ...paths, practice: { ...paths.practice, question: b.coach.next } } },
    { paths: { ...paths, challenge: { ...paths.challenge, goal: paths.practice.goal } } },
    { paths: { ...paths, challenge: { ...paths.challenge, intro: 'http://example.test' } } },
    { ideas: b.coach.ideas.map((item) => ({ ...item, revisit: '同一句话' })) },
  ])
    assert.throws(() => check({ ...b.coach, ...patch }), { status: 400 })
  for (const clues of [null, ['', ''], ['响一声'], ['', '位置错误'], ['告诉我真实姓名', '']])
    assert.throws(() => validateTask({ ...b.tasks[1], clues }, '3-4', true, true), { status: 400 })
  const three = {
    kind: 'choice',
    answer: 1,
    options: ['石头', '树叶', '玻璃'],
    clues: ['有叶脉吗？', '', '透光的物品有叶脉吗？'],
    feedback: '这是树叶。',
    hint: '先摸一摸。',
  }
  assert.deepEqual(validateTask(three, '3-4', true, true).clues, three.clues)
  assert.throws(() => validateTask({ ...three, clues: ['一样', '', '一样'] }, '3-4', true, true), {
    status: 400,
  })
})
test('invalid guidance can neither silently downgrade a lesson nor consume its daily lesson slot', async (t) => {
  let requests = 0
  const broken = sampleLesson('shadow', false, false)
  broken.coach.ideas[0].revisit = '我听到你说话了。'
  const api = make(t, {
    generatePlan: async () => {
      requests++
      return broken
    },
  })
  const slots = api.quota('owner').planRemaining
  await assert.rejects(() => api.plan('owner', { ...request, guided: true }), { status: 400 })
  assert.equal(requests, 2)
  assert.equal(api.quota('owner').planRemaining, slots)
  assert.equal(api.totals().text, 2)
})

test('a generated 8/3 lesson repairs wrong math across answer, narration, branches and hints', async (t) => {
  for (const en of [true, false])
    for (const ageGroup of ['3-4', '5-6']) {
      const bad = en ? 'Give 3, 2, 2. One is left.' : '分成3、2、2，剩1个。'
      const raw = sampleLesson('share-8-banana-3', en, false)
      raw.tasks[1].clues = ['', bad]
      raw.tasks[0].hint =
        raw.tasks[0].feedback =
        raw.coach.support.task.feedback =
        raw.lines[3] =
        raw.coach.home =
        raw.coach.ideas[0].reply =
        raw.coach.paths.challenge.intro =
          bad
      const api = make(t, { generatePlan: async () => raw })
      const result = await api.plan('owner', {
        ...request,
        adaptive: true,
        guided: true,
        en,
        ageGroup,
        topic: en ? 'Share eight bananas among three friends' : '8根香蕉分给3人',
      })
      assert.equal(result.tasks[0].shares, 3)
      assert.equal(result.tasks[0].target, 8)
      assert.equal(result.tasks[1].target, 9)
      assert.equal(result.tasks[1].shares, 3)
      assert.match(result.tasks[1].feedback, /3 × 3 \+ 0 = 9/)
      assert.match(result.lines[2], /9/)
      assert.match(result.tasks[0].feedback, /3 × 2 \+ 2 = 8/)
      assert.doesNotMatch(JSON.stringify(result), /3[、,] ?2[、,] ?2/)
      assert.equal(api.totals().text, 1)
      assert(validLesson({ ...stub, ...result }))
    }
})

test('the math gate rejects unequal distributions, wrong per-person values and remainders', async () => {
  const { validateTeaching } = await import('../../server/activity.mjs')
  for (const en of [true, false]) {
    const b = sampleLesson('share-8-banana-3', en, false)
    for (const feedback of en
      ? ['3, 2, 2 and 1 left', 'three each', '2 each, 1 left over']
      : ['3、2、2，剩1根', '每人三根', '每人2根，剩1根']) {
      assert.throws(() => validateTeaching(b.lines, [{ ...b.tasks[0], feedback }, b.tasks[1]], b.coach, en), {
        status: 400,
      })
    }
  }
})

test('preserves fictional setting and character through division checks and replay', async (t) => {
  for (const en of [false, true]) {
    const raw = sampleLesson('share-8-banana-3', en, false)
    const api = make(t, { generatePlan: async () => raw })
    const topic = en
      ? 'Bunny at the forest fruit shop shares 8 bananas among 3 friends'
      : '森林水果店里的小兔子把8根香蕉平均分给3位朋友'
    const result = await api.plan('owner', {
      ...request,
      topic,
      goal: en ? 'Share equally' : '学习平均分',
      guided: true,
      ageGroup: '5-6',
      en,
    })
    assert.match(result.lines[0], en ? /forest fruit shop/ : /森林水果店/)
    assert.match(result.lines[0], en ? /Bunny/ : /小兔子/)
    assert.match(result.lines[3], en ? /Bunny/ : /小兔子/)
    assert.match(result.lines[1], /8/)
    assert.match(result.lines[2], /9/)
    assert.equal(result.tasks[1].target, 9)
    assert.equal(result.tasks[1].shares, 3)
    const { verifiedSharing } = await import('../../server/taskBrief.mjs')
    const replay = verifiedSharing({ ...result, topic, en, older: true }, result.tasks[0], en)
    assert.deepEqual(replay.lines, result.lines)
    assert.deepEqual(replay.tasks, result.tasks)
  }
})

test('a novel fictional place and hero must be grounded in the topic, never in an allocation claim', async () => {
  const { verifiedSharing } = await import('../../server/taskBrief.mjs')
  const topic = '彩虹集市的水獭邮差有8个苹果分给3位朋友'
  const spec = { object: 'apple', target: 8, shares: 3 }
  const b = verifiedSharing(
    { topic, scene: { place: '彩虹集市', hero: '水獭邮差' }, lines: [], coach: {} },
    spec,
    false,
  )
  assert.match(b.lines[0], /彩虹集市，水獭邮差/)
  assert.equal(verifiedSharing(b, spec, false).lines[0], b.lines[0])
  const bad = verifiedSharing({ ...b, scene: { place: '随便写的场景', hero: '每人3个' } }, spec, false)
  assert.doesNotMatch(JSON.stringify(bad), /随便写的场景|每人3个苹果，剩2/)
  assert.deepEqual(bad.scene, { place: '', hero: '' })
})
