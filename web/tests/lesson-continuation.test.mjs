import test from 'node:test'
import assert from 'node:assert/strict'
import { practiceBoard, practiceResult, initialPlates } from '../src/practiceBoard.js'
import { sampleLesson, shareId, items } from '../src/discoveries.js'
import { fairRound, sharingHint } from '../src/coachSteps.js'
import { place, sharesMatch } from '../src/experimentRules.js'
import { verifiedSharing } from '../../server/taskBrief.mjs'
test('8 bananas continue from one each, leaving 5 outside, then 2 each and 2 left', () => {
  for (const en of [false, true]) {
    const t = (zh, eng) => (en ? eng : zh)
    const lesson = sampleLesson('share-8-banana-3', en, true)
    const checked = verifiedSharing(lesson, { target: 8, shares: 3, object: 'banana' }, en)
    for (const b of [lesson, checked]) {
      const { intro, line, task } = practiceBoard(b)
      assert.match(intro, /8.*1.*5/)
      assert.match(line, /5/)
      let p = initialPlates(task)
      assert.deepEqual(p, [1, 1, 1])
      assert.equal(place(p, task.target, 0, -1, task.initialEach), p)
      assert.match(sharingHint(task, p, t), /5/)
      assert.deepEqual(fairRound(task, p, t).value, [2, 2, 2])
      assert.deepEqual(place(place(p, 8, 1, 1), 8, 1, -1, 1), p)
      for (let i = 0; i < 3; i++) p = place(p, task.target, i, 1)
      assert(sharesMatch(p, 8))
      assert.equal(fairRound(task, p, t), null)
      const result = practiceResult(task, en)
      assert.equal(result.equation, '3 × 1 + 2 = 5')
      assert.equal(result.total, 2)
      assert.match(task.feedback, /3 × 1 \+ 2 = 5/)
      assert.match(result.spoken, en ? /3 times 1 plus 2 equals 5/ : /3乘1加2等于5/)
      assert.deepEqual(initialPlates(b.tasks[1]), [0, 0, 0])
      assert.equal(b.coach.support.task.target, 5)
    }
  }
})
test('only a valid whole-round remainder of the same item and group can carry over', () => {
  for (const object of items)
    for (const shares of [2, 3, 4])
      for (let target = shares; target <= 10; target++) {
        const b = sampleLesson(shareId(target, object, shares), false, false)
        const small = b.coach.support.task
        const { task } = practiceBoard(b)
        const values = initialPlates(task)
        const carried = values.reduce((a, n) => a + n, 0)
        assert.equal(task.target - carried, small.target)
        if (carried) {
          assert.equal(target, task.target)
          assert.equal(small.shares, shares)
          assert.equal(small.object, object)
          assert.equal(carried % shares, 0)
        } else assert.deepEqual(task, small)
        assert(!sharesMatch(values, task.target))
      }
})
