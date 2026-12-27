import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stepCursor, readCursor, recapFromCursor } from '../src/lessonPosition.js'
import { sampleLesson, shareId } from '../src/discoveries.js'
import { practiceBoard, practiceResult } from '../src/practiceBoard.js'
import { shareReview } from '../src/shareReview.js'
import { phaseType, goalName } from '../src/experimentRules.js'
import { moonTest } from '../src/consolidation.js'
test('a tab position includes no guesses, text, names, submitted values or IDs', () => {
  const c = stepCursor('coach', 2, {
    support: true,
    applying: true,
    topic: 'private',
    guess: 1,
    value: [1, 3, 1],
    id: 'secret',
    outcomes: { first: true, practice: false, unused: true },
  })
  assert.deepEqual(c, {
    kind: 'coach',
    page: 2,
    support: true,
    applying: true,
    completed: ['first'],
    skipped: ['practice'],
  })
  const pos = readCursor('coach', JSON.parse(JSON.stringify(c)))
  assert.equal(pos.applying, true)
  assert.deepEqual(pos.outcomes, { first: true, practice: false })
  for (const kind of ['lesson', 'preview']) assert.equal(readCursor(kind, c).page, 0)
  for (const page of [null, -1, 5, 1.5, '2'])
    assert.equal(readCursor('coach', { kind: 'coach', page }).page, 0)
  assert.equal(readCursor('preview', { kind: 'preview', page: 4 }).page, 0)
})
test('rebuild only completed boards for the recap after reload', () => {
  const b = sampleLesson('share-8-banana-3', true, true)
  const practice = practiceBoard(b).task
  const resume = (outcomes) => recapFromCursor(outcomes, b.tasks[0], practice, b.tasks[1])
  const review = shareReview(resume({ first: true, practice: true, test: true }), true)
  assert.deepEqual(
    review.boards.map((b) => b.equation),
    ['3 × 2 + 2 = 8', '3 × 3 + 0 = 9'],
  )
  assert.equal(shareReview(resume({ first: true, test: false }), true).boards.length, 1)
  assert.equal(resume({ first: false, test: false }), null)
  const moon = sampleLesson('moon', true, true)
  const evidence = recapFromCursor(
    { first: true, test: true },
    moon.tasks[0],
    null,
    moonTest(moon, false).task,
  )
  assert.equal(phaseType(evidence.value), 'half')
  assert.equal(phaseType(evidence.second.value), 'crescent')
})
test('loose amount is conserved separately from items already on plates', () => {
  for (const shares of [2, 3, 4])
    for (let target = shares; target <= 10; target++) {
      const { task } = practiceBoard(sampleLesson(shareId(target, 'banana', shares), true, true))
      const result = practiceResult(task, true)
      if (!task.initialEach) {
        assert.equal(result, null)
        continue
      }
      assert.equal(result.loose + shares * task.initialEach, target)
      assert.equal(result.gain * shares + result.remainder, result.loose)
      assert.equal(result.total * shares + result.remainder, target)
      assert.match(
        goalName(task, (_, en) => en),
        new RegExp('^' + result.gain + ' more each'),
      )
    }
})

test('unstructured sharing lessons get a counted illustration only for a supported inventory', async () => {
  const { discussionInventory } = await import('../src/discussions.js')
  const b = { topic: 'Bunny at the forest fruit shop shares 8 bananas among 3 friends', older: true }
  assert.equal(discussionInventory(b).target, 8)
  assert.equal(discussionInventory({ ...b, topic: '小兔子把8根香蕉平均分给3位朋友' }).object, 'banana')
  assert.equal(discussionInventory({ ...b, topic: 'Share 8 bananas among 3 friends' }, 2).target, 9)
  assert.equal(discussionInventory({ topic: 'Share 100 bananas among 3 friends' }), null)
  assert.equal(discussionInventory({ topic: 'How do bananas grow?' }), null)
})
