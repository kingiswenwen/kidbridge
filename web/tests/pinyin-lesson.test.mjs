import test from 'node:test'
import assert from 'node:assert/strict'
import { pinyinFor, pinyinLesson, pinyinReading, unsupportedPinyin } from '../../server/pinyinLesson.mjs'
import { validLesson } from '../src/guide.js'
import { verifiedFamily, currentLesson } from '../src/contentPolicy.js'
import { consolidation, distinctSupport } from '../src/consolidation.js'
import { solution } from '../src/gameRules.js'
import { nextScene } from '../src/experimentRules.js'

const topic = '孩子4岁喜欢小猫，拼音b和p总是分不清，ba和pa读起来也混怎么办？'
const input = { en: false, topic, ageGroup: '3-4', goal: '用手感受两个声母的区别。' }
const story = {
  opening: '小猫在窗边发现了神秘的卡片。',
  cover: { focus: 'cat', accent: 'book', palette: 'meadow', layout: 'hills' },
}
function draft(q = input, data = story) {
  const b = pinyinLesson(q, data)
  assert.ok(b)
  return {
    ...b,
    id: 'test',
    familyTrial: true,
    generationId: 'job',
    topic: q.topic,
    custom: q.goal,
    en: q.en,
    index: 0,
    mode: 0,
    art: [1, 2, 3, 4],
  }
}

test('Mandarin b/p questions use the same closed contrast across scripts and letter case', () => {
  for (const q of [topic, '分清ｂ、ｐ', '拼音 B P', '教我区分 bā 和 pā', 'Pinyin b vs. p', '声母bp怎么认？'])
    assert(pinyinFor({ topic: q }), q)
  for (const q of ['拼音四声', '英语 b 和 p', '拼音 d / t', 'English phonics b and p', 'a pie for Papa'])
    assert(!pinyinFor({ topic: q }), q)
  const task = { kind: 'choice', options: ['b', 'p'] }
  const coach = { question: 'Which letter starts panda?', support: { task, line: 'Find the letter.' } }
  assert(!unsupportedPinyin(['Which letter starts bear?'], [task], coach))
  assert(
    unsupportedPinyin(['听一听。'], [{ kind: 'order', options: ['ba-小鸟', 'Pa-蛋糕', 'pa-恐龙蛋'] }], coach),
  )
})

test('the cat introduces aspiration, a visual scaffold and a new independent sound pair', () => {
  const b = draft()
  assert(validLesson(b) && currentLesson(b) && verifiedFamily(b))
  for (const text of [
    b.title,
    ...b.lines,
    b.coach.support.line,
    b.coach.next,
    b.coach.paths.practice.question,
  ])
    assert.match(text, /小猫/)
  assert.doesNotMatch(JSON.stringify(b), /恐龙|蛋糕|小鸟|火车|排序/)
  assert.match(b.coach.question, /“八”和“趴”.*气更强/)
  assert.deepEqual(
    b.coach.ideas.map((i) => i.label),
    ['八', '趴'],
  )
  const [first, independent] = b.tasks
  assert.deepEqual(first.options.map(pinyinReading), ['八', '趴'])
  assert.deepEqual(independent.options.map(pinyinReading), ['波', '坡'])
  assert.equal(solution(first), '趴 pā')
  assert.match(first.clues[0], /手背/)
  assert.equal(first.clues[1], '')
  assert.equal(solution(b.coach.support.task), 'b')
  assert.match(b.coach.support.line, /bā/)
  assert.match(b.lines[2], /气流轻/)
  assert.equal(solution(independent), '波 bō')
  assert(distinctSupport(b))
  for (const parent of [true, false]) {
    const extra = consolidation(b, true, parent)
    const direct = nextScene(b, 1, false, false)
    assert(extra.transfer)
    assert.equal(extra.line, direct.line)
    assert.equal(extra.task, independent)
    assert.equal(consolidation(b, false, parent), null)
  }
  // A synchronized copy intentionally omits the original question and notes.
  assert(currentLesson({ ...b, topic: b.title, custom: '' }))
})

test('a model response or saved lesson cannot insert a spelling error, bogus word or answer', () => {
  for (const data of [
    null,
    {},
    { ...story, tasks: [] },
    { ...story, opening: '小猫拿着火车卡片。' },
    { ...story, opening: '小猫拿出 Pa 卡片。' },
    { ...story, opening: '小兔有恐龙蛋卡片。' },
    { ...story, opening: '小猫说两张卡片的气流都很轻。' },
  ])
    assert.equal(pinyinLesson(input, data), null)
  for (const mutate of [
    (b) => (b.tasks[0].options[1] = '趴 Pā'),
    (b) => (b.tasks[0].options[0] = '小鸟 bā'),
    (b) => (b.tasks[1].answer = 1),
    (b) => (b.coach.support.task.answer = 1),
    (b) => (b.coach.ideas[0].label = '两个都轻'),
    (b) => (b.tasks[0] = { kind: 'order', options: ['ba-小鸟', 'Pa-蛋糕', 'pa-恐龙蛋'] }),
  ]) {
    const b = draft()
    mutate(b)
    assert(!verifiedFamily(b) && !currentLesson(b))
  }
})

test('English instructions keep Mandarin audio, with the requested setting in every phase', () => {
  const q = { en: true, topic: 'Learning Mandarin Pinyin b and p', goal: 'Practice in the forest.' }
  const b = draft(q, {
    opening: 'Bunny finds glowing cards in the forest.',
    cover: { ...story.cover, focus: 'tree' },
  })
  assert(validLesson(b) && currentLesson(b))
  assert(currentLesson({ ...b, topic: b.title, custom: '' }))
  for (const text of [...b.lines, b.coach.support.line]) assert.match(text, /forest/)
  assert.equal(pinyinReading(solution(b.tasks[1])), '波')
  assert.equal(pinyinReading('Pa'), null)
})
