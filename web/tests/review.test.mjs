import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import {
  matchQuestion,
  sampleLesson,
  items,
  portion,
  shareId,
  shareQuestion,
  sharingPrompt,
} from '../src/discoveries.js'
import { discussionArt, topicGoal } from '../src/discussions.js'
import { createLesson } from '../src/lessons.js'
import { changePaint, blend } from '../src/experimentRules.js'
import { words, roundFor } from '../src/materials.js'
import { clipFor } from '../src/speech.js'
import { validLesson } from '../src/guide.js'

test('a family question must not silently change the number of friends or pieces', () => {
  for (const q of [
    '九个苹果平均分给三个同学，每人有几个？',
    'How could three sisters share nine apples?',
    '９个苹果分给３个孩子',
    '9个苹果分给3个人，怎么分？',
  ])
    assert.equal(matchQuestion(q), 'share-9-apple-3')
  for (const q of [
    '九个苹果怎么分？',
    '三个人怎么分？',
    '十一个苹果分给3个人',
    '九个苹果，三个朋友还是两个朋友，怎么分？',
    '七个苹果和两个橙子分给3个人',
    '九个苹果分给三位同学和一位老师',
    '九个苹果和橙子分给三个人',
    'Share 9 apples and oranges among three siblings',
    '9.5个苹果分给三个人',
    '11 apples to share with two brothers',
    'Share -7 apples among 3 friends',
    'Divide 5 apples and 3 berries among 2 children',
    'How to share 6 oranges with my family?',
  ]) {
    assert(shareQuestion(q), q)
    assert.equal(matchQuestion(q), null, q)
  }
})
test('all 144 valid trays can be round-tripped through the two parent previews', () => {
  for (const id of items)
    for (const shares of [2, 3, 4])
      for (let n = shares; n <= 10; n++)
        for (const en of [true, false]) {
          const ref = shareId(n, id, shares)
          const b = sampleLesson(ref, en, false)
          assert.equal(matchQuestion(b.title), ref, b.title)
          assert.equal(matchQuestion(sharingPrompt((a, b) => (en ? b : a), n, id, shares)), ref)
          assert(b.lines[1].includes(portion(n, id, en)))
          assert(b.coach.support.task.target <= Math.max(3, n)) // 3 for 2 is the smallest split with leftovers.
          assert.notEqual(matchQuestion(b.coach.next), ref)
          assert.ok(matchQuestion(b.coach.next))
        }
})
test('guidance actually keeps blue and lets a second pigment replace the first', () => {
  const task = sampleLesson('paint', false, false).coach.support.task
  assert.equal(task.lab, 'paint')
  const before = ['blue']
  assert.deepEqual(changePaint(before, 'blue', task), before)
  let trial = changePaint(before, 'red', task)
  assert.equal(blend(trial), 'purple')
  assert.equal(blend(changePaint(trial, 'yellow', task)), 'green')
  for (const pair of [
    ['blue', 'red'],
    ['red', 'blue'],
    ['yellow', 'red'],
    ['red', 'yellow'],
  ]) {
    assert.equal(
      blend(changePaint(pair, pair.includes('blue') ? 'yellow' : 'blue', { target: 'green' }, true)),
      'green',
    )
  }
  assert.deepEqual(before, ['blue'])
})
test('a follow-up question leads to specific material rather than the default tree task', () => {
  for (const en of [true, false]) {
    for (const id of ['moon', 'paint', 'seed', 'share-7-apple-3']) {
      const {
        coach: { next: topic },
      } = sampleLesson(id, en, false)
      const custom = topicGoal(topic, en)
      assert(custom, topic)
      const b = createLesson({ mode: 0, index: 0, en, older: false, topic, custom })
      assert(validLesson(b))
      assert(!b.coach && !b.tasks)
      assert(b.lines[0].includes(topic))
      assert(b.lines.every((line) => line.length > 0))
      for (let step = 0; step < 4; step++) assert(existsSync('public' + discussionArt(b, step)))
      if (id === 'moon') assert.match(b.lines[1], /白天|daylight/)
    }
  }
})
test('the small and large number decks cover every legal pair before repeating', () => {
  for (const older of [false, true]) {
    const max = older ? 10 : 5,
      total = ((max - 1) * max) / 2
    const rounds = new Set(),
      compare = new Set()
    for (let i = 0; i < total * 2; i++) {
      const plus = roundFor('plus', i, older)
      if (i < total) rounds.add([plus.a, plus.b].join('/'))
      const comp = roundFor('compare', i, older)
      compare.add([comp.a, comp.b].join('/'))
      assert(plus.a > 0 && plus.b > 0 && plus.a + plus.b <= max)
    }
    assert.equal(rounds.size, total)
    assert.equal(compare.size, total * 2)
  }
})
test('the Mandarin picture deck has 32 distinct words and 32 spoken examples', () => {
  const clips = new Set()
  for (const w of words)
    for (const line of [w.zh, w.meaning]) {
      const path = clipFor(line, false)
      assert.ok(path?.startsWith('/static/kb-voice/mandarin/'))
      assert.ok(statSync('public' + path).size > 3400)
      clips.add(path)
    }
  assert.equal(clips.size, 64)
  assert.equal(clipFor('自定义私有内容', false), null)
})

test('a corrupt coach or a repeated prediction must not become a playable path', () => {
  const raw = { ...sampleLesson('paint', false, false), mode: 0, index: 0, art: [1, 2, 3, 4] }
  assert(validLesson(raw))
  const tasks = [raw.tasks[0], { ...raw.tasks[1], feedback: '' }]
  assert(!validLesson({ ...raw, tasks }))
  assert(!validLesson({ ...raw, coach: { ...raw.coach, ideas: [raw.coach.ideas[1], raw.coach.ideas[1]] } }))
  assert(validLesson({ ...raw, coach: null, tasks: undefined }))
})

test('the four authored openings and the Moon paths have English voice clips without speaking arbitrary text as a different lesson', () => {
  for (const slug of ['moon', 'paint', 'seed', 'share-5-apple']) {
    for (const older of [false, true]) {
      const b = sampleLesson(slug, true, older)
      const lines = [b.lines[0] + ' ' + b.coach.question]
      if (slug === 'moon')
        lines.push(
          ...b.lines.slice(1),
          ...b.coach.ideas.flatMap((o) => [o.label, o.reply]),
          b.coach.support.line,
        )
      for (const line of lines) {
        const path = clipFor(line, true)
        assert.ok(path?.startsWith('/static/kb-voice/discover/en/'), line)
        assert.ok(statSync('public' + path).size > 8000)
      }
      assert.equal(clipFor(lines[0] + ' any change', true), null)
    }
  }
})
