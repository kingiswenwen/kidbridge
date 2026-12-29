import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { matchQuestion, sampleLesson, sampleRef, topicsToTry, items } from '../src/discoveries.js'
import {
  nextScene,
  goalName,
  blend,
  phaseType,
  place,
  sharesMatch,
  validExperiment,
} from '../src/experimentRules.js'
import { clipFor } from '../src/speech.js'
import { validLesson, validTask } from '../src/guide.js'
test('Chinese and English questions can drive the same interactive tray without storing the original string', () => {
  for (const q of [
    '七颗草莓分给三个小朋友，怎么分？',
    '7 个草莓分给 3 位朋友',
    'How can three friends share seven strawberries?',
  ])
    assert.equal(matchQuestion(q), 'share-7-strawberry-3')
  assert.equal(matchQuestion('十根香蕉，两个人怎么分'), 'share-10-banana')
  assert.equal(matchQuestion('Share four leaves between two people'), 'share-4-leaf')
  assert.equal(matchQuestion('How can five friends share eight apples?'), 'share-8-apple-5')
  for (const q of [
    '十二个苹果怎么分',
    '2个苹果分给三个人',
    'How can six friends share eight apples?',
    'How do trains work?',
    '',
  ])
    assert.equal(matchQuestion(q), null)
  for (const bad of [
    'share-21-apple',
    'share-5-anything',
    'share-2-apple-3',
    '__proto__',
    'moon/../../',
    'share-7-apple-8',
  ])
    assert.equal(sampleRef(bad), null)
})
test('all item and plate combinations accept maximal equal shares only, never create extra items', () => {
  let count = 0
  for (const object of items)
    for (const shares of [2, 3, 4, 5])
      for (let n = shares; n <= 20; n++) {
        const slug = 'share-' + n + '-' + object + (shares > 2 ? '-' + shares : '')
        const b = sampleLesson(slug, false, true),
          task = b.tasks[0]
        assert.equal(task.target, n)
        assert.equal(task.shares, shares)
        assert.ok(validExperiment(task))
        let plates = Array(shares).fill(0)
        assert.equal(place(plates, n, 1, -1), plates)
        assert.equal(place(plates, n, shares, 1), plates)
        for (let i = 0; i < n; i++) {
          assert.equal(sharesMatch(plates, n), i === Math.floor(n / shares) * shares)
          plates = place(plates, n, i % shares, 1)
          assert.equal(
            plates.reduce((a, x) => a + x, 0),
            i + 1,
          )
        }
        assert.equal(place(plates, n, 1, 1), plates)
        assert.equal(sharesMatch(plates, n), n % shares === 0)
        count++
      }
  assert.equal(count, 70 * items.length)
})
test('the request for help, not the prediction, selects the second scene', () => {
  for (const item of topicsToTry)
    for (const en of [true, false])
      for (const older of [true, false]) {
        const b = sampleLesson(matchQuestion(item.name[+en]), en, older)
        assert.ok(b && b.coach.ideas.length === 2)
        assert.notEqual(b.coach.ideas[0].reply, b.coach.ideas[1].reply)
        assert.equal(nextScene(b, 0, true, true).task, b.tasks[0])
        assert.equal(nextScene(b, 1, false, false).task, b.tasks[1])
        assert.equal(nextScene(b, 1, true, false).task, b.coach.support.task)
        assert.equal(nextScene(b, 1, false, true).task, b.coach.support.task)
        for (const task of [...b.tasks, b.coach.support.task]) {
          assert.ok(validTask(task))
          if (task.kind === 'experiment') assert.ok(goalName(task, (a, c) => (en ? c : a)))
        }
        assert.ok(b.coach.ideas.every((idea) => idea.revisit?.trim()))
        assert.notEqual(b.coach.ideas[0].revisit, b.coach.ideas[1].revisit)
      }
})
test('all four original Mandarin recordings still match their public introductions', () => {
  const ids = ['moon', 'paint', 'share', 'seed']
  for (const id of ids) {
    const item = topicsToTry.find((row) => row.id === id)
    assert.ok(item)
    for (const older of [true, false]) {
      const b = sampleLesson(matchQuestion(item.name[0]), false, older)
      const url = clipFor(b.lines[0] + ' ' + b.coach.question, false)
      assert.equal(url, '/static/kb-voice/discover/' + id + '-intro.mp3')
      assert.ok(readFileSync(new URL('../public' + url, import.meta.url)).length > 9000)
    }
  }
})
test('blends, phases and changing activity targets keep their meaning', () => {
  assert.equal(blend(['red', 'yellow']), 'orange')
  assert.equal(blend(['yellow', 'blue']), 'green')
  assert.equal(blend(['blue', 'red']), 'purple')
  assert.equal(phaseType(4), 'full')
  assert.equal(phaseType(2), 'half')
  assert.equal(phaseType(6), 'half')
  assert.equal(phaseType(7), 'crescent')
  assert.equal(validExperiment({ lab: 'paint', target: 'constructor' }), false)
  assert.equal(validExperiment({ lab: 'moon', target: 'eclipse' }), false)
})
test('new saved lesson structures are guarded, earlier lessons are still valid', () => {
  const base = { ...sampleLesson('moon', false, true), mode: 0, index: 0, art: [1, 2, 3, 4] }
  assert.ok(validLesson(base))
  assert.ok(validLesson({ ...base, coach: undefined, tasks: undefined }))
  assert.equal(validLesson({ ...base, coach: { ...base.coach, support: null } }), false)
  assert.equal(validLesson({ ...base, coach: { ...base.coach, ideas: [] } }), false)
  assert.equal(validLesson({ ...base, tasks: [{ ...base.tasks[0], lab: 'x' }, base.tasks[1]] }), false)
})
