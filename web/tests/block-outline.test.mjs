import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { blockPair, checkedCountLesson, countLesson, familyAgeGroup } from '../../server/countLesson.mjs'
import { coachProgress, stepLabel } from '../src/lessons.js'

test('five numbered steps share the classroom counts in the outline, details and preview', async (t) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [
      {
        name: 'omit-browser-narration',
        load(id) {
          if (id.endsWith('/Voice.jsx')) return 'export const Voice = () => null'
        },
      },
    ],
  })
  t.after(() => vite.close())
  const { Outline, Preview } = await vite.ssrLoadModule('/src/LessonBuilder.jsx')
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'history')
  const state = { kbStep: null }
  Object.defineProperty(globalThis, 'history', { configurable: true, value: { state } })
  t.after(() =>
    previous ? Object.defineProperty(globalThis, 'history', previous) : delete globalThis.history,
  )
  t.mock.method(performance, 'getEntriesByType', () => [{ type: 'reload' }])
  for (const en of [false, true]) {
    const translate = (zh, english) => (en ? english : zh)
    const topic = translate(
      '孩子数到5时总会漏数，比较哪一组多也说不清，怎么办？',
      'My child skips numbers when counting to five and cannot tell which group has more.',
    )
    const ctx = { t: translate }
    for (const ageYears of [3, 5, 7]) {
      const lesson = countLesson(
        { topic, en, ageGroup: familyAgeGroup(ageYears) },
        {
          opening: translate('果园里，苹果等着装进篮子。', 'The rabbits hop over to the carrots.'),
          transfer: translate('新的苹果送到了。', 'Rabbits arrive at the garden gate.'),
          cover: {
            focus: translate('apple', 'rabbit'),
            accent: translate('tree', 'leaf'),
            palette: 'meadow',
            layout: 'hills',
          },
        },
      )
      const b = { ...lesson, familyTrial: true, en, ageYears, topic, index: 0, mode: 0, id: 'blocks' }
      assert.ok(checkedCountLesson(b))
      const pair = blockPair(b.tasks[0], en)
      const reflection = translate('再看看' + pair + '。', 'Look back at ' + pair + '. ') + b.lines[3]
      const prompts = [b.coach.question, b.lines[1], b.coach.support.line, b.lines[2], reflection]
      if (ageYears === 7)
        assert.deepEqual(
          prompts.map((s) => s.match(/\d+/g).map(Number)),
          [
            [5, 4],
            [5, 4],
            [4, 3],
            [4, 5],
            [5, 4],
          ],
        )
      const stages = coachProgress(2, en, true).stages.map((names) => translate(...names))
      const labels = stages.map((_, i) => stepLabel(i, stages, en))
      const names = [...stages]
      names[2] += translate('（按需 1 题）', ' (one question if needed)')
      for (const component of [Outline, Preview]) {
        const html = renderToStaticMarkup(createElement(component, { b, ctx }))
        const plan = html.match(/<section class="lessonSequence">(.*?)<\/section>/s)[1]
        assert.match(plan, en ? /step 5, revisit the first question/ : /第 5 步回到第一题/)
        assert.doesNotMatch(html, /第 [1-4]\/4 步|Step [1-4] of 4|3 个互动步骤|3 interactive steps/)
        assert.deepEqual(
          [...plan.matchAll(/class="sceneNumber">([^<]+)/g)].map((m) => m[1]),
          labels,
        )
        const rows = [...plan.matchAll(/<strong>([^<]+)<\/strong> · ([^<]+)/g)]
        assert.deepEqual(
          rows.map(([, name, line]) => [name, line]),
          names.map((s, i) => [s, prompts[i]]),
        )
        assert.doesNotMatch(html, /aria-label="(?:编辑第|Edit step) [2345]/)
        const practice = html.match(/<div class="paths"><article>(.*?)<\/article>/s)[1]
        assert.ok(practice.includes(names[2]))
        assert.ok(practice.includes(b.coach.support.line))
        assert.equal(practice.match(/class="taskSummary"/g).length, 1)
        const later = html.match(
          /<details class="reviewPaths"><summary>(?:课后建议|Follow-up ideas).*?<\/details>/s,
        )[0]
        for (const { question } of Object.values(b.coach.paths)) {
          assert.ok(!practice.includes(question))
          assert.ok(!plan.includes(question))
          assert.ok(later.includes(question))
        }
        if (component === Outline) {
          const notice = translate(
            '本课未使用档案里的兴趣和兴趣目标。',
            'This lesson did not use saved interests or interest goals.',
          )
          assert.ok(!html.includes(notice))
          const optedOut = renderToStaticMarkup(
            createElement(Outline, { b: { ...b, skipSavedInterest: true }, ctx }),
          )
          assert.ok(optedOut.includes(notice))
          assert.match(html, /aria-label="(?:编辑第|Edit step) 1/)
          const scenes = html.split('class="scene"').slice(1)
          assert.equal(scenes.length, 5)
          scenes.forEach((scene, i) => {
            assert.ok(scene.includes(labels[i]))
            assert.ok(scene.includes(names[i]))
            assert.ok(scene.includes(prompts[i]))
          })
        }
      }
      for (const [page, prompt] of prompts.entries()) {
        state.kbStep = { kind: 'blockPreview', page }
        const html = renderToStaticMarkup(createElement(Preview, { b, ctx }))
        const preview = html.match(/<section class="preview media"(.*?)<\/section>/s)[1]
        assert.ok(preview.includes(labels[page] + ' · ' + names[page]))
        assert.ok(preview.includes(prompt + '</h2>'))
        if (page > 0) {
          const [first, second] = prompt.match(/\d+/g).map(Number)
          const [item, partner] = en ? ['rabbit', 'carrot'] : ['apple', 'basket']
          assert.deepEqual(
            [...preview.matchAll(/data-piece="([^"]+)"/g)].map((m) => m[1]),
            [...Array(first).fill(item), ...Array(second).fill(partner)],
          )
        }
      }
    }
  }
})
