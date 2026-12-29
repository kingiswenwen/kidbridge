import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { countLesson } from '../../server/countLesson.mjs'
import {
  blockProfile,
  cleanReport,
  readLearning,
  saveLearning,
  readSettings,
  saveSettings,
} from '../src/learning.js'
import { recordAction } from '../src/answerStats.js'
import { courseKey } from '../src/guide.js'
import { snapshot } from '../src/syncStorage.js'

const topics = [
  '孩子数到5时总会漏数，比较哪一组多也说不清，怎么办？',
  'My child skips numbers when counting to five and cannot tell which group has more.',
]
function lesson(en, topic = topics[+en]) {
  const draft = topic.includes('blocks')
    ? {
        opening: 'Bunny brings the blocks.',
        cover: { focus: 'block', accent: 'rabbit', palette: 'meadow', layout: 'hills' },
      }
    : {
        opening: en ? 'The rabbits hop over to the carrots.' : '果园里，苹果等着装进篮子。',
        transfer: en ? 'Rabbits arrive at the garden gate.' : '新的苹果送到了。',
        cover: {
          focus: en ? 'rabbit' : 'apple',
          accent: en ? 'leaf' : 'tree',
          palette: 'meadow',
          layout: 'hills',
        },
      }
  const spec = countLesson({ en, topic, ageGroup: '7' }, draft)
  assert.equal(spec.tasks[0].kind, 'compare')
  return {
    ...spec,
    id: crypto.randomUUID(),
    familyTrial: true,
    topic,
    en,
    ageYears: 7,
    index: 0,
    mode: 0,
    art: [0, 0, 0, 0],
  }
}
const corrected = ['retry', 'hint', 'pass'].reduce((s, type) => recordAction(s, 'first', type), undefined)

test('family concerns and classroom evidence stay separate and learner-specific in both languages', () => {
  for (const en of [false, true]) {
    const data = new Map()
    const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, value) => data.set(k, value) }
    const b = lesson(en)
    const report = {
      activity: b.id,
      ref: crypto.randomUUID(),
      steps: [{ step: 'first', issue: 'retry' }],
      stats: corrected,
      ...blockProfile(b, corrected),
    }
    assert.deepEqual(report.block, {
      target: 5,
      direction: 'more',
      reported: ['missedCount', 'unclearComparison'],
      observed: ['unclearComparison'],
    })
    saveSettings(storage, 1, { interestGoal: 'Private parent goal' })
    report.block.reported.push('Private notes')
    report.block.topic = b.topic
    report.block.observed.push('missedCount')
    saveLearning(storage, 1, report)
    const resumed = blockProfile({ ...b, topic: b.title }, corrected)
    assert.deepEqual(resumed.block.reported, [])
    saveLearning(storage, 1, { ...report, ...resumed, done: true })
    assert.equal(readLearning(storage)[0].length, 0)
    const saved = readLearning(storage)[1]
    assert.equal(saved.length, 1)
    assert.deepEqual(saved[0].block, blockProfile(b, corrected).block)
    assert.equal(readSettings(storage)[1].interestGoal, 'Private parent goal')
    const synced = snapshot(storage, 1)
    assert.deepEqual(synced.rows[0].block, saved[0].block)
    assert.doesNotMatch(JSON.stringify(synced), /Private|孩子数到|My child/)
    assert.equal(cleanReport({ ...report, block: { ...report.block, target: 999 } }).block, undefined)
    saveLearning(storage, 1, null)
    assert.deepEqual(readLearning(storage)[1], [])
    assert.equal(readSettings(storage)[1].interestGoal, 'Private parent goal')
  }
})

test('difficulty explaining a comparison is a family concern even when the child gets it right', () => {
  const firstTry = recordAction(undefined, 'first', 'pass')
  for (const phrase of ['cannot explain', 'can’t say', 'can not clearly tell']) {
    const b = lesson(true, topics[1].replace('cannot tell', phrase))
    const { reported, observed } = blockProfile(b, firstTry).block
    assert.deepEqual(reported, ['missedCount', 'unclearComparison'])
    assert.deepEqual(observed, [])
  }
  const clear = lesson(true, topics[1].replace('cannot tell', 'can explain'))
  assert.deepEqual(blockProfile(clear, firstTry).block.reported, ['missedCount'])
})

test('English descriptions of a skipped number stay family feedback, independent of the answer', () => {
  const b = lesson(true)
  const firstTry = recordAction(undefined, 'first', 'pass')
  for (const phrase of [
    'leaves out one number',
    'can leave one out',
    'keeps leaving a number out',
    'left out a number',
    'misses one',
    'skips number four',
    'sometimes omits a number',
    'omitted 4',
    'forgets four',
    'forgot to count one item',
  ]) {
    const topic = 'My child ' + phrase + ' when counting to five. How can we practise?'
    for (const stats of [firstTry, corrected]) {
      const { reported, observed } = blockProfile({ ...b, topic }, stats).block
      assert.deepEqual(reported, ['missedCount'], topic)
      assert.deepEqual(observed, stats === corrected ? ['unclearComparison'] : [], topic)
    }
  }
})

test('negative statements and other uses of leave, forget and skip do not imply missed counts', () => {
  const b = lesson(true)
  for (const topic of [
    'My child never leaves out a number when counting to five.',
    'My child doesn’t leave one out when counting to five.',
    'We can count to five without skipping numbers.',
    'My child does not omit any numbers when counting to five.',
    'My child no longer forgets four when counting to five.',
    'Which group has more? Leave out the answer.',
    'My child forgets one rule when comparing groups.',
    'Can we skip one question and count to five?',
    'Count to five and leave one out of the basket.',
  ]) {
    assert.deepEqual(blockProfile({ ...b, topic }, corrected).block.reported, [], topic)
  }
})

test('a wrong group is not evidence of skipped blocks, and a hint alone is not a mistake', () => {
  const b = lesson(true, '3 red blocks and 2 blue blocks. Which group has fewer?')
  assert.deepEqual(blockProfile(b, corrected).block, {
    target: 3,
    direction: 'fewer',
    reported: [],
    observed: ['unclearComparison'],
  })
  const hinted = recordAction(recordAction(undefined, 'first', 'hint'), 'first', 'pass')
  assert.deepEqual(blockProfile(lesson(false), hinted).block.observed, [])
  assert.deepEqual(blockProfile({ ...b, familyTrial: false }, corrected), {})
  assert.deepEqual(blockProfile({ ...b, tasks: [{ kind: 'count', object: 'block' }] }, corrected), {})
  assert.deepEqual(blockProfile({ ...b, topic: '数到5时不会漏数，哪组多？' }, hinted).block.reported, [])
})

test('profile renders a goal and attributed concerns for new and legacy records, without replacing a custom interest', async (t) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { Family } = await vite.ssrLoadModule('/src/LearningReport.jsx')
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => data.get(key) ?? null },
  })
  t.after(() =>
    original ? Object.defineProperty(globalThis, 'localStorage', original) : delete globalThis.localStorage,
  )
  for (const en of [false, true]) {
    const b = lesson(en)
    const profile = { age: 0, interest: '', interestGoal: 'Keep this' }
    const translate = (zh, english) => (en ? english : zh)
    function render(records) {
      const ctx = { t: translate, en, age: 7, learning: { records, index: 0, profile }, sync: {} }
      return renderToStaticMarkup(createElement(Family, { ctx }))
    }
    const record = { activity: b.id, steps: [{ step: 'first', issue: 'retry' }], stats: corrected }
    const saved = { ...record, ...blockProfile(b, corrected) }
    const goal = en ? /Current goal.*Count to 5/ : /当前目标.*点数到 5/
    const parent = en
      ? /Reported by the family.*Skipping numbers, Difficulty comparing groups/
      : /家长反馈.*漏数、比较不清/
    const observed = en ? /Observed mistake.*Mixed up/ : /课堂错因.*比较不清/
    data.delete(courseKey)
    const html = render([saved])
    assert.match(html, goal)
    assert.doesNotMatch(html, /积木|\bblocks?\b/i)
    assert.match(html, parent)
    assert.match(html, observed)
    assert.match(html, /value="Keep this"/)
    const hintSources = en
      ? /Manual hints · 1 \/ Automatic matching hints · 0/
      : /手动提示 1 次 · 自动配对提示 0 次/
    assert.match(html, hintSources)
    const trial = { ...saved, trial: true, block: { ...saved.block, target: 2 } }
    assert.doesNotMatch(render([trial]), goal)
    assert.match(render([trial, saved]), goal)
    data.set(courseKey, JSON.stringify([b]))
    if (en) {
      const question = 'My child leaves out one number when counting to five.'
      const older = { ...saved, block: { ...saved.block, reported: [] } }
      data.set(courseKey, JSON.stringify([{ ...b, topic: question }]))
      const repaired = render([older])
      assert.match(repaired, /Reported by the family.*Skipping numbers/)
      assert.match(repaired, observed)
      assert.deepEqual(older.block.reported, [])
      data.set(courseKey, JSON.stringify([{ ...b, topic: b.title }]))
      assert.doesNotMatch(render([older]), /Reported by the family/)
      data.set(courseKey, JSON.stringify([b]))
    }
    const legacy = render([record])
    assert.match(legacy, goal)
    assert.match(legacy, parent)
    assert.match(legacy, observed)
    assert.doesNotMatch(legacy, hintSources)
    assert.match(legacy, en ? /did not track manual and automatic/ : /没有区分手动提示和自动配对提示/)
  }
})
