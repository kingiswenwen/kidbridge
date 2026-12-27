import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampleLesson } from '../src/discoveries.js'
import { moonTest } from '../src/consolidation.js'
import { activityCount, forAge, validTask } from '../src/guide.js'
import { catalogs, slides } from '../src/materials.js'
import { distributor, roleLine, shareReview } from '../src/shareReview.js'
import { friendName, recipient, sharingHint, fairRound } from '../src/coachSteps.js'

test('Moon combines the phase target and lamp choice on both learning paths', () => {
  for (const en of [false, true])
    for (const older of [false, true]) {
      const b = sampleLesson('moon', en, older)
      const before = JSON.stringify(b)
      for (const guided of [false, true]) {
        const probe = moonTest(b, guided)
        assert(validTask(probe.task))
        assert.equal(probe.task.lab, 'moon')
        assert.notEqual(probe.task.target, b.tasks[0].target)
        assert.equal(b.tasks[1].kind, 'choice')
        if (guided) assert.equal(probe, b.coach.support)
      }
      assert.equal(JSON.stringify(b), before)
      assert.equal(moonTest({ ...b, sample: false }, true), null)
      assert.equal(moonTest(sampleLesson('paint', en, older), false), null)
    }
})
test('the distributor has no plate and the hints name only the recipients', () => {
  for (const en of [true, false]) {
    const t = (zh, english) => (en ? english : zh)
    const task = { lab: 'share', object: 'banana', shares: 3, target: 8 }
    const giver = distributor({
      en,
      tasks: [task],
      topic: t('小兔子在森林水果店分香蕉', 'Bunny shares bananas at the forest fruit shop'),
    })
    assert.equal(giver, t('小兔子', 'Bunny'))
    assert.match(roleLine(giver, 3, en), en ? /3 friends.*no plate/ : /3 位朋友.*不拿盘子/)
    const board = { ...task, giver }
    const names = Array.from({ length: 3 }, (_, i) => friendName(i, t, board))
    assert.deepEqual(names, en ? ['Kitten', 'Duck', 'Calf'] : ['小猫', '小鸭', '小牛'])
    assert(sharingHint(board, [3, 2, 2], t).includes(names[0]))
    assert(fairRound(board, [3, 2, 2], t).label.includes(names[0]))
    for (const host of ['Kitten', '小猫', 'Bunny', 'Panda', 'Duck']) {
      const people = [0, 1, 2, 3].map((i) => recipient(i, { giver: host }))
      assert.equal(new Set(people.map((person) => person[2])).size, 4)
      assert(!people.flat().includes(host))
    }
  }
})
test('spoken review clue compares actual boards only, including after a skip', () => {
  const result = (target, n) => ({
    task: { lab: 'share', object: 'banana', shares: 3, target },
    value: [n, n, n],
  })
  for (const en of [true, false]) {
    const a = result(8, 2)
    const b = result(9, 3)
    const review = shareReview({ ...a, second: b }, en)
    assert.match(review.clue, en ? /8 bananas.*9 bananas/ : /8 根香蕉.*9 根香蕉/)
    assert.equal(review.boards.length, 2)
    assert(!shareReview(a, en).clue.includes('9'))
    assert(!shareReview(b, en).clue.includes('8'))
  }
})
test('counts use the same activities as the four subject lists for every age', () => {
  for (const age of [0, 3, 4, 5, 6])
    for (const list of [...Object.values(catalogs), slides]) {
      const n = forAge(list, age).length
      for (const en of [true, false])
        assert.deepEqual(
          activityCount(list, age, en).match(/\d+/g).map(Number),
          age ? [n, list.length] : [list.length],
        )
    }
})
