import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import {
  numberState,
  tapCell,
  stepCell,
  journeyTime,
  shiftHour,
  subtractionRetry,
} from '../src/learningTools.js'
import { clockAngles, workshopFor, workshopLesson } from '../../server/taskBrief.mjs'
import { classroomLesson } from '../src/practiceSetting.js'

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

test('13 minus 6 switches tools once and corrects the actual gap in English', () => {
  const board = { type: 'subtraction', a: 13, b: 6 }
  const frame = subtractionRetry(board, 4, false, false, true)
  assert(frame.frame)
  assert.match(frame.message, /9 left.*4 instead of 6.*Take away 2 more.*ten-frame/)
  const again = subtractionRetry(board, 7, frame.frame, true, true)
  assert(again.frame)
  assert.match(again.message, /6 left.*7 instead of 6.*1 dashed space/)
  const line = subtractionRetry(board, 4, true, false, true)
  assert(!line.frame)
  assert.match(line.message, /9 left.*From 9, move 2 steps left on the number line/)
})

for (const mode of ['domestic', 'international']) {
  test(
    mode + ' keeps the chosen subtraction tool and only uses a train timeline for train lessons',
    async (t) => {
      const vite = await createServer({
        mode,
        root: fileURLToPath(new URL('..', import.meta.url)),
        configFile: false,
        server: { middlewareMode: true, hmr: false, watch: null },
        optimizeDeps: { noDiscovery: true },
        plugins: [
          {
            name: 'omit-browser-narration',
            load(id) {
              if (id.endsWith('/Voice.jsx'))
                return 'export const Voice = () => null, useLessonFeedback = () => () => {}'
            },
          },
        ],
      })
      t.after(() => vite.close())
      const { Workshop } = await vite.ssrLoadModule('/src/Workshop.jsx')
      for (const en of [false, true]) {
        const render = (workshop, props) =>
          renderToStaticMarkup(
            createElement(Workshop, {
              task: { workshop },
              line: en ? 'Try it.' : '试一试。',
              t: (zh, english) => (en ? english : zh),
              en,
              ...props,
            }),
          )
        const subtraction = { type: 'subtraction', a: 13, b: 6 }
        const frame = render(subtraction, { interest: 'space', startWithFrame: true })
        assert.match(frame, /data-tool="frame"/)
        assert.equal(frame.match(/⭐/gu).length, 13)
        assert.match(render(subtraction, {}), /data-tool="line"/)
        const clock = { type: 'clock', h: 3, m: 30 }
        for (const interest of ['', 'space', 'train']) {
          const timeline = render(clock, { interest, previouslyMissed: true })
          assert.match(timeline, /class="hourJourney"/)
          assert.match(timeline, /max="60"/)
          if (interest === 'train') assert.match(timeline, en ? /Train timeline/ : /火车行程条/)
          else assert.doesNotMatch(timeline, /train|火车/i)
        }
        const topic =
          'My 6-year-old loves space. Is 4:30 or 5:00 later, and where is the minute hand at half past?'
        const lesson = classroomLesson({
          ...workshopLesson(workshopFor(topic), en, { cover: { focus: 'star' } }),
          en,
          topic,
        })
        assert.equal(lesson.motif, 'space')
        const dial = (index, previouslyMissed) =>
          render(lesson.tasks[index].workshop, {
            interest: lesson.motif,
            task: lesson.tasks[index],
            line: lesson.lines[index + 1],
            previouslyMissed,
          })
        assert.doesNotMatch(dial(0, true), /4:30.*5:00/)
        assert.doesNotMatch(dial(1, false), /hourJourney|points to 6|指向 6/)
        const timeline = dial(1, true)
        assert.match(timeline, /4:30.*5:00.*30.*(minute hand points to 6|长分针指向 6)/)
        assert.doesNotMatch(timeline, /train|火车/i)
      }
    },
  )
}
