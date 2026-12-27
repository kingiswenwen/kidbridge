import test from 'node:test'
import assert from 'node:assert/strict'
import { familyBoard, division } from '../../server/taskBrief.mjs'
import { matchQuestion, sampleLesson } from '../src/discoveries.js'
import {
  demoBoards,
  sharingIssue,
  reportFor,
  nextBrief,
  readSettings,
  saveSettings,
  sharingProgress,
  profileGoal,
  personalRequest,
} from '../src/learning.js'
import { sharesMatch } from '../src/experimentRules.js'
import { fairRound } from '../src/coachSteps.js'

test('current arrangement wins after any previous mistake in both the demo and the player', () => {
  const t = (a, b) => b
  for (const topic of [
    '11颗星星分给3位宇航员，怎么分？',
    '火箭带着11个苹果分给3位朋友',
    'Three dinosaurs share 11 cookies',
    '11 apples for 3 friends to share',
  ]) {
    const { task, id } = demoBoards(topic)
    assert.equal(task.target, 11, topic)
    assert.equal(task.shares, 3)
    assert.equal(sampleLesson(id, true, true).tasks[0].target, 11)
    assert.equal(sharingIssue(task, [2, 2, 2]), 'round')
    assert.equal(sharingIssue(task, [4, 3, 2]), 'compare')
    assert.equal(sharingIssue(task, [4, 4, 3]), 'excess')
    assert(sharesMatch([3, 3, 3], 11))
    assert.equal(sharingIssue(task, [3, 3, 3]), null)
    assert.equal(fairRound(task, [3, 3, 3], t), null)
    assert.equal(division(11, 3).remainder, 2)
  }
  assert.equal(sharesMatch([3, 3], 8), false)
  assert.equal(sharesMatch([3, 3, 3, 3], 14), true)
})
test('the report and lesson handoff have the same inventory and difficulty without the profile or raw answers', () => {
  const task = demoBoards('火箭带11颗星星分给3人').task
  for (const [key, object] of [
    ['round', 'apple'],
    ['compare', 'orange'],
    ['excess', 'strawberry'],
  ]) {
    const report = reportFor(task, key, true, { first: true, test: true })
    for (const en of [true, false]) {
      const next = nextBrief(report, en)
      const board = familyBoard(next)
      assert.equal(board.object, object)
      assert.equal(board.shares, 3)
      assert.equal(next.issue, key)
      assert.match(matchQuestion(next.topic), /^share-/)
      const goal = profileGoal(next.goal, 'rocket', en, next.topic)
      assert.equal(familyBoard(personalRequest(next.topic, en, 5, goal)).target, board.target)
      assert.doesNotMatch(goal, /Bunny|小兔|3,3,3/)
    }
  }
})
test('separate saved age and interests, limited mastery evidence and no inference from skips', () => {
  let s = null
  const storage = {
    getItem: () => s,
    setItem: (k, v) => {
      s = v
    },
  }
  saveSettings(storage, 0, { age: 5, interest: 'rocket', contact: 'sensitive' })
  saveSettings(storage, 1, { age: 3, interest: 'dinosaur' })
  assert.deepEqual(
    readSettings(storage).map((p) => p.age),
    [5, 3, 0],
  )
  assert(!s.includes('sensitive'))
  assert.throws(() => saveSettings(storage, 1, { age: 5, interest: 'free text' }))
  assert.equal(profileGoal('Count', 'rocket', true, 'Dinosaur party'), 'Count')
  assert.deepEqual(
    sharingProgress([{ challenge: 'skipped' }, { challenge: 'corrected' }, { challenge: 'independent' }, {}]),
    { attempted: 2, independent: 1, latest: 'skipped' },
  )
})
