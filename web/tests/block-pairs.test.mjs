import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { blockName } from '../../server/countLesson.mjs'

test('matching links only real pairs and marks every extra on its own side', async (t) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { BlockBaskets } = await vite.ssrLoadModule('/src/BlockBoard.jsx')
  for (const [a, b] of [[5, 4], [5, 6], [1, 5]]) {
    const task = { a, b, tones: ['red', 'blue'], shapes: ['', ''] }
    for (const values of [[a, b], [b, a]]) {
      for (const en of [true, false]) {
        const render = (paired) =>
          renderToStaticMarkup(createElement(BlockBaskets, { task, values, en, paired }))
        assert.doesNotMatch(render(false), /blockPairLine|unpairedBlock/)
        const rows = [...render(true).matchAll(/<div class="blockPairRow"(.*?)<\/div>/g)]
        assert.equal(rows.length, Math.max(a, b))
        for (const [i, [, row]] of rows.entries()) {
          const blocks = values.filter((n) => i < n)
          const labels = blocks.map((n) => blockName(task, Number(n === b), en) + ' · ' + (i + 1))
          assert.deepEqual([...row.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]), labels)
          if (blocks.length === 2) {
            assert.equal(row.match(/class="blockPairLine"/g)?.length, 1)
            assert.doesNotMatch(row, /unpairedBlock/)
          } else {
            assert.doesNotMatch(row, /blockPairLine/)
            assert.match(row, /unpairedBlock/)
            assert.match(row, en ? /aria-label="Extra"/ : /aria-label="多出来的"/)
            assert.match(row, values[0] > values[1] ? /←/ : /→/)
          }
        }
      }
    }
  }
})
