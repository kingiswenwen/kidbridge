import test from 'node:test'
import assert from 'node:assert/strict'
import { predictFocus, adaptiveLesson } from '../src/adaptive.js'
import { validLesson } from '../src/guide.js'
import { currentLesson } from '../src/contentPolicy.js'
import { sampleRef, items, shareId, sampleLesson } from '../src/discoveries.js'
import { practiceFor } from '../src/learning.js'
import { sharingCopy } from '../../server/taskBrief.mjs'

test('local classifier suggests a focus, with no inference for unclear prompts', () => {
  for (const [q, key] of [
    ['总要分光', 'excess'],
    ['uneven plates', 'compare'],
    ['一轮就停', 'round'],
    ['stops too soon', 'round'],
    ['上海天气', null],
    ['How can 3 friends share 8 bananas equally?', null],
  ])
    assert.equal(predictFocus(q), key)
})
test('every legal inventory compiles into a playable, distinct and arithmetically checked new exercise', () => {
  for (const en of [false, true])
    for (const object of items)
      for (const people of [2, 3, 4])
        for (let n = people; n <= 10; n++) {
          const topic = sampleLesson(shareId(n, object, people), en, true).topic
          for (const issue of ['compare', 'round', 'excess']) {
            const b = adaptiveLesson({ topic, age: 4, en, issue })
            assert.ok(b, topic)
            assert.ok(validLesson({ ...b, id: 'test' }), topic)
            assert.ok(currentLesson(b), topic)
            assert.equal(b.tasks[0].target, n)
            assert.notEqual(b.tasks[1].target, n)
            assert.equal(b.tasks[1].shares, people)
            for (const task of [...b.tasks, b.coach.support.task])
              assert.equal(task.feedback, sharingCopy(task, en).feedback)
            const next = sampleRef(practiceFor({ total: n, people, issue }))
            assert.notEqual(next.count, n)
            assert.equal(next.shares, people)
            if (issue === 'round') assert.equal(next.count % people, 0)
            if (issue === 'excess') assert.ok(next.count % people)
          }
        }
})
test('a related history changes the next exercise without copying private input or exposing profiles', () => {
  const args = { topic: '8 根香蕉分给 3 人，孩子总要分光，怎么教？', age: 5, en: false, issue: 'excess' }
  const b = adaptiveLesson(args)
  const other = adaptiveLesson({
    ...args,
    history: [{ total: b.tasks[1].target, issue: 'excess', transfer: false }],
  })
  assert.notEqual(b.tasks[1].target, other.tasks[1].target)
  assert.ok(!JSON.stringify(b).includes('总要分光'))
  assert.equal(adaptiveLesson({ ...args, topic: '月亮' }), null)
})
