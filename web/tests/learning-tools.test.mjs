import test from 'node:test'
import assert from 'node:assert/strict'
import {
  numberState,
  tapCell,
  stepCell,
  journeyTime,
  shiftHour,
  subtractionRetry,
} from '../src/learningTools.js'
import { clockAngles } from '../../server/taskBrief.mjs'

test('removing an egg changes exactly that cell, and tapping the same cell restores it', () => {
  const spec = { type: 'subtraction', a: 16, b: 8 }
  const start = numberState(spec, 7)
  const one = tapCell(spec, start, 0)
  assert.equal(one.jumps, 8)
  assert.equal(one.cells[0], false)
  assert.equal(one.cells[8], true)
  assert.equal(one.cells.filter(Boolean).length, 8)
  assert.deepEqual(tapCell(spec, one, 0), start)
  assert.equal(tapCell(spec, one, 16), one)
})
test('ten-frame controls stay consistent for every reachable amount and fixed cells cannot move', () => {
  for (const type of ['addition', 'subtraction']) {
    for (let a = 1; a <= 20; a++) {
      const spec = { type, a, b: Math.min(a, 20 - a) }
      const capacity = numberState(spec).cells.length
      const max = type === 'subtraction' ? a : capacity - a
      function verify(state) {
        const count = state.cells.filter(Boolean).length
        assert.equal(count, type === 'subtraction' ? a - state.jumps : a + state.jumps)
        assert(state.jumps >= 0 && state.jumps <= max)
      }
      for (let n = 0; n <= max; n++) {
        const initial = numberState(spec, n)
        for (let i = 0; i < capacity; i++) {
          const changed = tapCell(spec, initial, i)
          if (type === 'addition' && i < a) assert.equal(changed, initial)
          else assert.notEqual(changed.cells[i], initial.cells[i])
          verify(changed)
          assert.deepEqual(tapCell(spec, changed, i), initial)
          verify(stepCell(spec, changed, 1))
          verify(stepCell(spec, changed, -1))
        }
      }
    }
  }
})
test('a journey is one continuous hour, including half past and the transition through twelve', () => {
  for (let h = 1; h <= 12; h++) {
    const base = clockAngles(h, 0).short
    for (let n = 0; n <= 60; n++) {
      const { hour, minute } = journeyTime(h, n)
      assert.equal(clockAngles(hour, minute).short, (base + n / 2) % 360)
      assert.equal(minute, n % 60)
    }
  }
  assert.equal(journeyTime(12, 30).label, '12:30')
  assert.equal(journeyTime(12, 60).label, '1:00')
  assert.equal(journeyTime(11, 60).label, '12:00')
  assert.equal(journeyTime(5, 5).label, '5:05')
  assert.equal(shiftHour(1, -1), 12)
  assert.throws(() => journeyTime(5, 61))
})

test('wrong subtraction checks keep the value and give a correction on the new tool', () => {
  const board = { type: 'subtraction', a: 16, b: 8 }
  const high = subtractionRetry(board, 7, false, false, false)
  assert(high.frame)
  assert.match(high.message, /剩 9 个.*拿走了 7 个.*少拿了 1 个.*十格框.*再点 1 个/)
  const low = subtractionRetry(board, 10, true, true, false)
  assert(low.frame)
  assert.match(low.message, /剩 6 个.*多拿了 2 个.*2 个虚线格放回/)
  for (const [jumps, direction] of [
    [7, '左'],
    [9, '右'],
  ]) {
    const line = subtractionRetry(board, jumps, true, false, false)
    assert(!line.frame)
    assert(line.message.includes('从 ' + (16 - jumps) + ' 出发，在数轴上向' + direction + '走 1 步'))
  }
  assert.match(subtractionRetry(board, 9, true, false, true).message, /7 left.*1 step right/)
})
