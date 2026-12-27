import test from 'node:test'
import assert from 'node:assert/strict'
import { profile, planTopic, presetTopics, switchTopic, newBrief, localDraft } from '../src/planning.js'
import { currentLesson, isLocal } from '../src/contentPolicy.js'
import { approvedBook, currentBook, imageSource, mergeImages } from '../src/library.js'
import { validLesson } from '../src/guide.js'
import { edition, validCover } from '../../server/taskBrief.mjs'
import { featured } from '../src/pictureBooks.js'
import { recording } from '../src/narration.js'
import { lessonBlocked } from '../src/quotaText.js'
for (const en of [false, true])
  test('three consecutive topics have independent content and never submit previous material ' + en, () => {
    let form = { index: 0, en, older: true, mode: 1, custom: 'previous goal', topic: 'other' }
    const results = []
    for (const pair of presetTopics) {
      const topic = pair[+en],
        prev = form
      form = switchTopic(form, topic)
      assert.notEqual(prev, form)
      assert.equal(form.older, true)
      assert.equal(form.custom, '')
      assert.equal(form.en, en)
      assert.equal(planTopic(form), topic)
      const brief = newBrief(form, 5)
      for (const field of ['cover', 'lines', 'tasks', 'coach', 'title', 'generationId', 'origin'])
        assert.equal(brief[field], undefined)
      const product = localDraft(brief)
      assert(validLesson(product) && currentLesson(product) && isLocal(product))
      assert(validCover(product.cover))
      assert(product.lines[0].includes(topic))
      assert(!JSON.stringify(product).includes('previous goal'))
      assert(!product.ready)
      results.push(product)
      form = { ...form, custom: brief.custom }
    }
    for (const select of [
      (b) => b.title,
      (b) => b.cover,
      (b) => b.custom,
      (b) => b.id,
      (b) => b.lines[1],
      (b) => b.lines[2],
      (b) => b.tasks[0].options,
      (b) => b.tasks[1].options,
    ])
      assert.equal(new Set(results.map((b) => JSON.stringify(select(b)))).size, 3)
  })
test('unmatched topics have no fabricated activity, cover or default AI goal', () => {
  for (const topic of ['小小邮局是怎么工作的？', '风筝为什么飞起来了？', '红色和黄色混合']) {
    const form = { topic, en: false, older: true, mode: 0, custom: '' }
    assert.deepEqual(profile(topic, false, true), { kind: 'unavailable', goals: [] })
    const brief = newBrief(form, 5)
    assert.equal(brief.custom, '')
    assert.equal(localDraft(brief), null)
    assert.equal(newBrief({ ...form, custom: '家长指定的目标' }, 5).custom, '家长指定的目标')
  }
})
test('template feedback and answers match the three verified topics', () => {
  for (const en of [true, false]) {
    const kits = presetTopics.map((p) => profile(p[+en], en, true))
    const answers = kits.map((k) => k.tasks.map((t) => t.options[t.answer]))
    assert.deepEqual(
      answers,
      en
        ? [
            ['The damp towel', 'Keep the cups together'],
            ['Still a ball', 'The bright part we see'],
            ['Green', 'Yellow and blue'],
          ]
        : [
            ['湿纸巾那杯', '放在同一处'],
            ['仍然是球形', '看到的亮面'],
            ['绿色', '黄和蓝'],
          ],
    )
    const sharing = profile(en ? 'Share 8 bananas among 3 friends' : '8根香蕉分给3位朋友', en, true)
    assert.deepEqual(
      sharing.tasks.map((t) => t.target),
      [8, 9],
    )
    assert.equal(sharing.cover.focus, 'banana')
  }
})
test('legacy works stay intact but cannot become active by setting ready', () => {
  const old = { title: 'old', topic: 'old', ready: true, lines: ['a', 'b', 'c', 'd'] }
  const snapshot = JSON.stringify(old)
  assert.equal(currentLesson(old), false)
  assert.equal(JSON.stringify(old), snapshot)
  assert(!currentLesson({ ...old, edition, origin: 'model' }))
  assert(lessonBlocked({ planRemaining: 8, textRemaining: 0 }))
})
test('private books require the current edition and confirmation of every current illustration', () => {
  const book = {
    id: '10000000-0000-4000-8000-000000000001',
    generationId: 'job',
    pages: [0, 1].map((i) => ({
      zh: '示意页',
      imageUrl: '/storybook-images/10000000-0000-4000-8000-000000000001/' + i + '.png',
      version: 1,
    })),
  }
  assert(!currentBook(book) && !approvedBook(book))
  book.edition = edition
  assert(!approvedBook(book))
  for (const p of book.pages) p.checkedVersion = imageSource(p)
  assert(approvedBook(book))
  const changed = mergeImages(book, { urls: book.pages.map((p) => p.imageUrl), versions: [1, 2] })
  assert(!approvedBook(changed))
  assert(approvedBook(book))
})
test('published corrected pages never select the old recording', () => {
  for (const id of ['moon', 'mix']) {
    const p = featured.find((book) => book.id === id).pages[6]
    assert.doesNotMatch(p.zh, /碰了碰鼻尖|一朵小红花/)
    for (const en of [false, true]) assert.match(recording(id, 6, en), /-7-reviewed\.mp3$/)
  }
})
test('additional topics have valid, independently playable content in both languages', () => {
  for (const en of [false, true]) {
    const pairs = [
      ['小恐龙找朋友', 'A dinosaur makes a friend'],
      ['海底的小鱼', 'A fish underwater'],
      ['行星', 'Planets'],
      ['火车怎样转弯', 'How do trains turn?'],
      ['下雨天', 'A rainy day'],
      ['红绿灯', 'Traffic lights'],
      ['树叶和影子', 'A shadow'],
      ['小兔子种树', 'Bunny plants a tree'],
      ['秋天的落叶', 'Autumn leaves'],
      ['团团的围巾', 'A yellow scarf'],
    ]
    for (const pair of pairs) {
      const draft = localDraft(newBrief({ en, topic: pair[+en], custom: '', mode: 0, older: true }, 5))
      assert(validLesson(draft) && currentLesson(draft), draft.topic)
      assert.equal(draft.tasks?.length, 2, draft.topic)
      for (const task of draft.tasks) assert.notEqual(task.options[0], task.options[1])
    }
  }
})
