import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  topics,
  createLesson,
  goalOf,
  caption,
  goalInstructions,
  stepLabel,
  coachStages,
  coachOverview,
  say,
} from '../src/lessons.js'
const preset = { topic: '', custom: '', en: false, mode: 0, index: 0, older: false }
test('three topics have different tasks for each goal and work in both languages', () => {
  for (const en of [true, false])
    for (const older of [true, false])
      topics.forEach((_, index) => {
        const courses = [0, 1, 2].map((mode) => createLesson({ ...preset, mode, index, en, older }))
        assert.equal(new Set(courses.map(goalOf)).size, 3)
        assert.equal(new Set(courses.map((b) => b.lines[1])).size, 3)
        assert.equal(new Set(courses.map((b) => b.lines[2])).size, 3)
        for (const b of courses) {
          assert.equal(b.lines.length, 4)
          assert.equal(b.art.length, 4)
          assert(b.art.every((n) => caption(n, en)))
          assert(b.lines.every((line) => (en ? !/\p{Script=Han}/u.test(line) : /\p{Script=Han}/u.test(line))))
          assert.equal(b.ready, false)
        }
      })
})
test('age changes the count, and custom topics and goals are carried into the plan', () => {
  for (const older of [true, false]) {
    const b = createLesson({ ...preset, mode: 1, older })
    assert(b.lines[1].includes(older ? '5' : '3'))
  }
  const b = createLesson({ ...preset, topic: '小火车', custom: '先后顺序' })
  assert(b.lines[0].includes('小火车'))
  assert(b.lines[2].includes('先后顺序'))
})

test('learning goal instructions count selectable goals, not lesson steps', () => {
  for (const topic of topics) {
    assert.equal(goalInstructions(topic.goals, true), 'Choose one of 3 learning goals or write your own.')
    assert.match(goalInstructions(topic.goals, false), /3 个学习目标/)
  }
  assert.match(goalInstructions(['A', 'B'], true), /2 learning goals/)
  assert.match(goalInstructions([], true), /Write your own/)
  assert.doesNotMatch(goalInstructions(['A'], true), /goals/)
  assert.equal(stepLabel(0, Array(4), true), 'Step 1 of 4')
  assert.equal(stepLabel(1, Array(6), true), 'Step 2 of 6')
})

test('interactive lessons have a single step count and end in reflection', () => {
  for (const en of [false, true]) {
    const labels = coachStages.map((stage, i) => stepLabel(i, coachStages, en) + ' ' + say(en, stage))
    assert.deepEqual(
      labels,
      en
        ? ['Step 1 of 4 Guess', 'Step 2 of 4 Try', 'Step 3 of 4 Test', 'Step 4 of 4 Reflect']
        : ['第 1/4 步 猜一猜', '第 2/4 步 试一试', '第 3/4 步 验证', '第 4/4 步 回顾'],
    )
    assert.match(
      say(en, coachOverview),
      en ? /3 interactive steps and 1 reflection/ : /3 个互动步骤.*1 次回顾/,
    )
  }
})
