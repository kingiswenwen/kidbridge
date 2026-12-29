import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { edition } from '../../server/taskBrief.mjs'
import { personalGoal, lessonGoal, personalRequest } from '../src/learning.js'

test('family lesson recovery is tab-only, private to the learner and never submits on reload', async (t) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    define: { 'import.meta.env.VITE_KB_AI': '"on"' },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { useGeneration, draft, familyDraft } = await vite.ssrLoadModule('/src/Generation.jsx')
  const { PersonalLesson } = await vite.ssrLoadModule('/src/PersonalLesson.jsx')
  const tab = new Map()
  const posts = []
  const globals = {
    window: new EventTarget(),
    location: { hash: '#home' },
    sessionStorage: {
      getItem: (key) => tab.get(key),
      setItem: (key, value) => tab.set(key, value),
      removeItem: (key) => tab.delete(key),
    },
    async fetch(path, init) {
      assert.equal(path, '/api/storybook/family/jobs')
      posts.push(JSON.parse(init.body))
      if (posts.length === 1) return Response.json({ message: 'busy' }, { status: 429 })
      throw new Error('Reply lost')
    },
  }
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value, configurable: true })
    t.after(() => (previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]))
  }
  const topic = '13 − 6 stars in space'
  const age = 6
  const options = {
    learner: 1,
    english: true,
    editOptions: true,
    useInterest: false,
    interestEdited: true,
    interestGoal: 'Count stars',
    include: false,
    useNext: false,
    next: { topic, index: 1, en: true, issue: 'far' },
  }
  const style = 2
  const goal = lessonGoal({
    topic,
    en: true,
    style,
    selectedGoal: personalGoal(topic, true, style, null),
    interestGoal: options.interestGoal,
  })
  const input = personalRequest(topic, true, age, goal)
  const form = {
    topic,
    ageYears: age,
    custom: goal,
    en: true,
    teachingStyle: style,
    edition,
    familyTrial: true,
  }
  const trial = { state: 'ready', acceptance: true, refresh() {} }
  function reload() {
    let generation
    function Session() {
      generation = useGeneration({}, () => {}, 'home', '', trial, 1)
      return null
    }
    renderToStaticMarkup(createElement(Session))
    return generation
  }
  const start = (g) => g.start('plan', input, form, options)
  start(reload())
  await new Promise(setImmediate)
  const failed = draft('job-family')
  assert.equal(failed.state, 'failed')
  assert.deepEqual(failed.form, form)
  assert.deepEqual(failed.options, options)
  assert.deepEqual(familyDraft(failed, 1, true), failed)
  assert.equal(familyDraft(failed, 0, true), null)
  assert.equal(familyDraft(failed, 1, false), null)
  for (const patch of [{ family: false }, { kind: 'story' }, { state: 'done' }, { options: null }])
    assert.equal(familyDraft({ ...failed, ...patch }, 1, true), null)
  const recovered = reload()
  assert.equal(posts.length, 1)
  assert.deepEqual(posts[0], { id: failed.id, kind: 'plan', input, guardian: true })
  function lesson(job, changes = {}) {
    const ctx = {
      t: (_, english) => english,
      en: true,
      age: job.form.ageYears,
      learning: {
        index: 1,
        records: [],
        usesInterest: () => true,
        profile: { age: 7, interest: 'train', interestGoal: 'Train time' },
      },
      owner: {},
      generation: reload(),
      familyTrial: trial,
      familyRequest: job,
      ...changes,
    }
    return renderToStaticMarkup(
      createElement(PersonalLesson, {
        ctx,
        topic: job.form.topic,
        inline: true,
        editOptions: job.options.editOptions,
      }),
    )
  }
  const retry = lesson(failed)
  assert.match(retry, /Agree and retry this lesson/)
  assert.match(retry, /aria-checked="true"[^>]*>Predict first/)
  assert.match(retry, /value="Count stars"/)
  assert.match(retry, /Use the report suggestion/)
  assert.doesNotMatch(retry, /Train time|checked=""|quickGenerate[^>]*disabled=/)
  assert.doesNotMatch(lesson(failed, { age: 7 }), /retry this lesson/)
  assert.match(lesson(failed, { familyTrial: { state: 'limited' } }), /quickGenerate[^>]*disabled=/)
  start(recovered)
  start(recovered)
  await new Promise(setImmediate)
  const running = draft('job-family')
  assert.notEqual(running.id, failed.id)
  assert.deepEqual(posts[1], { ...posts[0], id: running.id })
  assert.deepEqual(familyDraft(running, 1, true).form, form)
  assert.equal(running.state, 'running')
  assert.match(lesson(running), /quickGenerate[^>]*disabled=/)
  assert.doesNotMatch(lesson(running), /retry this lesson/)
  assert.equal(posts.length, 2)
})

test('family progress and actionable failures stay with the original question, not the global banner', async (t) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { JobNotice, FamilyJobNotice } = await vite.ssrLoadModule('/src/Generation.jsx')
  const id = 'f811b2d4-example'
  const base = {
    id,
    kind: 'plan',
    family: true,
    at: Date.now() - 90000,
    form: { topic: '孩子数到5时总会漏数，比较哪一组多也说不清，怎么办？' },
    options: { learner: 1 },
  }
  function render(changes, options = {}) {
    const job = { ...base, ...changes }
    const ctx = {
      t: (zh, en) => (options.english ? en : zh),
      learning: { index: options.index ?? 1 },
      generation: {
        jobs: [job],
        view: options.view ?? 'home',
        item: '',
        trouble: options.trouble ? { [id]: true } : {},
        progress: options.progress,
      },
      familyTrial: { acceptance: true },
      familyRequest: options.edited ? null : job,
    }
    return renderToStaticMarkup(createElement(options.view ? JobNotice : FamilyJobNotice, { ctx }))
  }
  const running = { state: 'running' }
  assert.match(render(running), /role="timer">已等待 \d+ 秒.*正在确认提交状态/)
  assert.match(render(running, { progress: { id, stage: 'connecting' } }), /正在连接生成服务/)
  const blocks = { form: { topic: '数到5，哪一组积木更多？' } }
  const designing = { progress: { id, stage: 'designing' } }
  assert.match(render(running, designing), /编写配对故事和验证情境.*刷新只查进度/)
  assert.match(render({ ...running, ...blocks }, designing), /积木练习编写开场.*刷新只查进度/)
  assert.match(
    render({ ...running, form: { topic: '恐龙吃了 16 − 8 个苹果' } }, designing),
    /设计练习和提示/,
  )
  assert.match(
    render(running, { progress: { id, stage: 'revising' }, english: true }),
    /revising the first draft/,
  )
  assert.match(render(running, { trouble: true }), /未重复提交.*再查进度/)
  const failed = { state: 'failed', charge: { failure: 'validation', requests: 2 } }
  const failure = render(failed)
  assert.match(failure, /#f811b2d4.*未保存.*问题和设置已保留.*直接重试.*修改问题.*先练数量比较/)
  assert.match(
    render({ ...failed, ...blocks }),
    /#f811b2d4.*未保存.*哪组积木更多.*自动选好.*修改问题.*先练数量比较/,
  )
  assert.doesNotMatch(failure, /原问题重试|原问题重新生成|请求|请求次数/)
  assert.match(
    render({ state: 'failed', reviewFailed: true }, { english: true }),
    /kept your question and settings.*Retry as is.*Edit question/,
  )
  const generic = render({ ...failed, form: { topic: 'Why do leaves fall?' } }, { english: true })
  assert.match(generic, /no lesson was saved.*kept your question and settings.*retry without editing/)
  assert.doesNotMatch(generic, /remove extra|interest goals/)
  assert.match(
    render({ state: 'failed', reviewFailed: true, ...blocks }, { english: true }),
    /Which group has more blocks.*choose both amounts.*Edit question/,
  )
  assert.match(render({ state: 'failed', error: { status: 504 } }), /回答超时.*先练数量比较/)
  assert.equal(render(failed, { edited: true }), '')
  assert.equal(render(failed, { index: 2 }), '')
  const saved = { state: 'done', target: 'lesson' }
  assert.equal(render(saved), '')
  assert.match(render({ ...saved, deferred: true }), /已保存，查看大纲/)
  for (const view of ['home', 'outline', 'preview', 'family', 'library', 'stories'])
    for (const job of [running, failed, { ...saved, deferred: true }]) assert.equal(render(job, { view }), '')
})
