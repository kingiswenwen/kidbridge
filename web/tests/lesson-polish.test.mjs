import { test } from 'node:test'
import assert from 'node:assert/strict'
import { slides } from '../src/materials.js'
import { forAge, scienceFilters, scienceList, scienceTopics } from '../src/guide.js'
import { completionText, boardTitle, coachProgress } from '../src/lessons.js'
import { sharePrompt } from '../src/coachSteps.js'

test('topic filters exactly partition age-eligible science activities', () => {
  for (const age of [0, 3, 4, 5, 6]) {
    const all = forAge(slides, age)
    assert.deepEqual(scienceList(slides, age, 'all'), all)
    const partition = scienceTopics.slice(1).flatMap(([key]) => scienceList(slides, age, key))
    assert.deepEqual(partition.map((x) => x[0]).sort(), all.map((x) => x[0]).sort())
  }
  assert.deepEqual(scienceList(slides, 3, 'space'), [])
  assert.deepEqual(
    scienceList(slides, 5, 'space').map((x) => x[0]),
    ['phases', 'sun'],
  )
})
test('Explore hides empty topics in both languages and falls back to eligible cards when age changes', () => {
  const space = scienceFilters(slides, 6, 'space')
  assert.equal(space.topic, 'space')
  assert.deepEqual(
    space.items.map(([id]) => id),
    ['phases', 'sun'],
  )
  for (const age of [3, 4]) {
    const filtered = scienceFilters(slides, age, space.topic)
    assert.equal(filtered.topic, 'all')
    assert.deepEqual(filtered.items, forAge(slides, age))
    assert.deepEqual(
      filtered.topics.map(({ zh, en }) => [zh, en]),
      [
        ['全部科学', 'All science'],
        ['光与颜色', 'Light & color'],
        ['植物', 'Plants'],
      ],
    )
    assert.deepEqual(
      filtered.topics.map(({ items }) => items.length),
      age === 3 ? [2, 1, 1] : [3, 2, 1],
    )
  }
  for (const age of [0, 5, 6, 7]) {
    const { topics } = scienceFilters(slides, age, 'all')
    assert.deepEqual(
      topics.map(({ id }) => id),
      scienceTopics.map(([id]) => id),
    )
    assert(topics.every(({ items }) => items.length > 0))
  }
})
test('guided practice expands the route, all five screens are numbered and titles use current inventory', () => {
  const task = { lab: 'share', object: 'banana', target: 8, shares: 3 }
  assert.equal(boardTitle(task, true), '8 bananas')
  assert.equal(boardTitle({ ...task, initialEach: 1 }, false), '5 根香蕉')
  assert.equal(boardTitle({ ...task, target: 9 }, true), '9 bananas')
  for (const en of [false, true]) {
    const sequence = [0, 1, 2, 2, 3, 4].map((page, i) => coachProgress(page, en, true, i >= 3))
    assert.deepEqual(sequence.map((x) => x.active).slice(0, 5), [1, 2, 3, 4, 5])
    assert.equal(sequence[2].number, en ? 'Step 3 of 5' : '第 3/5 步')
    assert.equal(sequence[3].number, en ? 'Step 4 of 5' : '第 4/5 步')
    assert.equal(sequence[4].number, en ? 'Step 5 of 5' : '第 5/5 步')
    assert.equal(coachProgress(3, en).number, en ? 'Step 4 of 4' : '第 4/4 步')
    assert.equal(sequence[2].name, en ? 'Practice' : '分步练习')
    assert.equal(sequence[4].name, en ? 'Reflect' : '回顾')
    assert.equal(sequence[5].number, '')
    assert.equal(new Set(sequence.map((x) => x.number).filter(Boolean)).size, 5)
  }
})
test('ordinary sharing hints never print the solution or a worked board', () => {
  for (const en of [true, false]) {
    const t = (zh, english) => (en ? english : zh)
    for (const target of [8, 9]) {
      const task = { lab: 'share', target, object: 'banana', shares: 3 }
      for (const value of [
        [0, 0, 0],
        [1, 1, 1],
        [3, 2, 2],
        [4, 3, 2],
      ]) {
        const clues = [1, 2, 3].map((level) => sharePrompt(task, value, t, level))
        assert.equal(new Set(clues).size, 3)
        for (const clue of clues) assert.doesNotMatch(clue, /每人\s*[23]|[23] each|→|[×=]|分完了|none left/i)
      }
    }
  }
})
test('lesson completion distinguishes skipped tasks from finished and replayed tasks', () => {
  const result = { first: false, test: true }
  assert.match(completionText(result, true, true), /Parent check complete.*1 of 2.*skipped 1/)
  assert.match(completionText(result, false), /完成 1 项活动，跳过 1 项/)
  assert.match(completionText({ ...result, first: true }, true), /completed all 2 activities/)
  assert.match(completionText({ first: false, test: false }, false), /完成 0 项活动，跳过 2 项/)
})
