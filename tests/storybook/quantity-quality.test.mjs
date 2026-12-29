import test from 'node:test'
import assert from 'node:assert/strict'
import { validateTeaching } from '../../server/activity.mjs'
import { sampleLesson } from '../../web/src/discoveries.js'

function validate(stage, question, labels, answer = 0) {
  const en = !/\p{Script=Han}/u.test(question)
  const { lines, tasks, coach } = sampleLesson('moon', en, false)
  // Deliberately supply numbers elsewhere. A child on the independent step
  // cannot use the opening, the hints or the solution as question data.
  lines[0] = en ? 'There are 3 dinosaurs and 2 eggs.' : '这里有3只恐龙和2枚恐龙蛋。'
  const task = {
    ...tasks[1],
    options: labels,
    answer,
    hint: lines[0],
    feedback: lines[0],
  }
  if (stage === 'guess') {
    coach.question = question
    coach.ideas = coach.ideas.map((idea, i) => ({ ...idea, label: labels[i] }))
  } else if (stage === 'support') coach.support = { line: question, task }
  else {
    tasks[stage] = task
    lines[stage + 1] = question
  }
  validateTeaching(lines, tasks, coach, en)
}

test('comparisons need two identifiable quantities in the same graded question', () => {
  for (const step of [0, 1, 'support']) {
    for (const line of [
      '恐龙和恐龙蛋，哪个更多？',
      '恐龙多还是恐龙蛋多？',
      '看图，哪一种少一些？',
      '这里有三只恐龙和一些恐龙蛋，谁更多？',
      '这里有三只恐龙和三枚恐龙蛋，谁更多？',
      '有3只恐龙和2颗星星，哪种更多？',
      '有3只恐龙和2只恐龙，哪种更多？',
      '有3只恐龙和2枚恐龙蛋，哪种更少？',
    ])
      assert.throws(() => validate(step, line, ['恐龙', '恐龙蛋']), { status: 400 }, line)
    for (const line of [
      'Which are there more of, dinosaurs or dinosaur eggs?',
      'Are there more dinosaurs or dinosaur eggs?',
      'Which group has fewer?',
      'There are 3 dinosaurs. Are there more dinosaurs or dinosaur eggs?',
      'You see 3 dinosaurs and 2 stars. Which group has more?',
      'Three dinosaurs and two dinosaur eggs. Which group has fewer?',
    ])
      assert.throws(() => validate(step, line, ['Dinosaurs', 'Dinosaur eggs']), { status: 400 }, line)
    assert.doesNotThrow(() => validate(step, '3只恐龙和2枚恐龙蛋，谁更多？', ['恐龙蛋', '恐龙'], 1))
    assert.doesNotThrow(() => validate(step, '两枚恐龙蛋和三只恐龙，哪种更少？', ['恐龙蛋', '恐龙']))
    assert.doesNotThrow(() =>
      validate(step, 'Two eggs and three dinosaurs. Which group has fewer?', ['Dinosaurs', 'Eggs'], 1),
    )
  }
})

test('questions about a total take distinct numbers, not competing colors or partial counts', () => {
  for (const step of ['guess', 1, 'support']) {
    const cn = '有2块红积木和1块蓝积木，一共有几块？'
    const en = 'Two red blocks and one blue block. How many in all?'
    for (const wrong of [
      ['红色', '蓝色'],
      ['2块红积木', '1块蓝积木'],
      ['3块', '三块'],
      ['1块', '2块'],
    ])
      assert.throws(() => validate(step, cn, wrong), { status: 400 })
    assert.throws(() => validate(step, en, ['Red', 'Blue']), { status: 400 })
    assert.doesNotThrow(() => validate(step, cn, ['两块', '三块'], 1))
    assert.doesNotThrow(() => validate(step, en, ['Two blocks', 'Three blocks'], 1))
  }
  assert.throws(() => validate(1, 'How many blocks in all?', ['Two blocks', 'Three blocks']), { status: 400 })
  assert.throws(() => validate(1, '图里有几只恐龙？', ['两只', '三只']), { status: 400 })
  assert.throws(() => validate(1, '4 baskets with 2 eggs each. How many eggs in all?', ['6', '8']), {
    status: 400,
  })
  assert.throws(() => validate('guess', 'After the first share, are any left?', ['Yes', 'No']), {
    status: 400,
  })
})

test('fixed boards and science observations do not require invented quantities', () => {
  for (const en of [true, false]) {
    for (const id of ['paint', 'moon', 'seed', 'share-7-strawberry-3', 'shadow']) {
      const b = sampleLesson(id, en, false)
      assert.doesNotThrow(() => validateTeaching(b.lines, b.tasks, b.coach, en))
    }
  }
  assert.doesNotThrow(() => validate(1, 'Which shows more of the lit side?', ['Full Moon', 'Crescent']))
  assert.doesNotThrow(() => validate(1, '哪个月相能看到更多亮面？', ['满月', '弯月']))
})
