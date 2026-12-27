import test from 'node:test'
import assert from 'node:assert/strict'
import { pageQueue } from '../src/pageQueue.js'
import { consolidation } from '../src/consolidation.js'
import { sampleLesson } from '../src/discoveries.js'
import { validTask } from '../src/guide.js'
import { verifiedSharing } from '../../server/taskBrief.mjs'
import { setImmediate as tick } from 'node:timers/promises'

test('slow next page does not block the end, and only three background reads start', async () => {
  const calls = []
  const jobs = new Map()
  const preload = pageQueue(
    (url) =>
      new Promise((resolve) => {
        calls.push(url)
        jobs.set(url, resolve)
      }),
  )
  const urls = ['a', 'b', 'c', 'd', 'e', 'f']
  const stop = preload(urls, 0, false)
  assert.deepEqual(calls, ['b', 'f', 'c'])
  jobs.get('c')()
  await tick()
  assert.equal(calls.at(-1), 'd')
  jobs.get('d')()
  await tick()
  assert.equal(calls.at(-1), 'e')
  stop()
  for (const release of jobs.values()) release()
  await tick()
  assert.equal(calls.length, 5)
})
test('metered links only fetch the neighbour, leaving cancels pending book work', async () => {
  const calls = []
  const preload = pageQueue(async (url) => calls.push(url))
  const book = ['a', 'b', 'c', 'd', 'e', 'f']
  preload(book, 1, true)
  await tick()
  assert.deepEqual(calls, ['c'])
  preload(book, 0, false)()
  await tick()
  assert.equal(calls.length, 4)
})
test('verified AI division advances directly to a new split with a different remainder', () => {
  for (const en of [false, true])
    for (const older of [false, true])
      for (let shares = 2; shares <= 4; shares++)
        for (let target = shares; target <= 10; target++) {
          const b = verifiedSharing(
            { en, older, coach: {}, lines: [] },
            { target, shares, object: 'banana' },
            en,
          )
          const before = JSON.stringify(b)
          const task = b.tasks[1],
            line = b.lines[2]
          assert.equal(consolidation(b, false), null)
          assert(validTask(task))
          assert.equal(task.shares, shares)
          assert.notEqual(task.target % shares, target % shares)
          assert.equal(task.object, 'banana')
          assert(line.includes(String(task.target)))
          assert(
            task.feedback.includes(
              shares +
                ' × ' +
                Math.floor(task.target / shares) +
                ' + ' +
                (task.target % shares) +
                ' = ' +
                task.target,
            ),
          )
          assert(validTask(consolidation(b, true).task))
          assert.equal(JSON.stringify(b), before)
        }
})
test('guided activities preview valid hands-on follow-ups in both languages', () => {
  for (const en of [false, true])
    for (const older of [false, true])
      for (const slug of ['moon', 'seed', 'shadow', 'paint', 'share-5-apple', 'share-8-banana-3']) {
        const b = sampleLesson(slug, en, older)
        for (const support of [false, true]) {
          const extra = consolidation(b, support)
          if (extra) {
            assert(validTask(extra.task))
            assert.equal(/[一-龥]/.test(extra.line), !en)
          }
          if (b.tasks[1].kind === 'choice' && !support) assert(extra, slug)
        }
      }
})
