import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { service } from '../../server/service.mjs'
import { openAI } from '../../server/provider.mjs'
import { edition, validCover } from '../../server/taskBrief.mjs'
import { presetTopics, profile } from '../../web/src/planning.js'
import { mockDesign } from './lesson-response.mjs'
function setup(t, respond, limit = 25) {
  const root = mkdtempSync(join(tmpdir(), 'kb-design-'))
  const env = {
    STORYBOOK_ENABLED: 'yes',
    FREE_ONLY_MONTH: new Date(Date.now() + 28800000).toISOString().slice(0, 7),
    OPENAI_API_KEY: 'fixture',
    TEXT_MODEL: 'fixture',
    IMAGE_MODEL: 'fixture',
    DAILY_PLAN_LIMIT: 10,
    TEXT_MONTH_LIMIT: limit,
    IMAGE_MONTH_LIMIT: 30,
  }
  const calls = []
  const provider = openAI(env, async (url, options) => {
    assert.match(String(url), /chat\/completions/)
    const req = JSON.parse(options.body)
    assert.match(req.messages[0].content, /topicAnchor/)
    assert.equal(req.store, false)
    const input = JSON.parse(req.messages[1].content)
    calls.push(input)
    return Response.json({ choices: [{ message: { content: JSON.stringify(respond(input)) } }] })
  })
  const api = service({ root, env, provider, alert() {} })
  t.after(async () => {
    await api.close()
    rmSync(root, { recursive: true, force: true })
  })
  return { api, calls }
}
const plan = (idx, en) => {
  const topic = presetTopics[idx][+en]
  return {
    topic,
    goal: profile(topic, en, true).goals[0],
    ageGroup: '5-6',
    en,
    adaptive: true,
    guided: true,
    edition,
  }
}
for (const en of [false, true])
  test('isolated model adapter returns three different topic designs ' + en, async (t) => {
    const { api, calls } = setup(t, (req) => mockDesign({ ...req, en }))
    const results = []
    for (let i = 0; i < 3; i++) {
      const input = plan(i, en)
      const lesson = await api.plan('owner', input)
      assert.deepEqual(calls[i], { goal: input.goal.normalize('NFKC'), topic: input.topic.normalize('NFKC') })
      assert.equal(lesson.origin, 'model')
      assert.equal(lesson.edition, edition)
      assert(validCover(lesson.cover))
      results.push(lesson)
    }
    assert.equal(calls.length, 3)
    for (const fn of [
      (b) => b.title,
      (b) => b.cover.focus,
      (b) => b.lines[0],
      (b) => b.tasks[1].options.join(),
      (b) => b.coach.ideas[0].label,
    ])
      assert.equal(new Set(results.map(fn)).size, 3)
    assert.equal(api.totals().image, 0)
  })
test('stale or invalid response never becomes a generated lesson', async (t) => {
  const { api, calls } = setup(t, () => mockDesign(plan(1, true)))
  await assert.rejects(api.plan('owner', plan(0, true)), { status: 400 })
  assert.equal(calls.length, 2)
  assert.equal(api.quota('owner').dailyLessonRemaining, 10)
})
test('a zero balance blocks provider calls for all themes', async (t) => {
  const { api, calls } = setup(t, () => mockDesign(plan(0, true)), 1)
  await api.plan('owner', plan(0, true))
  for (let i = 0; i < 3; i++) await assert.rejects(api.plan('owner', plan(i, true)))
  assert.equal(calls.length, 1)
})

test('cover data cannot smuggle remote images or present the wrong subject', async (t) => {
  const input = plan(1, true)
  const { api } = setup(t, () => ({
    ...mockDesign(input),
    cover: { focus: 'tree', accent: 'leaf', palette: 'meadow', layout: 'window' },
  }))
  await assert.rejects(api.plan('owner', input), { status: 400 })
  assert(
    !validCover({
      focus: 'https://invalid.example/example.png',
      accent: 'leaf',
      palette: 'night',
      layout: 'window',
    }),
  )
})
test('a retry can fix a rejected response but must still carry the original brief', async (t) => {
  const input = plan(2, false)
  let attempt = 0
  const { api, calls } = setup(t, () => mockDesign(++attempt === 1 ? plan(1, false) : input))
  const result = await api.plan('owner', input)
  assert.equal(result.origin, 'model')
  assert.equal(result.cover.focus, 'leaf')
  assert.equal(calls.length, 2)
  assert.deepEqual(calls[0], calls[1])
  assert.equal(api.totals().text, 2)
})
