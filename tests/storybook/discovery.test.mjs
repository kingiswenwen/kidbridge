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
