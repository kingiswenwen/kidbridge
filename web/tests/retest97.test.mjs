import test from 'node:test'
import assert from 'node:assert/strict'
import { correctConclusions } from '../src/coachSteps.js'
import { verifiedSharing } from '../../server/taskBrief.mjs'
import { sampleLesson, shareId, items } from '../src/discoveries.js'
import { validTask } from '../src/guide.js'
import { distinctSupport } from '../src/consolidation.js'
import { validateTeaching } from '../../server/activity.mjs'

test('support uses a single full round plus a remainder across public and checked boards', () => {
  for (const en of [true, false])
    for (const older of [true, false])
      for (const object of items)
        for (const shares of [2, 3, 4])
          for (let target = shares; target <= 10; target++) {
            const b = sampleLesson(shareId(target, object, shares), en, older)
            const checked = verifiedSharing(b, { target, shares, object }, en)
            validateTeaching(checked.lines, checked.tasks, checked.coach, en)
            for (const lesson of [checked, b]) {
              const { task, line } = lesson.coach.support
              assert(validTask(task))
              assert(distinctSupport(lesson))
              assert.equal(Math.floor(task.target / task.shares), 1)
              assert(task.target % task.shares > 0)
              assert(task.target <= 5)
              assert(line.includes(String(task.target)))
              assert(line.includes(String(task.shares)))
              if (target === 8 && shares === 3) assert.deepEqual([task.target, task.shares], [5, 3])
            }
          }
})
test('recap only contains solved boards, deduplicates and rejects the first mistaken split', () => {
  const b = verifiedSharing(
    { lines: [], coach: {}, older: true },
    { target: 8, shares: 3, object: 'banana' },
    false,
  )
  const first = { task: b.tasks[0], value: [2, 2, 2] }
  const second = { task: b.tasks[1], value: [3, 3, 3] }
  const t = (zh) => zh
  assert.deepEqual(correctConclusions(null, t), [])
  assert.deepEqual(correctConclusions({ ...first, value: [3, 2, 2] }, t), [])
  assert.equal(correctConclusions({ ...first, second: first }, t).length, 1)
  const lines = correctConclusions({ ...first, second }, t)
  assert.equal(lines.length, 2)
  assert.match(lines[0], /8 根香蕉.*3 人.*2 根香蕉.*剩 2 根香蕉/)
  assert.match(lines[1], /9 根香蕉.*3 人.*3 根香蕉.*正好分完/)
})
