import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { countFor, countLesson, countSchema } from '../../server/countLesson.mjs'
import { validateTeaching } from '../../server/activity.mjs'
import { currentLesson, verifiedFamily } from '../src/contentPolicy.js'
import { courseKey, validLesson } from '../src/guide.js'
import { consolidation, distinctSupport } from '../src/consolidation.js'
import { solution } from '../src/gameRules.js'
import { personalGoal, personalRequest } from '../src/learning.js'
import { recordAction } from '../src/answerStats.js'
import { correctConclusions } from '../src/coachSteps.js'
import { progressKey } from '../src/courseProgress.js'
import { snapshot } from '../src/syncStorage.js'

const question = '孩子3岁喜欢积木，3块红色圆形积木和2块黄色方形积木哪个多？数的时候总是漏掉一块怎么办？'
const openQuestion = '孩子3岁喜欢积木，红色圆形积木和黄色方形积木各有几个，哪个多？数到5总是漏数怎么办？'
const story = {
  opening: '小兔带着积木来玩啦！',
  cover: { focus: 'block', accent: 'rabbit', palette: 'meadow', layout: 'hills' },
}
function lesson(topic = question, en = false, goal = personalGoal(topic, en, 0), data = story, ageYears = 3) {
  const b = countLesson(personalRequest(topic, en, ageYears, goal), data)
  assert.ok(b)
  validateTeaching(b.lines, b.tasks, b.coach, en)
  const item = {
    ...b,
    ageYears,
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
    topic:
      'My three-year-old loves blocks. More red circles or yellow squares? Counting to five, she skips one.',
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
  assert.equal(solution(test), '5')
  assert.match(b.lines[2], /3 块红色圆形积木和 5 块黄色方形积木/)
  assert.match(test.feedback, /黄色方形积木更多/)
  assert.doesNotMatch(JSON.stringify(b), /恐龙|火车|星星|鸡蛋/)
  assert(distinctSupport(b))
  for (const trial of [true, false]) {
    assert.equal(consolidation(b, false, trial), null)
    assert.equal(consolidation(b, true, trial).task, test)
  }
})

test('natural family questions get verifiable groups even after sync removes the private question', () => {
  for (const [topic, en] of [
    ['孩子数数时总是跳着数，比较哪一组多也靠猜…', false],
    ['孩子数到5时总会漏数，比较哪一组多也说不清，怎么办？', false],
    ['My child skips numbers when counting to five and guesses which group has more.', true],
  ]) {
    const goal = personalGoal(topic, en, 0)
    assert.match(goal, en ? /Pair blocks/ : /积木一一配对/)
    const request = personalRequest(topic, en, 7, goal)
    const board = countFor(request)
    assert.equal(board.kind, 'compare')
    const course = {
      ...lesson(topic, en, goal, en ? { ...story, opening: 'Bunny brings the blocks.' } : story, 7),
      ready: true,
      id: crypto.randomUUID(),
      generationId: crypto.randomUUID(),
    }
    const [first, test] = course.tasks
    assert.deepEqual([first.a, first.b], [board.a, board.b])
    assert.deepEqual([first.a, first.b].sort(), [4, 5])
    assert.deepEqual([test.a, test.b].sort(), [5, 6])
    assert.notEqual(first.a, first.b)
    assert([first.a, first.b].every((n) => Number.isInteger(n) && n > 0 && n <= 5))
    assert.equal(solution(first), String(Math.max(first.a, first.b)))
    assert.notEqual(first.a > first.b, test.a > test.b)
    const data = new Map([
      [courseKey, JSON.stringify([course])],
      [progressKey(course, 0), JSON.stringify({ kind: 'coach', page: 1 })],
    ])
    const synced = snapshot({ getItem: (key) => data.get(key) ?? null }, 0).lesson
    assert.equal(synced.topic, course.title)
    assert.equal(synced.custom, '')
    assert.deepEqual(synced.tasks, course.tasks)
    assert(currentLesson(synced))
    for (const source of [course, synced]) {
      for (const change of [
        (b) => (b.tasks[0].a = b.tasks[0].b),
        (b) => (b.coach.support.task.direction = 'fewer'),
        (b) => (b.tasks[1].feedback = b.tasks[0].feedback),
        (b) => (b.coach.question = b.lines[2]),
      ]) {
        const changed = structuredClone(source)
        change(changed)
        assert.equal(currentLesson(changed), false)
      }
    }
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

async function lessonRenderer(t) {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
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
  return vite
}

test('a correction is acknowledged on that block task only, and the recap keeps its checked conclusion', async (t) => {
  const vite = await lessonRenderer(t)
  const { blockFeedback } = await vite.ssrLoadModule('/src/Play.jsx')
  const { AttemptSummary } = await vite.ssrLoadModule('/src/AttemptSummary.jsx')
  const zh = (text) => text
  const en = (_, text) => text
  const compare = lesson(openQuestion)
  const count = lesson('一起数积木。')
  for (const b of [compare, count]) {
    for (const task of [...b.tasks, b.coach.support.task]) {
      assert.equal(blockFeedback(task, false, zh), task.feedback)
      assert.equal(blockFeedback(task, true, zh), '改对了！' + task.feedback)
      assert.deepEqual(correctConclusions({ task }, zh), [task.feedback])
    }
  }
  const english = lesson('Which group of blocks has more?', true, undefined, {
    ...story,
    opening: 'Bunny brings the blocks.',
  })
  const task = english.tasks[0]
  assert.equal(blockFeedback(task, true, en), 'You fixed it! ' + task.feedback)
  let stats = recordAction(undefined, 'first', 'retry')
  stats = recordAction(stats, 'first', 'pass')
  stats = recordAction(stats, 'test', 'hint')
  stats = recordAction(stats, 'test', 'pass')
  const report = renderToStaticMarkup(createElement(AttemptSummary, { report: { stats }, t: zh }))
  assert.match(report, /起始题.*已改对.*尝试 2 次 · 提示 0 次/)
  assert.match(report, /独立验证.*首答正确.*尝试 1 次 · 提示 1 次/)
})

test('cover, shuffled trays and corrective matching rows keep each color paired to its own quantity', async (t) => {
  const vite = await lessonRenderer(t)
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

test('comparison size grows with age and both suggested briefs are ready for the next lesson', () => {
  for (const en of [false, true]) {
    const topic = en ? 'My child guesses which group has fewer.' : '孩子数到5总漏数，哪一组少也靠猜。'
    const data = en ? { ...story, opening: 'Bunny brings the blocks.' } : story
    for (const age of [3, 4, 5, 6, 7]) {
      const b = lesson(topic, en, undefined, data, age)
      const [first, last] = b.tasks
      const ordered = [first, b.coach.support.task, last]
      const start = age < 5 ? 3 : age < 7 ? 4 : 5
      assert.deepEqual(
        ordered.map(({ a, b }) => Math.max(a, b)),
        [start, start - 1, age < 7 ? 5 : 6],
      )
      assert([last.a, last.b].includes(5))
      assert.notEqual(first.a > first.b, last.a > last.b)
      assert(distinctSupport(b))
      const lines = [b.lines[1], b.coach.support.line, b.lines[2]]
      for (const [i, task] of ordered.entries()) {
        assert.deepEqual(lines[i].match(/\d+/g).map(Number), [task.a, task.b])
        assert.equal(task.direction, 'fewer')
        assert.equal(solution(task), String(Math.min(task.a, task.b)))
      }
      for (const { question, goal } of Object.values(b.coach.paths)) {
        const spec = countFor(personalRequest(question, en, age, goal))
        assert.equal(spec?.direction, 'fewer')
        assert.deepEqual(question.match(/\d+/g).map(Number), [spec.a, spec.b])
        assert(!ordered.some(({ a, b }) => a === spec.a && b === spec.b))
        lesson(question, en, goal, data, age)
      }
    }
  }
})

test('an old verified comparison is playable but cannot donate a different result to a new lesson', () => {
  const b = lesson('哪组积木多？', false, undefined, story, 7)
  const old = lesson('哪组积木多？')
  old.ageYears = 7
  const check = old.tasks[1]
  check.a = 4
  check.b = 2
  check.feedback = '4 块红色积木和 2 块蓝色积木，配成 2 对。红色积木更多。'
  old.lines[2] = '4 块红色积木和 2 块蓝色积木。比一比，哪种积木更多？'
  old.coach.next = old.coach.paths.challenge.question = '把两排积木拉开些，数量会变吗？'
  old.coach.paths.challenge.goal = '说明改变排列后数量是否变化。'
  old.coach.paths.practice.question = '两排积木怎么一一配对？'
  assert(currentLesson(old))
  assert(currentLesson({ ...old, ready: true, topic: old.title, custom: '' }))
  assert(!currentLesson({ ...b, ageYears: 5 }))
  assert(!currentLesson({ ...b, tasks: [b.tasks[0], check] }))
  check.b = 3
  assert(!currentLesson(old))
})
