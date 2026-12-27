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
