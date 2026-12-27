import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cardPage, scramble, shuffled, orderedPick, matchPick, solution } from '../src/gameRules.js'
import { validateTask } from '../../server/activity.mjs'
test('reordering keeps each object unique and never starts solved', () => {
  for (const spin of [0, 0.1, 0.32, 0.65, 0.9, 0.999]) {
    const ids = [0, 1, 2]
    const row = scramble(ids, () => spin)
    assert.notDeepEqual(row, ids)
    assert.deepEqual(row.slice().sort(), ids)
    assert.deepEqual(shuffled(ids, () => spin).sort(), ids)
  }
})
test('pairing refuses mismatches and repeated taps, order cannot skip steps', () => {
  let row = []
  assert.equal(matchPick(row, null, 0), row)
  assert.equal(matchPick(row, 1, 0), row)
  row = matchPick(row, 1, 1)
  assert.equal(matchPick(row, 1, 1), row)
  assert.equal(orderedPick([], 1).length, 0)
  assert.deepEqual(orderedPick(orderedPick([], 0), 0), [0])
  assert.deepEqual(orderedPick([0, 1], 2), [0, 1, 2])
})
test('model output is constrained and solutions are not screen positions', () => {
  const base = { feedback: '答对了', hint: '再试一次', options: ['苹果', '香蕉', '西瓜'] }
  assert.equal(solution(validateTask({ ...base, kind: 'choice', answer: 2 })), '西瓜')
  assert.equal(solution(validateTask({ ...base, kind: 'count', amount: 4, object: 'egg' })), '4')
  assert.equal(solution(validateTask({ ...base, kind: 'order' })), '苹果 → 香蕉 → 西瓜')
  assert.match(
    solution(validateTask({ ...base, kind: 'pair', matches: ['apple', 'banana', 'melon'] })),
    /香蕉 · banana/,
  )
  for (const patch of [
    { kind: 'script' },
    { kind: 'count', amount: 99, object: 'egg' },
    { kind: 'count', amount: 3, object: 'https://example.com' },
    { kind: 'order', options: ['a', 'a', 'b'] },
    { kind: 'choice', answer: 3 },
    { kind: 'pair', matches: ['a', 'b'] },
  ])
    assert.throws(() => validateTask({ ...base, ...patch }))
})
test('AI quantity games check object IDs, age-specific caps and position-independent answers', () => {
  const base = { feedback: '摆好啦', hint: '一次移动一个', object: 'book' }
  const build = { ...base, kind: 'build', amount: 7 }
  const compare = { ...base, kind: 'compare', a: 2, b: 5, direction: 'fewer' }
  assert.throws(() => validateTask(build))
  assert.equal(solution(validateTask(build, '5-6')), '7')
  assert.equal(solution(validateTask(compare)), '2')
  assert.equal(solution(validateTask({ ...compare, a: 5, b: 2 })), '2')
  assert.equal(solution(validateTask({ ...compare, direction: 'more' })), '5')
  for (const patch of [{ a: 0 }, { b: 6 }, { b: 2 }, { a: 3.4 }, { direction: 'up' }, { object: 'no-image' }])
    assert.throws(() => validateTask({ ...compare, ...patch }))
  for (const amount of [0, 1, 3.5, 10, 11]) assert.throws(() => validateTask({ ...build, amount }, '5-6'))
})

test('each boot has one unique matching pattern, then counts within the selected range', async () => {
  const { bootRound } = await import('../src/gameRules.js')
  for (const older of [false, true])
    for (let i = 0; i < 40; i++) {
      const round = bootRound(older, i)
      assert.equal(round.total, 2 * round.left.length)
      assert(round.total <= (older ? 10 : 5))
      assert.equal(new Set(round.left).size, round.left.length)
      assert.equal(new Set(round.answers).size, 3)
      assert(round.answers.includes(round.total))
      assert(round.answers.every((n) => n >= 1 && n <= (older ? 10 : 5)))
      round.choices.forEach((options, j) => {
        assert.equal(new Set(options).size, 3)
        assert(options.includes(round.left[j]))
      })
    }
})

test('fruit picnic finishes at 4/4 and cannot silently wrap to the first card', () => {
  const turn = (state, type, index) => cardPage(state, { type, index }, 4, true)
  const initial = { mode: 'cards', index: 0 }
  let state = turn(initial, 'previous')
  assert.equal(state, initial)
  for (let i = 1; i <= 3; i++) {
    state = turn(state, 'next')
    assert.deepEqual(state, { mode: 'cards', index: i })
  }
  state = turn(state, 'next')
  assert.deepEqual(state, { mode: 'complete', index: 3 })
  assert.equal(turn(state, 'next'), state)
  assert.equal(turn(state, 'previous'), state)
  assert.equal(turn(state, 'review', 4), state)
  for (let i = 0; i < 4; i++) {
    const review = turn(state, 'review', i)
    assert.deepEqual(review, { mode: 'review', index: i })
    assert.equal(turn(review, 'next'), review)
    assert.deepEqual(turn(review, 'return'), state)
  }
  assert.deepEqual(turn(state, 'replay'), initial)
})
test('card completion follows the set size and leaves non-themed pagers circular', () => {
  for (const size of [1, 2, 4, 6, 32]) {
    const start = { mode: 'cards', index: 0 }
    const last = { mode: 'cards', index: size - 1 }
    assert.equal(cardPage(last, { type: 'next' }, size, true).mode, 'complete')
    assert.deepEqual(cardPage(last, { type: 'next' }, size, false), start)
    assert.deepEqual(cardPage(start, { type: 'previous' }, size, false), last)
  }
})
