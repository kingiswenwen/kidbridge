import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { checkedSharingLesson, familyBoard, validShare, verifiedSharing } from '../../server/taskBrief.mjs'
import { validateTeaching } from '../../server/activity.mjs'
import { consolidation } from '../src/consolidation.js'
import { practiceBoard } from '../src/practiceBoard.js'
import { cleanReport, demoBoards, reportFor, nextBrief, sharingIssue } from '../src/learning.js'
import { sampleLesson, matchQuestion } from '../src/discoveries.js'
import { place, sharesMatch } from '../src/experimentRules.js'
import { friendName } from '../src/coachSteps.js'
import { predictionLabel, shareReview } from '../src/shareReview.js'

const topic = 'My 5-year-old loves birds. Share 15 grapes equally among 5 birds. How many each?'
const input = { topic, ageGroup: '5-6', en: true }
const original = familyBoard(input)
const b = verifiedSharing({ ...input, familyTrial: true, lines: [], coach: {} }, original, true)
const [first, transfer] = b.tasks
const initial = Array(5).fill(0)
const t = (_, en) => en

test('the bird lesson uses three distinct boards and the exact final-round question', () => {
  assert.deepEqual(original, { target: 15, shares: 5, object: 'grape', recipient: 'bird' })
  assert.deepEqual(
    familyBoard({ topic: '五岁孩子喜欢小鸟，十五颗葡萄平均分给五只小鸟，每只分几颗？' }),
    original,
  )
  assert.equal(matchQuestion(topic), 'share-15-grape-5-bird')
  assert.equal(demoBoards(topic).task.recipient, 'bird')
  assert.equal(sampleLesson(demoBoards(topic).id, true, true).tasks[0].recipient, 'bird')
  assert.match(b.coach.question, /each bird one grape per round.*after the last full round/)
  assert.deepEqual(
    [0, 1].map((i) => predictionLabel(b, i)),
    ['Yes, some will be left', 'No, none will be left'],
  )
  const practice = practiceBoard(b)
  assert.deepEqual(
    [first, practice.task, transfer].map((task) => task.target),
    [15, 6, 12],
  )
  for (const line of [b.lines[1], practice.line, b.lines[2]]) assert.match(line, /grapes.*5 birds/)
  assert.equal(consolidation(b, false), null)
  assert.equal(consolidation(b, true).task, transfer)
  assert.match(first.feedback, /5 × 3 \+ 0 = 15/)
  assert.match(practice.task.feedback, /5 × 1 \+ 1 = 6/)
  assert.match(transfer.feedback, /5 × 2 \+ 2 = 12/)
  validateTeaching(b.lines, b.tasks, b.coach, true)
  assert(checkedSharingLesson(b))
  assert(!checkedSharingLesson({ ...b, tasks: [first, first] }))
  assert(!checkedSharingLesson({ ...b, tasks: [{ kind: 'order' }, { kind: 'choice' }] }))
  assert(!checkedSharingLesson({ ...b, tasks: [first, { ...transfer, recipient: undefined }] }))
  assert(checkedSharingLesson({ ...b, topic: 'Grapes for the birds' }))
})
test('five live plates detect a missed round and an unequal split before a distinct checked review', () => {
  assert.equal(sharingIssue(first, initial), 'round')
  const next = place(initial, 15, 4, 1)
  assert.equal(sharingIssue(first, next), 'compare')
  assert.equal(friendName(4, t, first), 'Bird 5')
  assert.equal(sharesMatch([3, 3, 3, 3, 3], 15), true)
  assert.equal(sharesMatch([2, 2, 2, 2, 2], 12), true)
  const review = shareReview(
    { task: first, value: Array(5).fill(3), second: { task: transfer, value: Array(5).fill(2) } },
    true,
  )
  assert.match(review.spoken, /15 grapes.*5 birds get 3.*12 grapes.*5 birds get 2/)
  assert.equal(review.yes, false)
  const saved = cleanReport(reportFor(first, 'round', true, { first: true, test: true }))
  assert.equal(saved.people, 5)
  const nextQuestion = familyBoard(nextBrief(saved, true))
  assert.equal(nextQuestion.recipient, 'bird')
  assert.equal(nextQuestion.shares, 5)
  assert.notEqual(nextQuestion.target, 15)
})
test('missing or unsupported counts are never converted to a default apple board', () => {
  for (const topic of [
    'Share 15 grapes equally among birds',
    'How can 6 birds share 15 grapes?',
    'Share 15 grapes and 3 apples among 5 birds.',
    '8根香蕉平均分给几个人？',
    '21个苹果分给3人',
  ]) {
    const board = familyBoard({ topic })
    assert(board && !validShare(board), topic)
  }
  for (const topic of [
    '4岁怎么分辨b和p',
    'Share a story about 3 little pigs',
    'Which number is between 3 and 5?',
  ])
    assert.equal(familyBoard({ topic }), undefined, topic)
})
test('the opening image renders fifteen single berries and the alternative tool offers all five birds', async (testContext) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  testContext.after(() => vite.close())
  const { LessonArt } = await vite.ssrLoadModule('/src/Play.jsx')
  const { ShareTutor } = await vite.ssrLoadModule('/src/ShareTutor.jsx')
  const illustration = renderToStaticMarkup(createElement(LessonArt, { b }))
  assert.equal(illustration.match(/grapeDot/g)?.length, 15)
  const tutor = renderToStaticMarkup(
    createElement(ShareTutor, { task: first, values: initial, method: 'round', t }),
  )
  assert.equal(tutor.match(/aria-label="Bird [1-5] · 0, give one"/g)?.length, 5)
  assert.match(tutor, /Bird 5/)
})
