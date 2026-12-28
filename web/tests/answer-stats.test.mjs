import test from 'node:test'
import assert from 'node:assert/strict'
import { addMistake, cleanStats, recordAction } from '../src/answerStats.js'
import {
  cleanReport,
  comparisons,
  personalRequest,
  personalGoal,
  profileGoal,
  workshopReport,
} from '../src/learning.js'
import { teachingState } from '../src/courseProgress.js'
import { motifs, workshopFor } from '../../server/taskBrief.mjs'
import { storyReview } from '../src/practiceSetting.js'
import { snapshot } from '../src/syncStorage.js'

test('all submitted checks count even when the same value is submitted twice, never movement or help', () => {
  let stats
  for (const type of ['hint', 'move', 'demo', 'retry', 'retry', 'pass'])
    stats = recordAction(stats, 'first', type)
  stats = recordAction(stats, 'practice', 'pass')
  stats = recordAction(stats, 'test', 'hint')
  stats = recordAction(stats, 'test', 'retry')
  stats = teachingState({ stats }, null).events.stats
  stats = recordAction(stats, 'test', 'pass')
  assert.deepEqual(stats, {
    first: { attempts: 3, hints: 1, state: 'passed', firstCorrect: false },
    practice: { attempts: 1, hints: 0, state: 'passed', firstCorrect: true },
    test: { attempts: 2, hints: 1, state: 'passed', firstCorrect: false },
  })
  assert.equal(
    Object.values(stats).reduce((n, row) => n + row.attempts, 0),
    6,
  )
  assert.deepEqual(recordAction(undefined, 'test', 'skip').test, { state: 'skipped', attempts: 0, hints: 0 })
})
test('first correct and skipped practice stay distinct; no guessing historical totals', () => {
  const report = workshopReport(workshopFor('5:30'), {}, { first: true, test: true }, 'independent')
  assert.equal(cleanReport(report).stats, undefined)
  const stats = recordAction(recordAction(undefined, 'first', 'pass'), 'test', 'pass')
  const copy = cleanReport({ ...report, stats })
  assert.equal(copy.stats.test.attempts, 1)
  assert.equal(copy.stats.test.firstCorrect, true)
  assert.equal(copy.stats.practice, undefined)
  assert.equal(cleanStats({ first: { attempts: -1, hints: 0 }, freeText: 'secret' }), undefined)
})
test('keep first numeric mistake locally, transfer counts only and never send answers to generation', () => {
  let wrong
  for (const n of [9, 9, 6, 7, 1, 2, 3, 4, 5]) wrong = addMistake(wrong, n)
  assert.deepEqual(wrong, [9, 1, 2, 3, 4, 5])
  const workshop = workshopFor('16-8')
  const report = cleanReport({
    ...workshopReport(workshop, { first: 'short' }, { first: true, test: true }, 'independent'),
    stats: { first: { attempts: 10, hints: 2, state: 'passed', firstCorrect: false, raw: 'secret' } },
    wrong: { first: wrong },
  })
  assert.equal(comparisons(workshop, report.wrong)[0].attempts[0], '9')
  const storage = { getItem: (k) => (k === 'kb-family-learning-v1' ? JSON.stringify([[report]]) : null) }
  const row = snapshot(storage, 0).rows[0]
  assert.equal(row.stats.first.attempts, 10)
  assert.equal(row.wrong, undefined)
  assert.doesNotMatch(JSON.stringify(row), /secret/)
  const goal = profileGoal(
    personalGoal('15−8 怎样算？', false, 0, report),
    'dinosaur',
    false,
    '15−8 怎样算？',
  )
  assert.doesNotMatch(
    JSON.stringify(personalRequest('15−8 怎样算？', false, 7, goal)),
    /attempts|hints|stats|firstCorrect|wrong|secret/,
  )
})
test('all profile goals fit the request and keep the interest in a sentence and the review', () => {
  for (const en of [true, false])
    for (const interest of Object.keys(motifs))
      for (const style of [0, 1, 2]) {
        for (const topic of [
          '16−8',
          '5:30',
          '8+4',
          en ? 'How do we share 8 apples equally?' : '8个苹果怎么平均分？',
          en ? 'How does a seed sprout?' : '种子怎么发芽？',
        ]) {
          const workshop = workshopFor(topic)
          for (const issue of [
            null,
            ...(workshop?.type === 'clock'
              ? ['hour', 'minute']
              : workshop
                ? ['short', 'far']
                : ['round', 'excess', 'compare']),
          ]) {
            const goal = profileGoal(personalGoal(topic, en, style, { workshop, issue }), interest, en, topic)
            assert.ok(goal.toLowerCase().includes(motifs[interest][+en]), goal)
            assert.doesNotMatch(goal, /theme\.|情境。/)
            assert.ok([...goal].length <= 110, goal)
            const review = storyReview(
              interest,
              en,
              en ? 'How did you check?' : '你怎样检查？',
              workshop?.type || 'share',
            )
            assert.ok(review.toLowerCase().includes(motifs[interest][+en]))
          }
        }
      }
})
