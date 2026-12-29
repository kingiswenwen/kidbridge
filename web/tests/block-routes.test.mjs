import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { blockName, blockPair, countLesson } from '../../server/countLesson.mjs'
import { recordAction } from '../src/answerStats.js'
import { markAttempt, needsSupport, newAttempt, pathReason } from '../src/coachSteps.js'
import { progressKey } from '../src/courseProgress.js'
import { stepCursor } from '../src/lessonPosition.js'

function comparisonLesson(topic, en) {
  const lesson = countLesson(
    { topic, en, ageGroup: '7' },
    {
      opening: en ? 'Bunny brings the blocks.' : '小兔带来积木。',
      cover: { focus: 'block', accent: 'rabbit', palette: 'meadow', layout: 'hills' },
    },
  )
  assert.ok(lesson, topic)
  return { ...lesson, id: 'blocks', topic, en, familyTrial: true, index: 0, mode: 0, ageYears: 7 }
}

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
  const { CoachLesson, CoachNotes, predictionActions } = await vite.ssrLoadModule('/src/Discovery.jsx')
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
    const topic = translate(
      '数到5会漏数，比较哪组积木多靠猜。',
      'My child guesses which group of blocks has more.',
    )
    const b = comparisonLesson(topic, en)
    const ctx = { t: translate, learning: { index: 0, records: [] } }
    const render = (component) => renderToStaticMarkup(createElement(component, { b, ctx }))
    const first = { task: b.tasks[0], line: b.lines[1] }
    const practice = b.coach.support
    const test = { task: b.tasks[1], line: b.lines[2] }
    const steps = en
      ? ['Guess', 'Try', 'Practice', 'Test', 'Reflect']
      : ['猜一猜', '试一试', '分步练习', '验证', '回顾']
    function checkStep(html, step) {
      const number = translate('第 ' + step + '/5 步', 'Step ' + step + ' of 5')
      assert.ok(html.includes(number + ' <span class="stageLabel">' + steps[step - 1] + '</span>'))
      const dots = html.match(/class="stepsDots">(.*?)<\/div>/s)[1]
      assert.equal(dots.match(/<i /g).length, 5)
      assert.equal(dots.match(/class="active"/g).length, step)
    }
    for (const component of [Outline, Preview]) {
      const html = render(component)
      const plan = html.match(/<section class="lessonSequence">(.*?)<\/section>/s)[1]
      assert.match(plan, en ? /without hints.*straight to the independent check/ : /不用提示.*直接做独立验证/)
      assert.match(plan, en ? /miss, a hint or a skip adds one practice question/ : /答错、用提示或跳过.*只做 1 道分步练习/)
      assert.doesNotMatch(html, /第一次没对上，调整后完成，仍可挑战|single correction leads to a challenge/)
      for (const { line, task } of [first, practice, test]) {
        const answer = translate('答案', 'Answer') + ' · ' + taskAnswer(task, translate)
        assert.ok(plan.includes(line + '<br/>' + answer))
      }
    }

    function checkBoard(page, support, applying, { task, line }, step) {
      data.set(progressKey(b, 0), JSON.stringify(stepCursor('coach', page, { support, applying })))
      const html = render(CoachLesson)
      checkStep(html, step)
      if (step === 4 && !support)
        assert.match(html, en ? /skipped practice in step 3/ : /跳过第 3 步分步练习/)
      const prompt = html.match(/<h2>(.*?)<\/h2>/s)[1]
      assert.doesNotMatch(prompt, /\d/)
      assert.match(prompt, en ? /Count.*Which group has more/ : /数一数.*哪种积木更多/)
      assert.equal(html.match(/class="lessonSymbol toyBlock"/g).length, task.a + task.b)
      for (const [index, n] of [task.a, task.b].entries()) {
        const name = blockName(task, index, en)
        assert.ok(prompt.includes(name))
        assert.ok(html.includes('aria-label="' + name + '"'))
        assert.ok(!html.includes(name + ' · ' + n))
        const items = Array(n).fill(blockName(task, index, en, true)).join(en ? ', ' : '，')
        assert.ok(html.includes('aria-description="' + items + '"'))
      }
      // Parents can still review the exact quantities and checked question.
      data.set(progressKey(b, 0, true), JSON.stringify(stepCursor('coach', page, { support, applying })))
      const trial = renderToStaticMarkup(createElement(CoachLesson, { b, ctx, trial: true }))
      assert.ok(trial.includes('<h2>' + line + '</h2>'))
    }
    data.delete(progressKey(b, 0))
    const guess = render(CoachLesson)
    checkStep(guess, 1)
    assert.doesNotMatch(guess.match(/<h1>(.*?)<\/h1>/s)[1], /\d/)
    const items = guess.match(/<span class="srOnly">(.*?)<\/span>/s)[1]
    for (const [index, n] of [first.task.a, first.task.b].entries()) {
      assert.equal(items.split(blockName(first.task, index, en, true)).length - 1, n)
    }
    checkBoard(1, false, false, first, 2)
    const miss = quantityMiss(first.task, Math.min(first.task.a, first.task.b), false, translate)
    for (const actions of [[], miss, [{ type: 'hint' }], [{ type: 'skip' }]]) {
      const attempt = actions.reduce(markAttempt, newAttempt())
      const support = needsSupport(pathReason(attempt, actions[0]?.type === 'skip'))
      assert.equal(support, actions.length > 0)
      if (support) checkBoard(2, true, false, practice, 3)
      checkBoard(2, support, support, test, 4)
      const outcomes = { first: true, ...(support && { practice: true }), test: true }
      data.set(
        progressKey(b, 0),
        JSON.stringify(stepCursor('coach', 3, { support, applying: support, outcomes })),
      )
      const recap = render(CoachLesson)
      checkStep(recap, 5)
      assert.ok(recap.match(/<h1>(.*?)<\/h1>/s)[1].includes(blockPair(test.task, en)))
      assert.ok(recap.includes('<figcaption>' + test.task.feedback + '</figcaption>'))
      assert.equal(recap.match(/class="lessonSymbol toyBlock"/g).length, test.task.a + test.task.b)
      const skipped = stepCursor('coach', 3, {
        support,
        applying: support,
        outcomes: { ...outcomes, test: false },
      })
      data.set(progressKey(b, 0), JSON.stringify(skipped))
      const lastSolved = support ? practice.task : first.task
      const last = render(CoachLesson)
      checkStep(last, 5)
      assert.ok(last.match(/<h1>(.*?)<\/h1>/s)[1].includes(blockPair(lastSolved, en)))
      assert.ok(last.includes('<figcaption>' + lastSolved.feedback + '</figcaption>'))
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

    await t.test(translate('猜想反馈和提示计数', 'Prediction feedback and hint totals'), () => {
      const question = translate(
        '孩子数到5时总会漏数，比较哪一组积木多也说不清，怎么办？',
        'My child skips numbers when counting to five and cannot tell which group of blocks has more.',
      )
      const lesson = comparisonLesson(question, en)
      const first = lesson.tasks[0]
      assert.deepEqual([first.a, first.b], [5, 4])
      const wrong = en
        ? /Not quite\. You chose 4 blue blocks.*fewer than 5 red blocks/
        : /这次选反啦！你选的蓝色积木有 4 块.*红色积木.*5 块少/
      function resume(page, record, progress) {
        const ref = 'prediction'
        ctx.learning.records = [{ ref, activity: lesson.id, ...record }]
        data.set(progressKey(lesson, 0), JSON.stringify({ ...stepCursor('coach', page, progress), ref }))
        return renderToStaticMarkup(createElement(CoachLesson, { b: lesson, ctx }))
      }

      // Older attempts only saved an idea. Do not fabricate a past automatic hint.
      const mistaken = resume(1, { idea: 1 })
      assert.match(mistaken, wrong)
      assert.doesNotMatch(mistaken, /blockPairs|每块点一次|Tap each block once/)
      const correct = resume(1, { idea: 0 })
      const unsure = resume(1, { idea: -1 })
      assert.doesNotMatch(correct, /选反|Not quite|还没想好|Not sure yet/)
      assert.doesNotMatch(unsure, /选反|Not quite/)
      assert.match(unsure, /还没想好|Not sure yet/)

      function choose(index, b = lesson) {
        return predictionActions(b, index, translate).reduce(
          (stats, event) => recordAction(stats, 'first', event.type, event),
          undefined,
        )
      }
      assert.equal(choose(-1), undefined)
      assert.equal(choose(1, { ...lesson, familyTrial: false }), undefined)
      assert.equal(choose(1, { ...lesson, tasks: [{ ...first, kind: 'count' }] }), undefined)
      assert.deepEqual(choose(0).first, {
        attempts: 1,
        hints: 0,
        firstCorrect: true,
        predicted: true,
        state: 'pending',
      })
      assert.equal(
        choose(0, { ...lesson, tasks: [{ ...first, direction: 'fewer' }] }).first.firstCorrect,
        false,
      )
      let stats = choose(1)
      assert.deepEqual(stats.first, {
        attempts: 1,
        hints: 1,
        firstCorrect: false,
        predicted: true,
        autoHint: true,
        state: 'pending',
      })
      const record = { idea: 1, hints: 1, steps: [{ step: 'first', issue: 'retry' }], helped: true }
      const retry = resume(1, { ...record, stats })
      checkStep(retry, 2)
      assert.match(retry, /class="blockPairs"/)
      assert.match(retry, wrong)
      assert.doesNotMatch(retry, /class="blockPairLine"/)
      assert.match(retry, en ? /Pairs: 0\/4/ : /已配 0\/4 对/)
      stats = recordAction(stats, 'first', 'pass')
      assert.doesNotMatch(resume(1, { ...record, stats }), /选反|Not quite/)
      stats = recordAction(stats, 'practice', 'pass')
      stats = recordAction(stats, 'test', 'pass')
      const report = resume(
        4,
        { ...record, stats, challenge: 'independent', done: true, transfer: true },
        { support: true, applying: true, outcomes: { first: true, practice: true, test: true } },
      )
      assert.match(report, en ? /Hints used · 1/ : /提示次数 · 1/)
      assert.match(report, en ? /Total attempts · 4/ : /尝试次数 · 4/)
      const row = report.match(/data-phase="first"(.*?)data-phase="practice"/s)[1]
      assert.match(
        row,
        en
          ? /Incorrect first answer.*blue blocks · 4.*red blocks · 5/
          : /首答错误.*蓝色积木 · 4.*红色积木 · 5/,
      )
      assert.match(
        row,
        en ? /Attempts · 2.*Hints · 1.*1 automatic matching hint/ : /尝试 2 次 · 提示 1 次.*含自动配对 1 次/,
      )
      assert.doesNotMatch(row, /Correct first try|首答正确/)
      assert.doesNotMatch(report, /没有用提示|without a hint|without tapping a hint/)
      const notes = renderToStaticMarkup(createElement(CoachNotes, { b: lesson, t: translate }))
      assert.match(notes, wrong)
      for (const html of [notes, report]) {
        assert.doesNotMatch(html, /猜想没有对错|Guesses are open/)
        assert.match(html, en ? /automatic/i : /自动展开配对/)
        assert.match(html, en ? /tap on “Hint”/i : /每点一次「提示」/)
      }
    })
  }
})
