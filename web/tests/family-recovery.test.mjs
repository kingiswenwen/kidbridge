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
