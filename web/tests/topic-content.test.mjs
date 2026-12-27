import test from 'node:test'
import assert from 'node:assert/strict'
import { profile, planTopic, localDraft, newBrief, switchTopic, pickerTopics } from '../src/planning.js'
import { validLesson } from '../src/guide.js'
import { lessonCard } from '../src/lessons.js'
import { currentBook } from '../src/library.js'
import { archiveGroups, currentLesson } from '../src/contentPolicy.js'
import { teachingLanguage } from '../src/topicSubjects.js'
const make = (topic, en = false) => localDraft(newBrief({ topic, en, mode: 2, older: true, custom: '' }, 5))
for (const en of [false, true])
  test('independent topic, goals, two questions and answer sets at zero quota ' + en, () => {
    let form = { en, mode: 2, index: 0, custom: 'please generate' }
    const cases = [
      ['秋叶', 'Autumn leaves', 'autumn', /叶|lea(?:f|ves)/i],
      ['海底鲸鱼', 'Whales under the sea', 'whale', /鲸|whale/i],
      ['火箭月球', 'A rocket to the Moon', 'rocket', /火箭|rocket/i],
      ['海洋海龟', 'Sea turtles in the ocean', 'turtle', /海龟|turtle/i],
      ['香蕉皮滑倒', 'Slipping on a banana peel', 'peel', /香蕉皮|banana peel/i],
    ]
    const drafts = []
    for (const item of cases) {
      form = switchTopic(form, item[+en])
      const kit = profile(form.topic, en, true)
      assert.equal(form.custom, '')
      assert.equal(kit.subject, item[2])
      assert.equal(new Set(kit.goals).size, 3)
      const b = make(form.topic, en)
      assert.equal(b.custom, kit.goals[2])
      assert.match(b.lines.join(' '), item[3])
      assert.doesNotMatch(
        JSON.stringify(b),
        /种树|plant a tree|please generate|月相|moon phase|鱼鳍|fish fin/i,
      )
      assert.ok(validLesson(b) && currentLesson(b))
      assert.equal(b.tasks.length, 2)
      for (const task of b.tasks) assert.ok(task.hint && task.feedback && task.options[task.answer])
      assert.equal(teachingLanguage(b), en)
      assert.equal(currentLesson({ ...b, en: !en }), false)
      assert.equal(currentLesson({ ...b, subject: undefined }), false)
      drafts.push(b)
      form.custom = b.custom
    }
    for (const pick of [
      (b) => b.cover,
      (b) => b.title,
      (b) => b.custom,
      (b) => b.lines[1],
      (b) => b.lines[2],
      (b) => b.tasks[0].options,
      (b) => b.tasks[1].options,
    ])
      assert.equal(new Set(drafts.map((b) => JSON.stringify(pick(b)))).size, 5)
    for (const pair of pickerTopics) assert.ok(currentLesson(make(pair[+en], en)))
  })
test('unknown subjects cannot become playable templates, including unmatched ocean animals', () => {
  for (const s of ['海底章鱼', 'Ocean octopus', '班级邮局', 'A trip to a post office'])
    assert.equal(make(s), null)
  assert.equal(planTopic({ topic: '', index: 1, en: false }), '秋天的落叶')
  assert.match(make('秋天的落叶').custom, /秋风/)
})
test('old prompts, repeated copies and wrong language are isolated without modifying storage', () => {
  const prompt = '请生成一节香蕉皮滑倒的课程，输出 JSON'
  const b = make('香蕉皮滑倒')
  const old = Array.from({ length: 7 }, (_, i) => ({
    ...b,
    id: String(i),
    title: prompt,
    custom: prompt,
    en: true,
    ready: true,
    edition: undefined,
  }))
  const books = Array.from({ length: 3 }, (_, i) => ({ name: 'Duo Duo', title: 'Duoduo ' + i, pages: [] }))
  const snapshot = JSON.stringify([old, books])
  const extra = { ...old[0], topic: '月亮', title: '月亮', custom: '', lines: [] }
  const counts = (a, en) => archiveGroups(a, en ? books : [], en).map((g) => g.count)
  assert.deepEqual(counts(old, false), [7])
  assert.deepEqual(counts([...old, extra], true), [7, 1, 3])
  assert.ok(!old.some(currentLesson) && !books.some(currentBook))
  assert.equal(JSON.stringify([old, books]), snapshot)
  for (const en of [true, false]) {
    const card = lessonCard({ ...b, custom: prompt }, en)
    assert.doesNotMatch(JSON.stringify([card, archiveGroups(old, books, en)]), /请生成|JSON|Duoduo/i)
    assert.doesNotMatch(JSON.stringify(lessonCard(old[0], en)), /请生成|JSON/)
  }
  const draft = localDraft(newBrief({ topic: prompt, custom: prompt, en: false, mode: 0, older: true }, 4))
  assert.doesNotMatch(JSON.stringify([draft.title, draft.lines, draft.learningGoal]), /请生成|JSON/)
})
