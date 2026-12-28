import assert from 'node:assert/strict'
import test from 'node:test'
import {
  demoBoards,
  sharingIssue,
  saveLearning,
  readLearning,
  reportFor,
  practiceFor,
  personalGoal,
  personalRequest,
} from '../src/learning.js'
import { sampleRef, shareId } from '../src/discoveries.js'
import { place, sharesMatch } from '../src/experimentRules.js'

const topic = '8 根香蕉分给 3 位朋友，剩下的也要分吗？'
const { task } = demoBoards(topic)
test('same total leads to different support only after a check', () => {
  assert.equal(sharingIssue(task, [3, 3, 2]), 'excess')
  assert.equal(sharingIssue(task, [1, 1, 1]), 'round')
  assert.equal(sharingIssue(task, [4, 2, 2]), 'excess')
  assert.equal(sharingIssue(task, [4, 3, 1]), 'compare')
  for (const bad of [
    [2, 2, 2],
    [3, 3, 3],
    [1, 2],
    [-1, 1, 1],
    [1.5, 1, 2],
  ])
    assert.equal(sharingIssue(task, bad), null)
})
test('parent example uses actual quantities and every legal board can be corrected one item at a time', () => {
  for (let k = 2; k <= 4; k++)
    for (let n = k; n <= 10; n++) {
      const { task, examples, id } = demoBoards(n + ' 个苹果分给 ' + k + ' 位朋友，怎么分？')
      assert.equal(id, shareId(n, 'apple', k))
      assert.equal(new Set(examples.map((v) => sharingIssue(task, v))).size, examples.length)
      for (const v of examples) {
        assert(sharingIssue(task, v))
        let row = v
        for (let i = 0; i <= 20 && !sharesMatch(row, n); i++) {
          const high = Math.max(...row),
            take = high > Math.floor(n / k)
          const after = place(row, n, row.indexOf(take ? high : Math.min(...row)), take ? -1 : 1)
          assert.notEqual(row, after)
          row = after
        }
        assert(sharesMatch(row, n))
      }
    }
})
test('report stores summarized evidence only, never a trial board or private text', () => {
  let s = null
  const storage = {
    getItem: () => s,
    setItem: (k, data) => {
      s = data
    },
  }
  const r = reportFor(task, 'round', false, { first: true, test: false })
  assert.equal(r.transfer, false)
  assert.equal(r.done, true)
  assert.equal(reportFor(task, null, false, {}), null)
  assert.equal(reportFor(task, 'compare', true, { first: false, test: true }, 'test').done, true)
  for (let i = 0; i < 8; i++) saveLearning(storage, 0, { ...r, raw: 'private', values: [3, 3, 2] })
  assert(!s.includes('private') && !s.includes('values'))
  assert.equal(readLearning(storage)[0].length, 5)
  saveLearning(storage, 1, { ...r, style: 1, age: 5 })
  saveLearning(storage, 0, null)
  assert.equal(readLearning(storage)[0].length, 0)
  assert.deepEqual(readLearning(storage)[1], [{ ...r, style: 1, age: 5 }])
  s = 'broken'
  assert.throws(() => saveLearning(storage, 1, r))
  assert.equal(s, 'broken')
})
test('new practice changes quantity and goals never leak the learner or old profile into another topic', () => {
  for (const issue of ['compare', 'excess', 'round']) {
    const r = reportFor(task, issue, false, { first: true, test: true })
    const next = sampleRef(practiceFor(r))
    assert.equal(next.shares, r.people)
    assert.notEqual(next.count, r.total)
    if (issue === 'excess') assert.notEqual(next.count % r.people, 0)
    for (const en of [true, false])
      for (const style of [0, 1, 2]) {
        const subject = en ? 'How can 3 friends share 8 bananas equally?' : topic
        const goal = personalGoal(subject, en, style, r)
        assert.notEqual(goal, personalGoal(subject, en, style, null))
        assert.equal(personalGoal('Moon', en, style, r), personalGoal('Moon', en, style, null))
        const input = personalRequest(subject, en, 6, goal)
        assert.equal(input.ageGroup, '5-6')
        assert.deepEqual(Object.keys(input).sort(), [
          'adaptive',
          'ageGroup',
          'edition',
          'en',
          'goal',
          'guided',
          'topic',
        ])
      }
  }
  assert.throws(() => personalRequest(topic, false, 0, 'goal'))
  assert.throws(() => personalRequest('x'.repeat(111), true, 5, 'goal'))
})

test('trial updates a single profile entry without counting as child mastery or copying raw answers', async () => {
  const { sharingProgress, workshopReport, nextBrief, profileGoal, saveSettings } = await import(
    '../src/learning.js'
  )
  const { motifOf, workshopFor } = await import('../../server/taskBrief.mjs')
  const mem = new Map()
  const storage = { getItem: (k) => mem.get(k), setItem: (k, v) => mem.set(k, v) }
  assert.equal(motifOf('training'), undefined)
  for (const q of ['3:30 + trains', '列车 ３：３０', 'My kid loves trains and reads 3:30 as six.']) {
    assert.deepEqual(workshopFor(q), { type: 'clock', h: 3, m: 30 })
    assert.equal(motifOf(q), 'train')
  }
  const settings = saveSettings(storage, 1, { age: 7, interest: motifOf('恐龙') })
  const report = {
    ...workshopReport(workshopFor('18−9'), { first: 'far' }, {}, null),
    ref: crypto.randomUUID(),
    trial: true,
    idea: 1,
    hints: 2,
    raw: 'private',
  }
  saveLearning(storage, 1, report)
  saveLearning(storage, 1, { ...report, done: true, challenge: 'independent' })
  const [other, rows] = readLearning(storage)
  assert.equal(other.length, 0)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].done, true)
  assert.equal(rows[0].hints, 2)
  assert.equal(rows[0].idea, 1)
  assert.equal(sharingProgress(rows).attempted, 0)
  const next = nextBrief(rows[0], false)
  const goal = profileGoal(next.goal, settings[1].interest, false, next.topic)
  assert.match(goal, /恐龙.*十格框/)
  assert.doesNotMatch(JSON.stringify(rows), /private/)
  assert.doesNotMatch(
    JSON.stringify(personalRequest(next.topic, false, 7, goal)),
    /trial|hints|idea|private|far/,
  )
})

test('non-math preview stores a lesson reference and retry stage without free text', async () => {
  const { cleanReport } = await import('../src/learning.js')
  const row = cleanReport({
    ref: crypto.randomUUID(),
    activity: crypto.randomUUID(),
    trial: true,
    steps: [{ step: 'test', issue: 'retry', answer: 'private' }],
    idea: 0,
    hints: 1,
    challenge: 'corrected',
  })
  assert.deepEqual(row.steps, [{ step: 'test', issue: 'retry' }])
  assert.equal(row.issue, 'retry')
  assert.equal(cleanReport({ ...row, activity: 'private' }), null)
})
