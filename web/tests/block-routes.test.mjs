import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { blockName, countLesson } from '../../server/countLesson.mjs'
import { markAttempt, needsSupport, newAttempt, pathReason } from '../src/coachSteps.js'
import { progressKey } from '../src/courseProgress.js'
import { stepCursor } from '../src/lessonPosition.js'

test('both paths use the block questions and answers shown to the parent', async (t) => {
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
            return 'export const Voice = () => null, SpeechNotice = Voice, LessonAudioClue = Voice, useLessonFeedback = () => () => {}'
        },
      },
    ],
  })
  t.after(() => vite.close())
  const { Outline, Preview } = await vite.ssrLoadModule('/src/LessonBuilder.jsx')
  const { CoachLesson } = await vite.ssrLoadModule('/src/Discovery.jsx')
  const { taskAnswer, quantityMiss } = await vite.ssrLoadModule('/src/Play.jsx')
  const data = new Map()
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => data.get(key) ?? null },
  })
  t.after(() =>
    old ? Object.defineProperty(globalThis, 'localStorage', old) : delete globalThis.localStorage,
  )

  for (const en of [false, true]) {
    const translate = (zh, english) => (en ? english : zh)
    const topic = translate('数到5会漏数，比较哪组多靠猜。', 'My child guesses which group has more.')
    const lesson = countLesson(
      { topic, en, ageGroup: '7' },
      {
        opening: translate('小兔带来积木。', 'Bunny brings the blocks.'),
        cover: { focus: 'block', accent: 'rabbit', palette: 'meadow', layout: 'hills' },
      },
    )
    const b = { ...lesson, id: 'blocks', topic, en, familyTrial: true, index: 0, mode: 0, ageYears: 7 }
    const ctx = { t: translate, learning: { index: 0, records: [] } }
    const render = (component) => renderToStaticMarkup(createElement(component, { b, ctx }))
    const first = { task: b.tasks[0], line: b.lines[1] }
    const practice = b.coach.support
    const test = { task: b.tasks[1], line: b.lines[2] }
    for (const component of [Outline, Preview]) {
      const html = render(component)
      const plan = html.match(/<section class="lessonSequence">(.*?)<\/section>/s)[1]
      assert.match(plan, en ? /without hints.*straight to the independent check/ : /不用提示.*直接做独立验证/)
      assert.match(plan, en ? /miss, a hint or a skip.*guided practice/ : /答错、用提示或跳过.*先做分步练习/)
      assert.doesNotMatch(html, /第一次没对上，调整后完成，仍可挑战|single correction leads to a challenge/)
      for (const { line, task } of [first, practice, test]) {
        const answer = translate('答案', 'Answer') + ' · ' + taskAnswer(task, translate)
        assert.ok(plan.includes(line + '<br/>' + answer))
      }
    }

    function checkBoard(page, support, applying, { task, line }) {
      data.set(progressKey(b, 0), JSON.stringify(stepCursor('coach', page, { support, applying })))
      const html = render(CoachLesson)
      assert.ok(html.includes('<h2>' + line + '</h2>'))
      assert.equal(html.match(/class="lessonSymbol toyBlock"/g).length, task.a + task.b)
      for (const [index, n] of [task.a, task.b].entries())
        assert.ok(html.includes('aria-label="' + blockName(task, index, en) + ' · ' + n + '"'))
    }
    checkBoard(1, false, false, first)
    const miss = quantityMiss(first.task, Math.min(first.task.a, first.task.b), false, translate)
    for (const actions of [[], miss, [{ type: 'hint' }], [{ type: 'skip' }]]) {
      const attempt = actions.reduce(markAttempt, newAttempt())
      const support = needsSupport(pathReason(attempt, actions[0]?.type === 'skip'))
      assert.equal(support, actions.length > 0)
      if (support) checkBoard(2, true, false, practice)
      checkBoard(2, support, support, test)
      const outcomes = { first: true, ...(support && { practice: true }), test: true }
      data.set(
        progressKey(b, 0),
        JSON.stringify(stepCursor('coach', 3, { support, applying: support, outcomes })),
      )
      const recap = render(CoachLesson)
      assert.ok(recap.includes('<figcaption>' + test.task.feedback + '</figcaption>'))
      assert.equal(recap.match(/class="lessonSymbol toyBlock"/g).length, test.task.a + test.task.b)
    }

    // A hint-only reload must keep the pairing tool on its own board.
    ctx.learning.records = [{ ref: 'hinted', hints: 1, stats: { first: { hints: 1, attempts: 0 } } }]
    data.set(progressKey(b, 0), JSON.stringify({ ...stepCursor('coach', 1), ref: 'hinted' }))
    assert.match(render(CoachLesson), /class="blockPairs"/)
    data.set(
      progressKey(b, 0),
      JSON.stringify({ ...stepCursor('coach', 2, { support: true }), ref: 'hinted' }),
    )
    assert.doesNotMatch(render(CoachLesson), /class="blockPairs"/)
  }
})
