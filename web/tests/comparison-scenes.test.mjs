import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { blockName, blockPair, countFor, countLesson, countSchema } from '../../server/countLesson.mjs'
import { validateTeaching } from '../../server/activity.mjs'
import { currentLesson } from '../src/contentPolicy.js'
import { distinctSupport } from '../src/consolidation.js'
import { courseKey, validLesson } from '../src/guide.js'
import { progressKey } from '../src/courseProgress.js'
import { snapshot } from '../src/syncStorage.js'
import { lessonGoal, personalGoal, personalRequest } from '../src/learning.js'
import { solution } from '../src/gameRules.js'
import { recordAction } from '../src/answerStats.js'

const missed = '孩子数到5时总会漏数，比较哪一组多也说不清'
const jumping = '孩子跳着数，比较哪一组多靠猜，练习5以内'
const fewer = 'My child guesses which group has fewer when counting up to five.'
const cases = [
  {
    topic: missed,
    opening: '果园里，苹果等着装进篮子。',
    transfer: '新的苹果送到了。',
    pieces: ['apple', 'basket'],
    names: ['苹果', '篮子'],
  },
  {
    topic: jumping,
    opening: '小兔蹦到菜地找胡萝卜。',
    transfer: '小兔又蹦到了田埂上。',
    pieces: ['rabbit', 'carrot'],
    names: ['小兔', '胡萝卜'],
  },
  {
    topic: missed,
    scene: 'train',
    opening: '小熊拿着车票赶火车。',
    transfer: '下一班火车的小熊也来检票了。',
    pieces: ['bear', 'ticket'],
    names: ['小熊', '车票'],
  },
  {
    topic: fewer,
    scene: 'rocket',
    en: true,
    opening: 'Rockets fly towards the stars.',
    transfer: 'Rockets head to a new launch pad.',
    pieces: ['rocket', 'star'],
    names: ['rockets', 'stars'],
  },
]

function request({ topic, en = false, scene }) {
  const goal = lessonGoal({ topic, en, style: 0, selectedGoal: personalGoal(topic, en, 0), scene })
  return personalRequest(topic, en, 7, goal)
}

function draft(input, { opening, transfer }) {
  const { focus, accent } = countSchema(input).properties.cover.properties
  return {
    opening,
    transfer,
    cover: { focus: focus.enum[0], accent: accent.enum[0], layout: 'hills', palette: 'meadow' },
  }
}

function course(example) {
  const input = request(example)
  const { topic, opening } = example
  const b = countLesson(input, draft(input, example))
  assert.ok(b, opening)
  return {
    ...b,
    id: crypto.randomUUID(),
    generationId: crypto.randomUUID(),
    topic,
    custom: input.goal,
    en: input.en,
    ageYears: 7,
    familyTrial: true,
    ready: true,
    mode: 0,
    index: 0,
    art: [1, 2, 3, 4],
  }
}

test('wording and interests change the actual comparison, including support, transfer and synced play', () => {
  const scenes = new Set()
  for (const example of cases) {
    const { opening, transfer, pieces, names } = example
    const b = course(example)
    const spec = countFor(request(example))
    assert.ok(spec.scene)
    scenes.add(spec.scene)
    assert(validLesson(b) && currentLesson(b))
    validateTeaching(b.lines, b.tasks, b.coach, b.en)
    assert.doesNotMatch(JSON.stringify([b.custom, b.title, b.lines, b.coach, b.tasks]), /积木|\bblocks?\b/i)
    assert.equal(b.lines[0], opening)
    assert.ok([b.lines[2], b.coach.paths.challenge.intro].some((s) => s.includes(transfer)))
    const [first, check] = b.tasks
    assert.notEqual(first.a > first.b, check.a > check.b)
    assert.ok(b.coach.question.includes(blockPair(spec, b.en)))
    assert.deepEqual(
      b.coach.ideas.map((idea) => idea.label),
      names,
    )
    for (const [task, line] of [
      [first, b.lines[1]],
      [b.coach.support.task, b.coach.support.line],
      [check, b.lines[2]],
    ]) {
      assert.equal(task.scene, spec.scene)
      assert.equal(task.object, pieces[0])
      assert.equal(task.direction, example.topic === fewer ? 'fewer' : 'more')
      assert.ok(Math.min(task.a, task.b) >= 1 && Math.max(task.a, task.b) <= 5)
      assert.notEqual(task.a, task.b)
      assert.ok(line.includes(blockPair(task, b.en)))
      assert.deepEqual(
        [0, 1].map((i) => blockName(task, i, b.en)),
        names,
      )
      const correct = task.direction === 'fewer' ? Math.min(task.a, task.b) : Math.max(task.a, task.b)
      assert.equal(Number(solution(task)), correct)
      assert.ok(task.feedback.includes(names[correct === task.a ? 0 : 1]))
    }
    for (const { question, goal } of Object.values(b.coach.paths)) {
      const next = countFor({ topic: question, goal })
      assert.equal(next?.limit, 5, question)
      assert.equal(next.direction, spec.direction)
      assert.ok(Math.max(next.a, next.b) <= 5)
    }
    const data = new Map([
      [courseKey, JSON.stringify([b])],
      [progressKey(b, 0), JSON.stringify({ kind: 'coach', page: 1 })],
    ])
    const synced = snapshot({ getItem: (key) => data.get(key) ?? null }, 0).lesson
    assert.equal(synced?.topic, b.title)
    assert.equal(synced.custom, '')
    assert.deepEqual(synced.tasks, b.tasks)
    for (const source of [b, synced]) {
      const changed = structuredClone(source)
      changed.coach.support.task.scene = 'unknown'
      assert.equal(currentLesson(changed), false)
      const invalid = structuredClone(source)
      invalid.tasks[1].a = 6
      assert.equal(currentLesson(invalid), false)
    }
  }
  assert.equal(scenes.size, cases.length)
})

test('different descriptions of missing a number change the activity without changing its age band', () => {
  for (const [zh, english, scene] of [
    ['孩子数到5总是漏数', 'My child misses numbers when counting to five.', 'orchard'],
    ['数到五总会漏掉一个', 'My child leaves out one number when counting to five.', 'rain'],
    ['孩子从1数到5老是少数一个', 'My child misses one when counting to five.', 'rain'],
    ['孩子数到5漏点一个', 'My child leaves one out when counting to five.', 'rain'],
    ['孩子数到5时会忘记4', 'My child forgets four when counting to five.', 'forest'],
    ['孩子数到5常跳过一个数', 'My child skips number four when counting to five.', 'garden'],
  ]) {
    for (const en of [false, true]) {
      const topic = en ? english : zh
      const input = request({ topic, en })
      assert.equal(countFor(request({ topic, en, scene: 'rocket' }))?.scene, 'rocket', topic)
      for (const [age, max] of [
        [3, 3],
        [4, 3],
        [5, 4],
        [6, 4],
        [7, 5],
      ]) {
        const req = personalRequest(topic, en, age, input.goal)
        const spec = countFor(req)
        assert.equal(spec?.scene, scene, topic)
        assert.equal(spec.limit, 5)
        assert.equal(Math.max(spec.a, spec.b), max)
        const [a, b] = [0, 1].map((i) => blockName(spec, i, en))
        const course = countLesson(
          req,
          draft(req, {
            opening: en ? `${a} and ${b} are here.` : `${a}和${b}都来了。`,
            transfer: en ? `The ${a} arrive at the gate.` : `${a}到了门口。`,
          }),
        )
        for (const board of [...course.tasks, course.coach.support.task]) {
          assert.equal(board.scene, scene)
          assert.ok(Math.min(board.a, board.b) >= 1 && Math.max(board.a, board.b) <= 5)
        }
      }
    }
  }
})

test('saved stories still need their exact original boards after wording changes', () => {
  const previous = course(cases[0])
  previous.topic = '孩子数到5总会漏掉一个'
  assert.equal(countFor(request(previous)).scene, 'rain')
  assert(currentLesson(previous))
  previous.coach.support.task.a++
  assert.equal(currentLesson(previous), false)

  const legacy = course({
    topic: '1 rabbit and 3 carrots. Which group has more? Count to five.',
    en: true,
    opening: 'Rabbits hop over to the carrots.',
    transfer: 'Rabbits arrive at a new garden.',
  })
  legacy.topic = 'My child skips number 1 and 3 when counting to five.'
  assert(currentLesson(legacy))
  legacy.tasks[1].b++
  assert.equal(currentLesson(legacy), false)
})

test('model text cannot replace the chosen objects, assign amounts or announce a winner', () => {
  const input = request(cases[0])
  const valid = draft(input, cases[0])
  for (const line of ['小兔带来积木。', '果园里有 6 个苹果和篮子。', '果园里的苹果比篮子更多。']) {
    for (const field of ['opening', 'transfer']) {
      assert.equal(countLesson(input, { ...valid, [field]: line }), null, line)
    }
  }
})

test('small explicit limits still allow guided practice and an independent check', () => {
  for (const limit of [2, 3, 4, 5]) {
    const b = course({ ...cases[0], topic: missed.replace('5', limit) })
    assert(distinctSupport(b))
    for (const task of [...b.tasks, b.coach.support.task]) {
      assert.ok(Math.max(task.a, task.b) <= limit)
      assert.notEqual(task.a, task.b)
    }
  }
})

test('the shuffled board, corrective matching and per-question report all use the approved objects', async (t) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { BlockBaskets, BlockSpread, blockQuestion } = await vite.ssrLoadModule('/src/BlockBoard.jsx')
  const { predictionActions } = await vite.ssrLoadModule('/src/Discovery.jsx')
  const { AttemptSummary } = await vite.ssrLoadModule('/src/AttemptSummary.jsx')
  const render = (component, props) => renderToStaticMarkup(createElement(component, props))
  for (const example of cases) {
    const { pieces, names } = example
    const b = course(example)
    const t = (zh, en) => (b.en ? en : zh)
    const task = b.tasks[0]
    const values = [task.b, task.a]
    const line = blockQuestion(task, b.coach.question, b.en)
    assert.doesNotMatch(line, /\d/)
    for (const html of [
      render(BlockSpread, { task }),
      ...[false, true].map((paired) => render(BlockBaskets, { task, values, paired, en: b.en, line })),
    ]) {
      const icons = [...html.matchAll(/data-piece="([^"]+)"/g)].map((m) => m[1])
      assert.deepEqual(
        pieces.map((piece) => icons.filter((name) => name === piece).length),
        [task.a, task.b],
      )
      assert.doesNotMatch(html, /积木|\bblocks?\b/i)
    }
    const wrong = Number(solution(task)) === task.a ? 1 : 0
    let stats
    for (const event of predictionActions(b, wrong, t))
      stats = recordAction(stats, 'first', event.type, event)
    stats = recordAction(stats, 'first', 'hint')
    for (const phase of ['first', 'practice', 'test']) stats = recordAction(stats, phase, 'pass')
    const report = render(AttemptSummary, { activity: b, report: { stats }, t })
    assert.match(
      report,
      b.en ? /Manual hints · 1.*Automatic matching hints · 1/ : /手动提示 1 次.*自动配对提示 1 次/,
    )
    assert.ok(report.includes(names[wrong] + ' · ' + [task.a, task.b][wrong]))
    for (const [phase, board] of [
      ['first', task],
      ['practice', b.coach.support.task],
      ['test', b.tasks[1]],
    ]) {
      const row = report.split('data-phase="' + phase + '"')[1].split('data-phase=')[0]
      const n = Number(solution(board))
      assert.ok(row.includes(names[n === board.a ? 0 : 1] + ' · ' + n))
    }
  }
})

test('named objects retain their own quantities even when the question reverses them', () => {
  for (const [topic, scene] of [
    ['四只小兔和两根胡萝卜，漏掉一只，哪组多？', 'garden'],
    ['两根胡萝卜和四只小兔，哪组多？', 'garden'],
    ['2 baskets and 4 apples. Which group has more?', 'orchard'],
    ['4 apples and 2 baskets. Which group has more?', 'orchard'],
  ]) {
    const spec = countFor({ topic, ageGroup: '7' })
    assert.deepEqual([spec.scene, spec.a, spec.b], [scene, 4, 2])
  }
})

test('a preferred setting changes both sides and leaves a recognizable new family question', () => {
  for (const [scene, labels] of [
    ['dinosaur', ['恐龙', '树叶']],
    ['train', ['小熊', '车票']],
    ['rocket', ['火箭', '星星']],
    ['ocean', ['小鱼', '贝壳']],
    ['forest', ['小鸟', '树']],
  ]) {
    const topic = jumping
    const input = request({ topic, scene })
    const story = { opening: labels.join('和') + '准备好了。', transfer: labels[0] + '来到新地方。' }
    const b = countLesson(input, draft(input, story))
    assert.deepEqual(
      b.coach.ideas.map((idea) => idea.label),
      labels,
    )
    for (const { question } of Object.values(b.coach.paths)) {
      assert.equal(countFor({ topic: question }).scene, scene)
      if (scene === 'train') assert.match(question, /火车/)
    }
  }
})
