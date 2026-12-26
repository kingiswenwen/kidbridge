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
