import test from 'node:test'
import assert from 'node:assert/strict'
import { quotaText, counted } from '../src/quotaText.js'
import { lessonAge } from '../src/lessonAge.js'
import { consolidation, distinctSupport } from '../src/consolidation.js'
import { nextScene } from '../src/experimentRules.js'
import { verifiedSharing } from '../../server/taskBrief.mjs'
import { sampleLesson } from '../src/discoveries.js'

test('English quota labels agree with each individual count', () => {
  assert.deepEqual(quotaText(1, 1, 1, 1, 1), {
    lessons: '1 lesson available now',
    requests:
      'Today · 1 lesson slot left. This month · 1 text request left for lessons and stories combined. Retries count. The lower limit applies.',
    books: '1 new book available now',
    images: 'This month · 1 illustration request left',
  })
  for (const n of [0, 2, 11]) {
    assert.equal(counted(n, 'lesson'), n + ' lessons')
    assert.equal(quotaText(1, n, 1, 0, n).images, 'This month · ' + n + ' illustration requests left')
    assert(
      quotaText(n, 1, n, n, 1).requests.includes('1 lesson slot left. This month · ' + n + ' text requests'),
    )
  }
})
test('explicit lesson age wins over old drafts in both directions, including false', () => {
  for (const older of [false, true]) {
    const original = { older: !older }
    assert.equal(lessonAge({ older }, original), older)
    assert.equal(lessonAge(null, original), !older)
    assert.equal(lessonAge(null, {}, older), older)
    assert.equal(original.older, !older)
  }
})
test('simple sharing practice leads to the reviewed transfer, never back to the first board', () => {
  for (const en of [false, true])
    for (const older of [false, true])
      for (const shares of [2, 3, 4])
        for (let target = shares; target <= 10; target++) {
          const b = verifiedSharing(
            { en, older, coach: {}, lines: [] },
            { object: 'banana', target, shares },
            en,
          )
          const independent = nextScene(b, 1, false, false)
          assert.equal(consolidation(b, false, true), null)
          assert.notEqual(independent.task.target, target)
          for (const trial of [false, true]) {
            const extra = consolidation(b, true, trial)
            assert.equal(extra.task, independent.task)
            assert.equal(extra.line, b.lines[2])
            assert.equal(extra.transfer, true)
          }
        }
})
test('trials use the independent activity after a distinct scaffold, and suppress duplicates', () => {
  for (const id of ['seed', 'paint', 'moon', 'shadow']) {
    const b = sampleLesson(id, true, true)
    if (distinctSupport(b)) assert.equal(consolidation(b, true, true).task, b.tasks[1])
    b.coach.support.task = { ...b.tasks[0], feedback: 'A different message' }
    assert.equal(distinctSupport(b), false)
    assert.equal(consolidation(b, true, true), null)
  }
})
