import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { blockName } from '../../server/countLesson.mjs'

function assertChoices(html, locked) {
  const choices = html.match(/<button[^>]+role="radio"[^>]*>/g)
  assert.equal(choices.length, 2)
  for (const choice of choices) assert.equal(choice.includes('disabled'), locked)
}

test('only child-made pairs draw lines and every possible pair is needed to answer', async (t) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { BlockBaskets, tapBlock } = await vite.ssrLoadModule('/src/BlockBoard.jsx')
  for (const [a, b] of [[5, 4], [5, 6], [1, 5]]) {
    const task = { a, b, tones: ['red', 'blue'], shapes: ['', ''] }
    const target = Math.min(a, b)
    for (const values of [[a, b], [b, a]]) {
      for (const en of [true, false]) {
        let matching = { pairs: [], extras: [] }
        const tap = (side, i) => (matching = tapBlock(matching, side, i, target))
        const render = (paired = true, won = false) =>
          renderToStaticMarkup(createElement(BlockBaskets, { task, values, en, paired, matching, won }))
        const initial = render(false)
        assert.doesNotMatch(initial, /blockPairs|blockPairLine|unpairedBlock/)
        assertChoices(initial, false)

        const open = render()
        assertChoices(open, true)
        assert.doesNotMatch(open, /blockPairLine|unpairedBlock|多出来的|Extra/)
        const rows = [...open.matchAll(/<div class="blockPairRow"(.*?)<\/div>/g)]
        assert.equal(rows.length, Math.max(a, b))
        for (const [i, [, row]] of rows.entries()) {
          const blocks = values.filter((n) => i < n)
          const labels = blocks.map((n) => blockName(task, Number(n === b), en) + ' · ' + (i + 1))
          assert.deepEqual([...row.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]), labels)
        }

        // Same-side taps move the selection or cancel it. Never form a pair.
        const longer = values[0] > values[1] ? 0 : 1
        tap(longer, 0)
        tap(longer, 1)
        assert.deepEqual(matching.pick, { side: longer, index: 1 })
        assert.match(render(), /aria-pressed="true"/)
        assert.doesNotMatch(render(), /blockPairLine/)
        tap(longer, 1)
        assert.equal(render(), open)

        // Match across rows, in either direction, leaving the first block
        // on the longer side unpaired rather than a predetermined last one.
        for (let i = 0; i < target; i++) {
          const last = Math.max(a, b) - i - 1
          const pair = longer ? [i, last] : [last, i]
          const start = i % 2
          tap(start, pair[start])
          assertChoices(render(), true)
          assert.equal(matching.pairs.length, i)
          tap(1 - start, pair[1 - start])
          const html = render()
          assert.deepEqual(matching.pairs[i], pair)
          assert.equal(html.match(/class="blockPairLine"/g).length, i + 1)
          assert.equal(html.match(/<span>\d+<\/span>/g).length, 2 * (i + 1))
          const center = (index) => ((index + 0.5) / Math.max(a, b)) * 100 + '%'
          assert.ok(html.includes(`y1="${center(pair[0])}" y2="${center(pair[1])}"`))
          assertChoices(html, i + 1 < target)
          if (i + 1 < target) assert.doesNotMatch(html, /unpairedBlock/)
          tap(0, pair[0])
          tap(1, pair[1])
          assert.equal(render(), html)
        }

        const complete = render()
        assert.equal(complete.match(/unpairedBlock/g).length, Math.abs(a - b))
        const firstExtra = [blockName(task, Number(values[longer] === b), en), 1, en ? 'Extra' : '多出来的']
        assert.ok(complete.includes('aria-label="' + firstExtra.join(' · ') + '"'))
        tap(longer, 0)
        tap(longer, 0)
        assert.deepEqual(matching.extras, [0])
        assert.equal(matching.pairs.length, target)
        assertChoices(render(), false)
        assertChoices(render(true, true), true)
      }
    }
  }
})
