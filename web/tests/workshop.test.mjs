import test from 'node:test'
import assert from 'node:assert/strict'
import { workshopLesson, workshopFor, clockAngles, validWorkshop } from '../../server/taskBrief.mjs'
import { validLesson } from '../src/guide.js'
import { currentLesson } from '../src/contentPolicy.js'
import { consolidation } from '../src/consolidation.js'
import { personalGoal } from '../src/learning.js'
const lesson = (topic, en) => {
  const story = {
    title: en ? 'Clock game' : '小兔学数数',
    opening: en ? 'Bunny brought a clock.' : '小兔在学数数。',
    reflection: en ? 'What moved?' : '怎么走的？',
    home: en ? 'Talk to an adult.' : '和大人说说吧。',
    cover: { focus: 'rabbit', accent: 'leaf', layout: 'hills', palette: 'meadow' },
  }
  return {
    ...workshopLesson(workshopFor(topic), en, story),
    id: 'test',
    familyTrial: true,
    topic,
    en,
    art: [1, 2, 3, 4],
    mode: 0,
    index: 0,
    generationId: 'abc',
  }
}
test('hands track every minute and move through noon', () => {
  assert.deepEqual(clockAngles(3, 30), { short: 105, long: 180 })
  for (let h = 1; h <= 12; h++)
    for (let m = 0; m < 60; m++) {
      const a = clockAngles(h, m)
      assert.equal(a.short % 30, m / 2)
      assert.equal(a.long, m * 6)
    }
  assert.equal(workshopFor('clock 3:71'), null)
  for (const topic of ['把3:30看成6点，时针和分针分不清', 'hour and minute hands at 3:30', '钟表 3 点半']) {
    const en = topic.startsWith('hour')
    const b = lesson(topic, en)
    assert(validLesson(b) && currentLesson(b))
    assert.equal(b.tasks[0].options[0], '3:30')
    assert.match(b.tasks[0].feedback, /3 和 4 之间的正中间|halfway between 3 and 4/)
    assert.equal(b.coach.support.task.options[0], '3:00')
    assert.equal(consolidation(b, true).task.options[0], '5:30')
    assert(!currentLesson({ ...b, tasks: [{ kind: 'choice' }] }))
  }
})
test('count on from the larger addend and never treat the starting spot as a jump', () => {
  for (let a = 1; a <= 19; a++)
    for (let b = 1; b <= 20 - a; b++) {
      const book = lesson('从大数接着数 ' + a + '+' + b, false)
      assert(validLesson(book) && currentLesson(book))
      assert.equal(book.tasks[0].workshop.a, Math.max(a, b))
      assert.equal(book.tasks[0].options[0], String(a + b))
      assert(validWorkshop(book.tasks[1].workshop))
    }
  assert.match(personalGoal('怎样从大数接着数？', false, 0, null), /起点/)
})

import {
  checkedArithmetic,
  arithmeticFor,
  statedAge,
  compatibleAge,
  arithmeticResult,
} from '../../server/taskBrief.mjs'
import { nextBrief, workshopReport, practiceWorkshop, personalRequest, cleanReport } from '../src/learning.js'
import { progressKey } from '../src/courseProgress.js'
test('18 minus 9 always means 9 across punctuation, languages and a wrong guess in the brief', () => {
  for (const topic of [
    '孩子7岁，18−9总算成8',
    '18-9=7',
    '18－9',
    '十八减九',
    '18 减去 9',
    '18 – 9',
    'eighteen minus nine',
    '18 minus 9',
  ]) {
    assert.deepEqual(arithmeticFor(topic), { type: 'subtraction', a: 18, b: 9 }, topic)
    const b = lesson(topic, /minus/.test(topic))
    assert.equal(b.tasks[0].options[b.tasks[0].answer], '9')
    assert.match(b.tasks[0].feedback, /18 − 9 = 9/)
    assert.equal(b.coach.support.task.workshop.b, 8)
    assert.equal(b.tasks[1].options[0], '10')
    assert(currentLesson(b))
    for (const wrong of [7, 8]) {
      const c = structuredClone(b)
      c.tasks[0].options[0] = String(wrong)
      assert.equal(currentLesson(c), false)
      const old = { ...b, tasks: [{ kind: 'choice', answer: 1, options: ['8', '7'] }, b.tasks[1]] }
      assert.equal(currentLesson(old), false)
    }
  }
  for (const topic of ['21-9', '1-8', '18-9-2', '18.5-9', '18×9', '-3+4'])
    assert.equal(checkedArithmetic({ topic }), false, topic)
})
test('every supported arithmetic prompt, practice and transfer has a checked solution', () => {
  for (let a = 1; a <= 20; a++)
    for (let b = 0; b <= a; b++)
      for (const sign of ['+', '−']) {
        if (sign === '+' && a + b > 20) continue
        const book = lesson(a + sign + b, false)
        assert(validLesson(book) && currentLesson(book), book.topic)
        assert.equal(arithmeticResult(book.tasks[0].workshop), sign === '+' ? a + b : a - b)
        for (const t of [...book.tasks, book.coach.support.task]) {
          assert(validWorkshop(t.workshop))
          assert.equal(t.options[t.answer], String(arithmeticResult(t.workshop)))
        }
        assert(validWorkshop(practiceWorkshop({ workshop: book.tasks[0].workshop })))
      }
})
test('stage-level mistakes survive summary validation but choices and private data never enter the next brief', () => {
  const r = workshopReport(
    workshopFor('18−9'),
    { first: 'far', practice: 'short', test: 'short' },
    { first: true, test: true },
    'corrected',
  )
  const saved = cleanReport({ ...r, age: 7, raw: 'private', ref: 'private' })
  assert.deepEqual(
    saved.steps.map((v) => v.issue),
    ['far', 'short', 'short'],
  )
  assert.equal(saved.age, 7)
  const next = nextBrief(saved, false)
  assert.match(next.topic, /17 − 9/)
  assert.match(next.goal, /十格框/)
  const input = personalRequest(next.topic, false, 7, next.goal)
  assert(!JSON.stringify(input).match(/private|steps|far|short|corrected/))
  assert.equal(input.ageGroup, '7')
  assert.equal(statedAge('a 7-year-old solves 18−9'), 7)
  assert.equal(compatibleAge('孩子7岁', '5-6'), false)
  assert.equal(compatibleAge('7个苹果', '5-6'), true)
  const b = { id: 'example', familyTrial: true }
  assert.notEqual(progressKey(b, 0), progressKey(b, 0, true))
  assert.notEqual(progressKey(b, 0), progressKey(b, 1))
  assert.equal(progressKey({ sample: true, id: 'sample' }, 0), null)
})

import { teachingState, readTeaching } from '../src/courseProgress.js'
test('a tab reload can recover stage-level error categories but never submitted answers', () => {
  const state = teachingState(
    { first: 'far', practice: 'short', test: 'hour', value: 8, raw: 'private', help: true },
    'corrected',
  )
  assert.deepEqual(state, {
    events: { first: 'far', practice: 'short', test: 'hour', help: true },
    challenge: 'corrected',
  })
  assert.deepEqual(teachingState({ first: '8', practice: 9, test: { x: 'raw' } }, 'other'), {
    events: {},
    challenge: null,
  })
  const storage = { getItem: (k) => (k === 'lesson' ? JSON.stringify(state) : null) }
  assert.deepEqual(readTeaching('lesson', storage), state)
  assert.deepEqual(readTeaching('different', storage), teachingState())
})
