import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampleLesson } from '../src/discoveries.js'
import { goalName } from '../src/experimentRules.js'
import { verifiedSharing } from '../../server/taskBrief.mjs'
import { stepPrompt } from '../src/lessons.js'
import { checkedBoard, shareReview, predictionLabel } from '../src/shareReview.js'
import { lessonBlocked, storyBlocked } from '../src/quotaText.js'
const board = (n, value) => ({ task: { lab: 'share', shares: 3, target: n, object: 'banana' }, value })
test('solved boards, leftovers and spoken arithmetic agree, including zero', () => {
  const evidence = { ...board(8, [2, 2, 2]), second: board(9, [3, 3, 3]) }
  const result = shareReview(evidence, false)
  assert.deepEqual(
    result.boards.map((b) => b.equation),
    ['3 × 2 + 2 = 8', '3 × 3 + 0 = 9'],
  )
  assert.match(result.spoken, /剩 2 根。验算，3乘2加2等于8。.*剩 0 根。验算，3乘3加0等于9。/)
  assert.match(
    shareReview(evidence, true).spoken,
    /3 times 2 plus 2 equals 8.*0 left.*3 times 3 plus 0 equals 9/,
  )
  assert.equal(result.yes, false)
  assert.equal(
    goalName(evidence.task, (zh) => zh),
    '每人 2 根，剩 2 根',
  )
})
test('skip, repeated practice, invalid and corrected boards do not invent a comparison', () => {
  const good = board(8, [2, 2, 2])
  assert.equal(shareReview(null, false), null)
  assert.equal(shareReview(board(8, [3, 2, 2]), false), null)
  assert.equal(checkedBoard(board(8, [4, 4]), false), null)
  for (const second of [undefined, good, board(9, [4, 3, 2])]) {
    const review = shareReview({ ...good, second }, true)
    assert.equal(review.boards.length, 1)
    assert.equal(review.yes, true)
    assert.doesNotMatch(review.spoken, /9 bananas/)
  }
  assert.equal(shareReview({ ...good, second: board(5, [1, 1, 1]) }, false).yes, true)
  assert.equal(shareReview(board(9, [3, 3, 3]), false).yes, false)
})
test('all legal completed boards preserve totals and remainder in both languages', () => {
  for (const en of [true, false])
    for (let shares = 2; shares <= 4; shares++)
      for (let target = shares; target <= 10; target++) {
        const task = { lab: 'share', object: 'apple', target, shares }
        const value = Array(shares).fill(Math.floor(target / shares))
        const row = checkedBoard({ task, value }, en)
        assert.equal(row.remainder + value.reduce((a, b) => a + b), target)
        assert(row.spoken.includes(row.left))
      }
})
test('opposite yes/no questions align with the actual share prediction', () => {
  for (const en of [true, false]) {
    const sample = sampleLesson('share-8-banana-3', en, true)
    const generated = verifiedSharing({ ...sample, sample: false }, sample.tasks[0], en)
    assert.equal(predictionLabel(sample, 0), en ? 'Yes, none will be left' : '是，正好分完')
    assert.equal(predictionLabel(generated, 0), en ? 'Yes, some will be left' : '是，会有剩余')
    assert.equal(predictionLabel(generated, 1), en ? 'No, none will be left' : '否，正好分完')
    const other = sampleLesson('paint', en, true)
    assert.equal(predictionLabel(other, 0), other.coach.ideas[0].label)
  }
})
test('step label is rendered once without stripping quantities', () => {
  for (const prefix of ['第二步：', '2. ', '2、', 'Scene 2: ', 'Step 2 - ', '②'])
    assert.equal(stepPrompt(prefix + '分香蕉', 1), '分香蕉')
  for (const line of ['2.5 kg', '2 根香蕉', '3 × 2 = 6', '第 3 步的结果呢？'])
    assert.equal(stepPrompt(line, 1), line)
})
test('exhausted text stops both kinds of AI creation, other limits stay independent', () => {
  for (const blocked of [storyBlocked, lessonBlocked])
    assert(blocked({ textRemaining: 0, planRemaining: 2, availableBooks: 1 }))
  assert(!storyBlocked({ textRemaining: 2, planRemaining: 0, availableBooks: 1 }))
  assert(!lessonBlocked({ textRemaining: 2, planRemaining: 1, availableBooks: 0 }))
})
