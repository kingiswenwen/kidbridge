import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { checkedCountLesson, countLesson, familyAgeGroup } from '../../server/countLesson.mjs'
import { coachProgress } from '../src/lessons.js'

test('the reviewed Guess and Try prompts share a board, with a smaller board only for Practice', async (t) => {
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
          opening: translate('小兔带来积木。', 'Bunny brings the blocks.'),
          cover: { focus: 'block', accent: 'rabbit', palette: 'meadow', layout: 'hills' },
        },
      )
      const b = { ...lesson, familyTrial: true, en, ageYears, topic, index: 0, mode: 0, id: 'blocks' }
      assert.ok(checkedCountLesson(b))
      const prompts = [b.coach.question, b.lines[1], b.coach.support.line, b.lines[2]]
      if (ageYears === 7)
        assert.deepEqual(
          prompts.map((s) => s.match(/\d+/g).map(Number)),
          [
            [5, 4],
            [5, 4],
            [4, 3],
            [5, 6],
          ],
        )
      const stages = coachProgress(2, en, true)
        .stages.slice(0, 4)
        .map((names) => translate(...names))
      stages[2] += translate('（需要帮助时）', ' (if needed)')
      for (const component of [Outline, Preview]) {
        const html = renderToStaticMarkup(createElement(component, { b, ctx }))
        const plan = html.match(/<section class="lessonSequence">(.*?)<\/section>/s)[1]
        const rows = [...plan.matchAll(/<strong>([^<]+)<\/strong> · ([^<]+)/g)]
        assert.deepEqual(
          rows.map(([, name, line]) => [name, line]),
          stages.map((s, i) => [s, prompts[i]]),
        )
        assert.doesNotMatch(html, /aria-label="(?:编辑第|Edit step) [234]/)
        if (component === Outline) assert.match(html, /aria-label="(?:编辑第|Edit step) 1/)
      }
    }
  }
})
