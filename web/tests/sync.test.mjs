import test from 'node:test'
import assert from 'node:assert/strict'
import { exchange, newCode, snapshot, linked, channel } from '../src/syncStorage.js'
import {
  readLearning,
  saveLearning,
  saveSettings,
  readSettings,
  workshopReport,
  comparisons,
  nextBrief,
} from '../src/learning.js'
import { workshopFor, workshopLesson } from '../../server/taskBrief.mjs'
import { courseKey } from '../src/guide.js'
import { progressKey } from '../src/courseProgress.js'

function memory() {
  const map = new Map()
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  }
}
test('local comparisons use checked arithmetic or exact time, exclude valid values and private text', () => {
  assert.deepEqual(
    comparisons(workshopFor('18−9'), { first: [8, 9, 'raw', 8], practice: [9, 10], test: [9, 10] }).map(
      (r) => [r.attempts, r.correct],
    ),
    [
      [['8'], '9'],
      [['9'], '10'],
      [['9'], '10'],
    ],
  )
  assert.deepEqual(
    comparisons(workshopFor('3:30 trains'), { first: [185, 210], test: [300] }).map((r) => [
      r.attempts,
      r.correct,
    ]),
    [
      [['3:05'], '3:30'],
      [['5:00'], '5:30'],
    ],
  )
  const a = memory()
  const [r] = saveLearning(a, 0, {
    ...workshopReport(workshopFor('18-9'), { first: 'far' }, { first: true }),
    wrong: { first: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 42, -1, 'private'] },
  })[0]
  assert.deepEqual(r.wrong.first, [3, 4, 5, 6, 7, 8])
  assert.equal('wrong' in nextBrief(r, false), false)
})
test('two browsers pair, resume a reviewed course, resolve concurrent edits and respect deletion', async () => {
  const a = memory(),
    b = memory(),
    pin = newCode()
  const workshop = workshopFor('18-9')
  const course = {
    ...workshopLesson(workshop, false, {
      title: '恐龙数数',
      opening: '恐龙来数数',
      reflection: '怎样数的？',
      home: '和家长一起数一数。',
      cover: { focus: 'paw', accent: 'star', layout: 'hills', palette: 'meadow' },
    }),
    topic: 'private 18-9',
    custom: 'private',
    en: false,
    art: [1, 2, 3, 4],
    mode: 0,
    index: 0,
    familyTrial: true,
    skipSavedInterest: true,
    ready: true,
    id: crypto.randomUUID(),
    generationId: crypto.randomUUID(),
  }
  a.setItem(courseKey, JSON.stringify([course]))
  a.setItem(
    progressKey(course, 0),
    JSON.stringify({ kind: 'coach', page: 2, completed: ['first'], raw: 'private' }),
  )
  const prefs = { age: 7, interest: 'dinosaur' }
  saveSettings(a, 0, { ...prefs, interestGoal: 'private learning goal' })
  saveLearning(a, 0, {
    ...workshopReport(workshop, { first: 'far' }, { first: true }),
    ref: crypto.randomUUID(),
    skipSavedInterest: true,
    wrong: { first: [8] },
  })
  const snap = snapshot(a, 0)
  assert.equal(snap.lesson.id, course.id)
  assert.doesNotMatch(JSON.stringify(snap), /private|wrong|skipSavedInterest/)
  let remote
  async function send(body) {
    assert.doesNotMatch(JSON.stringify(body), /private|dinosaur|恐龙/)
    assert(!JSON.stringify(body).includes(pin))
    if (body.action === 'create') return (remote = { version: 1, payload: body.payload })
    if (!remote) throw Object.assign(Error('gone'), { status: 404 })
    if (body.action === 'read') return remote
    assert.equal(body.version, remote.version)
    if (body.action === 'delete') {
      remote = null
      return
    }
    return (remote = { version: remote.version + 1, payload: body.payload })
  }
  const run = (storage, mode, code = '') => exchange(0, mode, code, storage, send)
  await run(a, 'create', pin)
  await assert.rejects((await channel(newCode())).open(remote.payload))
  await run(b, 'join', pin)
  assert.deepEqual(readSettings(b)[0], prefs)
  assert.equal(readLearning(b)[0][0].wrong, undefined)
  assert.equal(readLearning(b)[0][0].skipSavedInterest, undefined)
  assert.equal(snapshot(b, 0).position.page, 2)
  saveSettings(b, 0, { age: 7, interest: 'train' })
  await assert.rejects(
    exchange(0, 'sync', '', b, async () => {
      throw Error('offline')
    }),
  )
  await run(b, 'sync')
  await run(a, 'sync')
  assert.equal(readSettings(a)[0].interest, 'train')
  assert.equal(readSettings(a)[0].interestGoal, 'private learning goal')
  assert.deepEqual(readLearning(a)[0][0].wrong.first, [8])
  assert.equal(readLearning(a)[0][0].skipSavedInterest, true)
  saveSettings(a, 0, { interestGoal: 'trains and telling time' })
  saveSettings(b, 0, { interest: 'forest' })
  await run(b, 'sync')
  await run(a, 'sync')
  assert.deepEqual(readSettings(a)[0], { age: 7, interest: 'forest' })
  saveSettings(a, 0, { interestGoal: 'Count the leaves' })
  saveSettings(b, 0, { interest: '' })
  await run(b, 'sync')
  await run(a, 'sync')
  assert.deepEqual(readSettings(a)[0], { age: 7, interest: '' })
  saveSettings(a, 0, { age: 5, interest: 'rocket' })
  saveSettings(b, 0, { age: 4, interest: 'forest' })
  await run(a, 'sync')
  await assert.rejects(run(b, 'sync'), /conflict/)
  assert.equal(readSettings(b)[0].age, 4)
  await run(b, 'pull')
  assert.equal(readSettings(b)[0].age, 5)
  await run(a, 'delete')
  await assert.rejects(run(b, 'sync'), /gone/)
  assert(!linked(0, a))
  assert.equal(remote, null)
})
