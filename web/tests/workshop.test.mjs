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

test('both sites’ take-away stories use verified quantities, including the saved dinosaur prompt', () => {
  const topic = '有16颗恐龙蛋，拿走8颗，还剩几颗？'
  const first = { type: 'subtraction', a: 16, b: 8 }
  for (const text of [
    topic,
    '７岁，有１６颗恐龙蛋，拿走了８颗，孩子总说剩9颗。用十格框练。',
    '有十六枚蛋，取走八枚，还剩多少？',
    '十六只恐龙，跑走八只，还剩几只？',
    '在恐龙谷用十格框练16‑8',
    topic + '（16-8）',
    'Sixteen dinosaur eggs. Take away eight. How many are left?',
  ]) {
    assert.deepEqual(workshopFor(text), first, text)
    assert.deepEqual(workshopFor(text + ' 接着数'), first)
    for (const style of [0, 1, 2])
      assert(checkedArithmetic({ topic: text, goal: personalGoal(text, false, style, null) }))
  }
  const b = lesson(topic, false)
  assert(currentLesson(b))
  assert.deepEqual(b.tasks[1].workshop, { ...first, a: 17 })
  assert.equal(b.tasks[1].options[b.tasks[1].answer], '9')
  const order = {
    kind: 'order',
    hint: '按步骤排。',
    feedback: '数剩下的。',
    options: ['找到蛋', '拿走蛋', '数剩下的蛋'],
  }
  const choose = {
    kind: 'choice',
    hint: '想一想。',
    feedback: '数蛋。',
    options: ['剩8颗', '剩16颗'],
    answer: 0,
  }
  const old = {
    ...b,
    lines: ['数恐龙蛋。', '按步骤排序。', '还剩几颗？', '你是怎么数的？'],
    tasks: [order, choose],
  }
  assert(validLesson(old))
  assert(!currentLesson(old))
  assert(!currentLesson({ ...b, tasks: [b.tasks[0], choose] }))
  assert(!currentLesson({ ...b, tasks: [b.tasks[0], b.tasks[0]] }))
  assert(!currentLesson({ ...b, coach: { ...b.coach, support: { ...b.coach.support, task: order } } }))
  assert(!currentLesson({ ...old, topic: '恐龙蛋', custom: topic }))
  assert(
    !currentLesson({
      ...old,
      topic: '恐龙蛋',
      lines: ['有16枚恐龙蛋。', '拿走8枚。', '还剩几个？', '说一说。'],
    }),
  )
  assert.deepEqual(workshopFor(topic, false), first)
  assert.deepEqual(workshopFor('16 - 8', false), first)
})

test('ambiguous stories never turn into a different lesson or consume an unrelated number', () => {
  for (const topic of [
    '有16枚蛋，拿走8枚，又拿走1枚',
    '有16枚蛋，拿走8-2枚',
    '16减8再减2',
    '有16颗蛋拿走8颗（16-9）',
    '16颗拿走8.5颗',
    '有16枚蛋，拿走了多少枚，还剩8枚？',
    '7岁，拿走8枚蛋，还剩多少？',
    '有21枚蛋，拿走8枚',
    '有5枚蛋，取走8枚',
    '有8枚蛋，拿走-1枚',
  ])
    assert(!checkedArithmetic({ topic }), topic)
  assert(!checkedArithmetic({ topic: '有16颗恐龙蛋，拿走8颗', goal: '练习 16-7' }))
  for (const topic of ['8个苹果平均分给3位朋友，还剩几个？', '恐龙蛋怎样孵化？', '十格框里的恐龙']) {
    assert.equal(arithmeticFor(topic), null)
    assert(checkedArithmetic({ topic }))
  }
  for (let a = 1; a <= 20; a++)
    for (let b = 0; b <= a; b++) {
      const book = lesson('有' + a + '颗蛋，拿走' + b + '颗，还剩多少？', false)
      const [first, test] = book.tasks
      assert(currentLesson(book))
      assert.equal(arithmeticResult(first.workshop), a - b)
      assert.equal(test.workshop.type, 'subtraction')
      assert.notEqual(arithmeticResult(test.workshop), a - b)
    }
})

test('English subtraction stories cannot bypass the checked board in either region', () => {
  for (const topic of [
    '13 stars minus 6',
    '13‐6 stars',
    '13 stars. Take away 6. How many are left?',
    'Thirteen stars, remove six, one at a time.',
  ]) {
    assert.deepEqual(workshopFor(topic, false), { type: 'subtraction', a: 13, b: 6 }, topic)
  }
  for (const topic of [
    '13 stars. Take away 6. Then add 1.',
    '13-6 and subtract 2',
    '13 stars. Take away 6 (13-5)',
  ])
    assert(!checkedArithmetic({ topic }, false), topic)
})
test('later time stays correct through a half-hour comparison and a saved report', () => {
  for (const [topic, start, end] of [
    ['Which is later, 5:00 or 4:30?', 4, 5],
    ['11:30 和 12:00 哪个更晚？', 11, 12],
    ['12:30 or 1:00, which is later?', 12, 1],
  ]) {
    const b = lesson(topic, true)
    const first = b.tasks[0].workshop
    assert.deepEqual(first, { type: 'clock', h: start, m: 30, compareMinutes: 30 })
    assert.equal(b.tasks[1].options[0], end + ':00')
    const row = cleanReport({
      ...workshopReport(first, {}, { first: true, test: true }),
      wrong: { test: [end * 60, end * 60 + 30] },
    })
    assert.deepEqual(row.workshop, first)
    assert.deepEqual(row.wrong.test, [end * 60 + 30])
    assert(currentLesson(b))
    assert(!currentLesson({ ...b, tasks: [b.tasks[0], b.tasks[0]] }))
  }
})
