import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { recordAction } from '../src/answerStats.js'
import {
  describeFirst,
  markAttempt,
  needsSupport,
  newAttempt,
  pathMessage,
  pathReason,
} from '../src/coachSteps.js'
import { teachingState } from '../src/courseProgress.js'
import { cleanReport } from '../src/learning.js'

const zh = (text) => text
const en = (_, text) => text
const task = {
  kind: 'compare',
  object: 'block',
  a: 4,
  b: 5,
  direction: 'more',
  tones: ['red', 'blue'],
  shapes: ['round', 'square'],
}
let vite, play, AttemptSummary
before(async () => {
  vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [
      {
        name: 'silent-feedback',
        load(id) {
          if (id.endsWith('/Voice.jsx'))
            return 'export const Voice = () => null, useLessonFeedback = () => () => {}'
        },
      },
    ],
  })
  play = await vite.ssrLoadModule('/src/Play.jsx')
  ;({ AttemptSummary } = await vite.ssrLoadModule('/src/AttemptSummary.jsx'))
})
after(() => vite?.close())

test('a miss explains the selected color, quantities and relation before guiding the next move', () => {
  const { blockCorrection } = play
  const fewer = { ...task, direction: 'fewer' }
  assert.match(
    blockCorrection(fewer, 5, 0, true),
    /Not quite.*5 blue square blocks.*more than 4 red round blocks.*choose again/,
  )
  assert.match(blockCorrection(task, 4, 0, false), /红色圆形积木有 4 块.*蓝色方形积木的 5 块少.*再选一次/)
  assert.match(
    blockCorrection(task, 4, 1, false),
    /选反.*红色圆形积木有 4 块，比蓝色方形积木的 5 块少.*每块只配一次/,
  )
  assert.match(
    blockCorrection(fewer, 5, 1, false),
    /选反.*蓝色方形积木有 5 块，比红色圆形积木的 4 块多.*先配完/,
  )
  assert.match(
    blockCorrection(task, 4, 1, true),
    /Not quite.*4 red round blocks.*fewer than 5 blue square blocks.*extras/,
  )
  assert.match(
    blockCorrection(fewer, 5, 1, true),
    /5 blue square blocks.*more than 4 red round blocks.*runs out first/,
  )
  const single = { ...task, a: 5, b: 1 }
  assert.match(
    blockCorrection(single, 1, 2, true),
    /1 blue square block\..*fewer than 5 red round blocks.*pair/,
  )
  assert.match(blockCorrection(single, 1, 3, false), /蓝色方形积木有 1 块.*再试试 5 块红色圆形积木/)
})

test('one automatic switch counts as one hint in routing, each stage and the saved report', () => {
  const first = play.quantityMiss(task, 4, false, zh)
  const repeat = play.quantityMiss(task, 4, true, zh)
  assert.deepEqual(
    first.map((v) => v.type),
    ['retry', 'hint'],
  )
  assert.deepEqual(
    repeat.map((v) => v.type),
    ['retry'],
  )
  const reason = pathReason(first.reduce(markAttempt, newAttempt()))
  assert.equal(reason, 'hint')
  assert(needsSupport(reason))
  assert.doesNotMatch(describeFirst(reason, zh) + pathMessage(reason, en), /点过提示|asked for/)
  let stats
  for (const event of [...first, ...repeat, { type: 'pass' }])
    stats = recordAction(stats, 'first', event.type, event)
  stats = recordAction(stats, 'practice', 'pass')
  for (const event of [...first, { type: 'pass' }]) stats = recordAction(stats, 'test', event.type, event)
  const report = cleanReport({
    ...teachingState({ stats, hints: 2 }).events,
    activity: crypto.randomUUID(),
    ref: crypto.randomUUID(),
    steps: [
      { step: 'first', issue: 'retry' },
      { step: 'test', issue: 'retry' },
    ],
    helped: true,
  })
  assert.equal(report.stats.first.firstCorrect, false)
  assert.equal(report.stats.practice.hints, 0)
  assert.equal(report.hints, report.stats.first.hints + report.stats.test.hints)
  const render = (t) => renderToStaticMarkup(createElement(AttemptSummary, { report, t }))
  assert.match(render(zh), /提示次数 · 2.*尝试 3 次 · 提示 1 次.*尝试 2 次 · 提示 1 次/)
  assert.match(render(en), /Hints used · 2.*Attempts · 3.*Hints · 1.*Attempts · 2.*Hints · 1/)
  assert.match(render(zh), /手动提示 0 次 · 自动配对提示 2 次/)
  assert.match(render(en), /Manual hints · 0 \/ Automatic matching hints · 2/)
})

test('one manual hint after an automatic match is explained even without the original lesson', () => {
  const events = [...play.quantityMiss(task, 4, false, zh), { type: 'hint' }, { type: 'pass' }]
  const stats = events.reduce((s, event) => recordAction(s, 'first', event.type, event), undefined)
  const report = cleanReport({
    ...teachingState({ stats, hints: 2 }).events,
    activity: crypto.randomUUID(),
    ref: crypto.randomUUID(),
    steps: [{ step: 'first', issue: 'retry' }],
    idea: -1,
  })
  const render = (t) => renderToStaticMarkup(createElement(AttemptSummary, { report, t }))
  assert.match(render(zh), /提示次数 · 2.*手动提示 1 次 · 自动配对提示 1 次.*每题答错后首次自动展开配对/)
  assert.match(
    render(en),
    /Hints used · 2.*Manual hints · 1 \/ Automatic matching hints · 1.*one hint per question/,
  )
})

test('manual help and restored matching rows do not add another hint on a miss', () => {
  const render = (props) => renderToStaticMarkup(createElement(play.Play, { task, ...props }))
  assert.doesNotMatch(render({}), /blockPairs/)
  for (const props of [{ previouslyMissed: true }, { previouslyHinted: true }]) {
    const html = render(props)
    assert.match(html, /blockPairs/)
    assert.equal((html.match(/class="lessonSymbol toyBlock"/g) || []).length, 9)
  }
  const manual = [{ type: 'hint' }, ...play.quantityMiss(task, 4, true, en)]
  assert.deepEqual(
    manual.map((v) => v.type),
    ['hint', 'retry'],
  )
  const plain = { kind: 'compare', object: 'apple', a: 4, b: 5 }
  assert.deepEqual(
    play.quantityMiss(plain, 4, false, en).map((v) => v.type),
    ['retry'],
  )
  const build = play.quantityMiss({ kind: 'build', object: 'block' }, 2, false, zh)
  assert.equal(build.length, 1)
  assert.match(build[0].observation, /有 2 个/)
})
