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
  const { BlockBaskets, tapBlock, joinBlocks, blockQuestion } = await vite.ssrLoadModule('/src/BlockBoard.jsx')
  await t.test('the question keeps the setting, shapes and direction without giving either count', () => {
    const task = { a: 2, b: 1, tones: ['red', 'blue'], shapes: ['round', 'square'] }
    const zh = '在火车站，2 块红色圆形积木和 1 块蓝色方形积木。比一比，哪种积木更少？'
    const en = 'At the train station, 2 red round blocks and 1 blue square block. Compare them. Which group has fewer blocks?'
    assert.equal(blockQuestion(task, zh, false), '在火车站，数一数红色圆形积木和蓝色方形积木，哪种积木更少？')
    assert.equal(
      blockQuestion(task, en, true),
      'At the train station, count the red round blocks and the blue square blocks. Which group has fewer blocks?',
    )
  })
  await t.test('dragging works from either side and never completes a stale tap or a missed drop', () => {
    const left = (index) => ({ side: 0, index })
    const right = (index) => ({ side: 1, index })
    const selected = { pairs: [], pick: left(1), extras: [] }
    assert.equal(joinBlocks(selected, left(0), null, 3), selected)
    assert.equal(joinBlocks(selected, left(0), left(1), 3), selected)
    const first = joinBlocks(selected, right(0), left(2), 3)
    assert.deepEqual(first, { pairs: [[2, 0]], extras: [] })
    assert.equal(joinBlocks(first, left(2), right(1), 3), first)
    assert.equal(joinBlocks(first, left(1), right(0), 3), first)
    const second = joinBlocks(first, left(0), right(2), 3)
    const done = tapBlock(tapBlock(second, 1, 1, 3), 0, 1, 3)
    assert.deepEqual(done.pairs, [[2, 0], [0, 2], [1, 1]])
    assert.equal(joinBlocks(done, right(3), left(3), 3), done)
  })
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
        assert.doesNotMatch(initial, / · \d/)
        assertChoices(initial, false)

        const open = render()
        assertChoices(open, true)
        assert.match(open, en ? /Drag across/ : /拖到另一边/)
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
        const won = render(true, true)
        assertChoices(won, true)
        for (const [index, n] of [a, b].entries()) {
          assert.ok(won.includes('<span>' + blockName(task, index, en) + ' · ' + n + '</span>'))
        }
      }
    }
  }
})
