import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { countFor, countIssue, countLesson, countSchema } from '../../server/countLesson.mjs'
import { validateTeaching } from '../../server/activity.mjs'
import { currentLesson, verifiedFamily } from '../src/contentPolicy.js'
import { courseKey, validLesson } from '../src/guide.js'
import { consolidation, distinctSupport } from '../src/consolidation.js'
import { solution } from '../src/gameRules.js'
import { lessonGoal, personalGoal, personalRequest } from '../src/learning.js'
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

test('generic objects between count and a range do not hide the counting goal', () => {
  for (const [topic, limit] of [
    ['My child skips one when counting objects up to 5. How can we practice?', 5],
    ['She misses one when counting items to four.', 4],
    ['He leaves one out when he counts the objects from one to five.', 5],
    ['We counted things, up to 3.', 3],
    ['My child skips a number when counting objects within five.', 5],
    ['My child skips one when counting objects (up to five).', 5],
  ]) {
    const goal = personalGoal(topic, true, 0)
    assert.ok(goal.includes('Count up to ' + limit + ' one at a time. Match one-to-one.'), topic)
    const input = personalRequest(topic, true, 7, goal)
    const board = countFor(input)
    assert.deepEqual([board.a, board.b, board.limit], [limit, limit - 1, limit])
    assert.deepEqual(countSchema(input).required, ['stories', 'cover'])
  }
  for (const topic of [
    'My child skips one when counting apples up to 5.',
    'How do we share objects up to 5 equally?',
    'How many objects are there in all when counting objects up to 5?',
  ])
    assert.equal(countFor({ topic }), null)
  assert.equal(
    countIssue({ topic: 'Count objects up to 4. Compare 3 red blocks and 5 blue blocks.' }),
    'groups',
  )
})

test('skip counting sets a practice limit while counting each one describes the method', () => {
  for (const phrase of ['skip-counts', 'skip counts', 'skip-counting', 'skip counting']) {
    for (const [suffix, limit] of [
      ['', 5],
      [' to five', 5],
      [' up to 4', 4],
      [' 3', 3],
      [' to ten', 10],
    ]) {
      const topic = 'My child ' + phrase + suffix + '.'
      const goal = personalGoal(topic, true, 0)
      assert.ok(goal.includes('Count up to ' + limit + ' one at a time.'), topic)
      const spec = countFor(personalRequest(topic, true, 7, goal))
      assert.equal(spec?.kind, 'compare', topic)
      assert.equal(spec.limit, limit, topic)
      assert.equal(Math.max(spec.a, spec.b), Math.min(5, limit), topic)
    }
  }
  for (const amounts of [
    '3 red blocks',
    '2 red blocks and 2 blue blocks',
    '2 red blocks and 5 blue blocks',
  ]) {
    const topic = 'Skip-counting to 4. Which group has more? Try counting each one. ' + amounts
    assert.equal(countIssue({ topic }), 'groups', topic)
  }
  for (const topic of [
    'Skip-counting to 4. Compare one red block and 3 blue blocks by counting each one.',
    'Skip-counting 1 rocket and 3 stars. Which group has more?',
  ]) {
    const { a, b } = countFor({ topic })
    assert.deepEqual([a, b], [1, 3])
  }
  const topic = 'My child skip-counts to ten.'
  const b = lesson(
    topic,
    true,
    personalGoal(topic, true, 0) + ' Loves space rockets.',
    {
      opening: 'Rockets fly towards the stars.',
      transfer: 'Rockets reach a distant planet.',
      cover: { ...story.cover, focus: 'rocket', accent: 'star' },
    },
    7,
  )
  assert.match(b.coach.paths.practice.goal, /Count up to 10 one at a time/)
  for (const { question, goal } of Object.values(b.coach.paths))
    assert.equal(countFor(personalRequest(question, true, 7, goal)).limit, 10)
})

test('an open comparison uses the same checked boards as a fully specified example', () => {
  const b = lesson(openQuestion)
  assert.deepEqual(b.tasks, lesson(question).tasks)
  assert.match(b.custom, /逐一点数 5 以内.*一一对应/)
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
  const garden = {
    opening: '小兔蹦蹦跳跳地来找胡萝卜。',
    transfer: '小兔来到了下一片菜地。',
    cover: { ...story.cover, focus: 'rabbit', accent: 'leaf' },
  }
  const orchard = {
    opening: '苹果滚到了篮子旁。',
    transfer: '新摘的苹果送到了。',
    cover: { ...story.cover, focus: 'apple', accent: 'tree' },
  }
  for (const [topic, en, check, scene] of [
    ['孩子数数时总是跳着数，比较哪一组多也靠猜…', false, [6, 5], garden],
    ['孩子数到5时总会漏数，比较哪一组多也说不清，怎么办？', false, [4, 5], orchard],
    [
      'My child skips numbers when counting to five and guesses which group has more.',
      true,
      [4, 5],
      {
        ...garden,
        opening: 'Rabbits hop over to the carrots.',
        transfer: 'The rabbits reach a new garden.',
      },
    ],
  ]) {
    const goal = personalGoal(topic, en, 0)
    assert.match(goal, en ? /Count up to 5 one at a time.*one-to-one/ : /逐一点数.*一一对应/)
    const request = personalRequest(topic, en, 7, goal)
    const board = countFor(request)
    assert.equal(board.kind, 'compare')
    const course = {
      ...lesson(topic, en, goal, scene, 7),
      ready: true,
      id: crypto.randomUUID(),
      generationId: crypto.randomUUID(),
    }
    const [first, test] = course.tasks
    assert.deepEqual([first.a, first.b], [board.a, board.b])
    assert.deepEqual([first.a, first.b].sort(), [scene === orchard ? 4 : 3, 5])
    assert.deepEqual([test.a, test.b], check)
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

test('explicit limits cover both paths, goals, sync and the next lesson in either language', () => {
  for (const [topic, limit, en] of [
    ['孩子数到5时总会漏数，比较哪一组多也说不清', 5, false],
    ['逐一点数5以内', 5, false],
    ['孩子数5以内的物品时总是漏掉一个，怎么练？', 5, false],
    ['给四以内的东西点数时会漏一个。', 4, false],
    ['从1数到５会漏掉数字4，比较哪组多？', 5, false],
    ['练习五以内的数量比较', 5, false],
    ['用积木练习4以内的数量比较', 4, false],
    ['数到三，哪一组少？', 3, false],
    ['比较2以内的数量', 2, false],
    ['My 7-year-old skips 3 when counting from 1 to 5. Which group has more?', 5, true],
    ['My child skip counts to 4 and guesses instead of counting each one.', 4, true],
    ['Compare quantities within five.', 5, true],
    ['Counting within 5', 5, true],
    ['Compare numbers up to four.', 4, true],
    ['Compare two groups of blocks, at most 3 in each.', 3, true],
    ['Which group has fewer? No more than two blocks per group.', 2, true],
  ]) {
    const selectedGoal = personalGoal(topic, en, 0)
    const goal = lessonGoal({
      topic,
      en,
      style: 0,
      selectedGoal,
      scene: 'train',
      interestGoal: 'A'.repeat(40),
    })
    assert.ok(goal.includes('A'.repeat(40)))
    assert.ok(goal.length <= 110)
    assert.ok(goal.includes(String(limit)))
    assert.match(goal, en ? /count.*one-to-one/i : /逐一点数.*一一对应/)
    const data = countFor({ topic, goal }).scene
      ? {
          opening: en ? 'Bears bring tickets to the train.' : '小熊带着车票来坐火车。',
          transfer: en ? 'Bears hurry to the next train.' : '小熊又来到新的站台。',
          cover: { ...story.cover, focus: 'car', accent: 'backpack' },
        }
      : {
          opening: en ? 'Bunny brings blocks to the train.' : '小兔带着积木坐火车。',
          cover: { ...story.cover, accent: 'car' },
        }
    const course = lesson(topic, en, goal, data, 7)
    function verify(b) {
      assert(distinctSupport(b))
      const [first, test] = b.tasks
      assert.notEqual(first.a > first.b, test.a > test.b)
      for (const task of [...b.tasks, b.coach.support.task]) {
        assert.notEqual(task.a, task.b)
        assert.ok(Math.max(task.a, task.b) <= limit, topic)
      }
      for (const n of JSON.stringify([b.lines, b.tasks, b.coach]).match(/\d+/g)) assert.ok(+n <= limit, topic)
    }
    verify(course)
    for (const { question, goal } of Object.values(course.coach.paths)) {
      assert.equal(countFor({ topic: question })?.limit, limit)
      for (const teaching of [goal, personalGoal(question, en, 1)]) {
        assert.equal(countFor({ topic: question, goal: teaching })?.limit, limit)
        verify(lesson(question, en, teaching, data, 7))
      }
    }
  }
  for (const topic of ['4以内，3块红积木和5块蓝积木哪组多？', 'Compare groups within one.'])
    assert.equal(countFor({ topic }), null)
})

test('a limit applies to each comparison group but to the entire inventory when counting totals', () => {
  for (const [topic, en] of [
    ['3以内一共几块积木', false],
    ['3以内，2块红色积木和1块蓝色积木，一共有几块？', false],
    ['Count within three. How many blocks in all?', true],
    ['Count within 3. How many blocks in all, 2 red and 1 blue?', true],
  ]) {
    const data = en ? { ...story, opening: 'Bunny brings the blocks.' } : story
    const b = lesson(topic, en, undefined, data, 7)
    assert.deepEqual(
      b.tasks.map((t) => t.amount),
      [3, 2],
    )
    assert.equal(b.coach.support.task.amount, 2)
    assert.match(b.custom, en ? /Count up to 3/ : /逐一点数 3 以内/)
    for (const { question } of Object.values(b.coach.paths)) {
      const spec = countFor({ topic: question })
      assert.equal(spec.kind, 'count')
      assert.equal(spec.limit, 3)
    }
  }
  for (const topic of [
    '3以内，3块红积木和2块蓝积木哪组多？',
    'Compare 3 red blocks and 2 blue blocks within 3.',
  ]) {
    const { a, b, limit } = countFor({ topic })
    assert.deepEqual([a, b, limit], [3, 2, 3])
  }
  assert.equal(countIssue({ topic: '3以内，3块红积木和2块蓝积木一共有几块？' }), 'total')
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
    const data = en
      ? {
          opening: 'Ducks waddle past the umbrellas.',
          transfer: 'Ducks come to a new puddle.',
          cover: { ...story.cover, focus: 'duck', accent: 'umbrella' },
        }
      : {
          opening: '苹果滚到了篮子旁。',
          transfer: '新摘的苹果送到了。',
          cover: { ...story.cover, focus: 'apple', accent: 'tree' },
        }
    for (const age of [3, 4, 5, 6, 7]) {
      const b = lesson(topic, en, undefined, data, age)
      const [first, last] = b.tasks
      const ordered = [first, b.coach.support.task, last]
      const start = age < 5 ? 3 : age < 7 ? 4 : 5
      assert.deepEqual(
        ordered.map(({ a, b }) => Math.max(a, b)),
        [start, start - 1, age === 7 && en ? 6 : 5],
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
      const { practice, challenge } = b.coach.paths
      assert.notEqual(practice.goal, challenge.goal)
      for (const { question, goal } of [practice, challenge]) {
        const spec = countFor(personalRequest(question, en, age, goal))
        assert.equal(spec?.direction, 'fewer')
        assert.deepEqual(question.match(/\d+/g).map(Number), en ? [spec.a, spec.b] : [spec.a, spec.b, 5])
        assert(!ordered.some(({ a, b }) => a === spec.a && b === spec.b))
        const repeat = question === practice.question
        assert.equal(spec.scene === first.scene, repeat)
        const nextStory = en
          ? {
              opening: 'Rabbits hop over to the carrots.',
              transfer: 'Rabbits hop past the garden gate.',
              cover: { ...story.cover, focus: 'rabbit', accent: 'leaf' },
            }
          : {
              opening: '小鸭在雨中寻找雨伞。',
              transfer: '小鸭来到了池塘边。',
              cover: { ...story.cover, focus: 'duck', accent: 'umbrella' },
            }
        lesson(question, en, goal, repeat ? data : nextStory, age)
      }
    }
  }
})

test('old same-setting suggestions require their original question and goal together', () => {
  const b = lesson(
    '孩子数到5总会漏掉一个，怎么练？',
    false,
    undefined,
    {
      opening: '小鸭出门找雨伞。',
      transfer: '小鸭又来到池塘边。',
      cover: { ...story.cover, focus: 'duck', accent: 'umbrella' },
    },
    7,
  )
  const { practice, challenge } = b.coach.paths
  assert.equal(countFor({ topic: challenge.question }).scene, 'garden')
  challenge.goal = practice.goal
  assert.equal(currentLesson(b), false)
  b.coach.next = challenge.question = '5 只小鸭和 3 把雨伞，哪组更多？（5 以内）'
  assert.ok(currentLesson(b))
  assert.ok(currentLesson({ ...b, ready: true, topic: b.title, custom: '' }))
  b.tasks[1].a++
  assert.equal(currentLesson(b), false)
})

test('saved age-only comparisons remain verifiable as a whole but cannot satisfy a new explicit limit', () => {
  for (const en of [false, true]) {
    const topic = en
      ? 'My child skips numbers when counting to five and guesses which group has more.'
      : '孩子数到5时总会漏数，比较哪一组多也说不清'
    const priorQuestion = en
      ? '5 red blocks and 4 blue blocks. Which group has more?'
      : '5 块红色积木和 4 块蓝色积木，哪组更多？'
    const data = en ? { ...story, opening: 'Bunny brings the blocks.' } : story
    const prior = lesson(priorQuestion, en, undefined, data, 7)
    prior.topic = topic
    prior.custom = en ? 'Pair blocks to compare the two groups.' : '把两种积木一一配对，比较数量。'
    assert.deepEqual(
      prior.tasks.map(({ a, b }) => [a, b]),
      [
        [5, 4],
        [5, 6],
      ],
    )
    assert(currentLesson(prior))
    assert(currentLesson({ ...prior, ready: true, topic: prior.title, custom: '' }))
    assert(!currentLesson({ ...prior, custom: personalGoal(topic, en, 0) }))
    prior.tasks[1].feedback = prior.tasks[0].feedback
    assert(!currentLesson(prior))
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
