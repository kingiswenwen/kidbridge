import test from 'node:test'
import assert from 'node:assert/strict'
import { draftInventory } from '../src/draftInventory.js'
import { switchTopic, profile, newBrief, localDraft, translatePlan, planTopic } from '../src/planning.js'
import { lessonAgeLabel } from '../src/lessonAge.js'
import { edition } from '../../server/taskBrief.mjs'
const records = [6, 2, 0, 6, 6].map((images, i) => ({
  id: '0000000' + i + '-0000-4000-8000-000000000000',
  images,
  pages: 6,
  running: i === 2,
  day: '2026-12-27',
  title: 'private title',
}))
test('server inventory never assumes orphan status and keeps old or active records distinct', () => {
  const local = [
    { id: records[0].id },
    { id: records[1].id, edition, generationId: 'job' },
    { id: records[3].id, edition, generationId: 'other' },
  ]
  const raw = JSON.stringify({ records, local })
  const result = draftInventory(records, local)
  assert.deepEqual(
    result.map((r) => r.state),
    ['archived', 'matched', 'busy', 'matched', 'unmatched'],
  )
  assert.deepEqual(
    result.map((r) => r.review),
    [false, true, false, false, true],
  )
  assert.doesNotMatch(JSON.stringify(result), /private title|-4000-|job/)
  assert.equal(JSON.stringify({ records, local }), raw)
  assert.equal(draftInventory(records, null)[0].state, 'unknown')
  assert.equal(draftInventory(records, null)[0].review, false)
})
test('custom and missing themes keep exact ages, including all ages, despite an old age band', () => {
  for (const age of [0, 3, 4, 5, 6]) {
    let form = { topic: 'A rocket to the Moon', en: true, mode: 1, older: age < 5, custom: 'From English' }
    for (const topic of ['海底鲸鱼', '深海章鱼', '火箭月球', '海洋海龟']) {
      form = switchTopic(form, topic, true)
      assert.equal(form.en, false)
      const b = newBrief(form, age)
      assert.equal(b.ageYears, age)
      if (age) assert.equal(b.older, age >= 5)
      assert.equal(lessonAgeLabel(b, false), age ? age + ' 岁' : '全部年龄')
      const book = localDraft(b)
      if (topic === '深海章鱼') assert.equal(book, null)
      else
        assert.doesNotMatch(
          JSON.stringify([
            book.lines,
            book.title,
            book.custom,
            book.tasks.map((t) => [t.options, t.hint, t.feedback]),
          ]),
          /[A-Za-z]/,
        )
    }
  }
})
test('preset titles and goals follow the classroom language, without leaking parent notes', () => {
  const en = { topic: 'Autumn leaves', mode: 1, en: true, older: true, custom: 'Only for this lesson' }
  const zh = translatePlan(en, false)
  assert.equal(planTopic(zh), '秋天的落叶')
  assert.equal(zh.custom, '')
  assert.doesNotMatch(JSON.stringify(newBrief(zh, 5)), /Only for this lesson/)
  assert.equal(translatePlan(zh, true).custom, en.custom)
  const goals = profile(en.topic, true, true).goals
  const localised = translatePlan({ ...en, custom: goals[2] }, false, goals)
  assert.equal(newBrief(localised, 5).custom, '描述秋风里的变化')
  assert.equal(translatePlan(switchTopic(zh, '海底鲸鱼'), true).custom, '')
})
