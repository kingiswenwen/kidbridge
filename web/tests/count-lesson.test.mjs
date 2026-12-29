import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { countFor, countLesson, countSchema } from '../../server/countLesson.mjs'
import { validateTeaching } from '../../server/activity.mjs'
import { currentLesson, verifiedFamily } from '../src/contentPolicy.js'
import { validLesson } from '../src/guide.js'
import { consolidation, distinctSupport } from '../src/consolidation.js'
import { solution } from '../src/gameRules.js'
import { personalGoal } from '../src/learning.js'

const question = '孩子3岁喜欢积木，3块红色圆形积木和2块黄色方形积木哪个多？数的时候总是漏掉一块怎么办？'
const openQuestion = '孩子3岁喜欢积木，红色圆形积木和黄色方形积木各有几个，哪个多？数到5总是漏数怎么办？'
const story = {
  opening: '小兔带着积木来玩啦！',
  cover: { focus: 'block', accent: 'rabbit', palette: 'meadow', layout: 'hills' },
}
function lesson(topic = question, en = false, goal = personalGoal(topic, en, 0), data = story) {
  const b = countLesson({ topic, en, goal }, data)
  assert.ok(b)
  validateTeaching(b.lines, b.tasks, b.coach, en)
  const item = {
    ...b,
    topic,
    en,
    custom: goal,
    id: 'blocks',
    familyTrial: true,
    generationId: 'job',
    mode: 0,
    index: 0,
    art: [1, 2, 3, 4],
  }
  assert(validLesson(item) && verifiedFamily(item) && currentLesson(item))
  assert(currentLesson({ ...item, ready: true, topic: item.title, custom: '' }))
  return item
}

test('a counting target is not a group size, even with one or both quantities supplied', () => {
  for (const topic of [
    '3块红色积木和黄色积木哪个多？数到5总是漏数。',
    '数到5块红色积木，和黄色积木比哪个多？',
    'Which has more, 3 red blocks or yellow blocks? We skip when counting to five.',
    'Which has more, red or yellow blocks? We counted to 5 blocks in the red group.',
  ])
    assert.equal(countFor({ topic }), null, topic)
  for (const topic of [
    '数到 5 总是漏数。2块红色积木和4块黄色积木哪个多？',
    'Compare 2 red blocks with 4 yellow blocks. She skips one when counting up to five.',
  ]) {
    const { a, b } = countFor({ topic })
    assert.deepEqual([a, b], [2, 4])
  }
  const old = lesson('红色圆形积木和黄色方形积木哪个多？')
  assert.deepEqual([old.tasks[0].a, old.tasks[0].b], [2, 3])
  const named = countFor({
    topic: 'My three-year-old loves blocks. More red circles or yellow squares? Counting to five, she skips one.',
  })
  assert.deepEqual(named, countFor({ topic: openQuestion }))
})

test('an open comparison uses the same checked boards as a fully specified example', () => {
  const b = lesson(openQuestion)
  assert.deepEqual(b.tasks, lesson(question).tasks)
  assert.match(b.custom, /一一配对/)
  const [first, test] = b.tasks
  assert.deepEqual([first.a, first.b], [3, 2])
  assert.deepEqual(first.tones, ['red', 'yellow'])
  assert.deepEqual(first.shapes, ['round', 'square'])
  assert.equal(solution(first), '3')
  assert.match(b.coach.question, /3 块红色圆形积木和 2 块黄色方形积木，哪种积木更多/)
  assert.deepEqual(
    b.coach.ideas.map((i) => i.label),
    ['红色圆形积木', '黄色方形积木'],
  )
  assert.match(first.feedback, /红色圆形积木更多/)
  assert.match(b.coach.support.line, /2 块红色圆形积木和 1 块黄色方形积木/)
  assert.equal(solution(test), '4')
  assert.match(b.lines[2], /2 块红色圆形积木和 4 块黄色方形积木/)
  assert.match(test.feedback, /黄色方形积木更多/)
  assert.doesNotMatch(JSON.stringify(b), /恐龙|火车|星星|鸡蛋/)
  assert(distinctSupport(b))
  for (const trial of [true, false]) {
    assert.equal(consolidation(b, false, trial), null)
    assert.equal(consolidation(b, true, trial).task, test)
  }
})

test('a prediction about the total offers two distinct totals, followed by counting and building', () => {
  const b = lesson('3岁，数一数两块蓝色积木和三块黄色积木一共有多少块？')
  assert.match(b.coach.question, /一共有几块积木/)
  assert.deepEqual(
    b.coach.ideas.map((i) => i.label),
    ['4 块', '5 块'],
  )
  assert.deepEqual(
    b.tasks.map((t) => t.amount),
    [5, 4],
  )
  assert.equal(b.coach.support.task.kind, 'build')
  assert.deepEqual(b.tasks[0].tones, ['blue', 'yellow'])
  assert.equal(b.tasks[0].split, 2)
  assert.equal(countFor({ topic: '孩子3岁想数一数积木。' }).kind, 'count')
  for (const topic of [
    '3块积木拿走2块',
    '积木的形状',
    '3块红色积木和黄色积木哪个多？',
    '3块积木平均分给3个人',
    '3 red blocks and 3 blue blocks. Which group has more?',
  ])
    assert.equal(countFor({ topic }), null, topic)
})

test('fewer uses the smaller basket, keeps the current setting, and no generated text owns the answer', () => {
  const topic = 'My 3-year-old compares 3 red round blocks and 2 yellow square blocks. Which group has fewer?'
  const b = lesson(topic, true, 'Use a forest story.', {
    opening: 'Bunny brings blocks to the forest.',
    cover: { ...story.cover, accent: 'tree' },
  })
  assert.equal(solution(b.tasks[0]), '2')
  assert.match(b.tasks[0].feedback, /fewer yellow square blocks/)
  assert.match(b.tasks[1].feedback, /fewer red round blocks/)
  for (const line of [...b.lines, b.coach.support.line]) assert.match(line, /forest/i)
  assert.deepEqual(countSchema({ topic, en: true }).required, ['opening', 'cover'])
  for (const data of [
    null,
    {},
    { ...story, opening: '小兔带着恐龙蛋和积木。' },
    { ...story, opening: '小兔有两块积木。' },
    { ...story, tasks: [] },
  ])
    assert.equal(countLesson({ topic: question, en: false }, data), null)
  for (const change of [
    (x) => (x.tasks[0].a = 5),
    (x) => (x.tasks[1].direction = 'more'),
    (x) => (x.coach.support.task.tones = ['blue', 'green']),
    (x) => (x.coach.ideas[0].label = 'Three'),
    (x) => (x.lines[2] = 'Which has more, dinosaurs or eggs?'),
  ]) {
    const changed = structuredClone(b)
    change(changed)
    assert.equal(currentLesson(changed), false)
  }
})

test('cover, shuffled trays and corrective matching rows keep each color paired to its own quantity', async (t) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [
      {
        name: 'omit-browser-narration',
        load(id) {
          if (id.endsWith('/Voice.jsx'))
            return 'export const Voice = () => null, useLessonFeedback = () => () => {}'
        },
      },
    ],
  })
  t.after(() => vite.close())
  const { BlockSpread, BlockBaskets } = await vite.ssrLoadModule('/src/BlockBoard.jsx')
  const { Play, TaskSummary } = await vite.ssrLoadModule('/src/Play.jsx')
  const { LessonCover } = await vite.ssrLoadModule('/src/LessonCover.jsx')
  const book = lesson(openQuestion)
  const task = book.tasks[0]
  const render = (component, props) => renderToStaticMarkup(createElement(component, { task, ...props }))
  const line = book.lines[1]
  assert.match(render(TaskSummary, { t: (zh) => zh }), /答案.*红色圆形积木 · 3/)
  assert.doesNotMatch(render(Play, { line }), /blockPairs/)
  assert.match(render(Play, { line, previouslyMissed: true }), /blockPairs/)
  for (const html of [
    render(LessonCover, { book }),
    render(BlockSpread),
    ...[true, false].flatMap((paired) =>
      [
        [3, 2],
        [2, 3],
      ].map((values) => render(BlockBaskets, { values, paired })),
    ),
  ]) {
    assert.equal(html.match(/class="lessonSymbol toyBlock"/g).length, 5)
    assert.equal(html.match(/fill="#ed5952"><circle/g).length, 3)
    assert.equal(html.match(/fill="#ffd342"><rect/g).length, 2)
    if (html.includes('blockPairs')) assert.equal(html.match(/<button/g).length, 7)
  }
})
