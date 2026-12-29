import test from 'node:test'
import assert from 'node:assert/strict'
import { practicePrompt, inSetting, interestOptions } from '../src/practiceSetting.js'
import { motifs, workshopFor, arithmeticResult, workshopTopic } from '../../server/taskBrief.mjs'
import { practiceWorkshop } from '../src/learning.js'
import { parseRoute } from '../src/guide.js'
import { resumeAfterLogin } from '../src/access.js'

test('interest applies to the checked local problem, including the new hour and subtraction across ten', () => {
  const math = practiceWorkshop({ workshop: workshopFor('16−8') })
  assert.equal(arithmeticResult(math), 7)
  assert.match(practicePrompt(math, 'dinosaur', false), /恐龙.*15.*8.*15 − 8/)
  const clock = practiceWorkshop({ workshop: workshopFor('5:30') })
  assert.match(practicePrompt(clock, 'train', true), /train.*6:30/)
  for (const row of interestOptions(false)) {
    for (const en of [true, false]) {
      const label = motifs[row.id][+en]
      const shared = inSetting(row.id, en, en ? 'Share 8 bananas.' : '分 8 根香蕉。')
      assert.ok(shared.toLowerCase().includes(label))
      assert.equal(inSetting(row.id, en, shared), shared)
      for (const q of [math, clock, workshopFor('5+2')]) {
        assert.ok(practicePrompt(q, row.id, en).toLowerCase().includes(label))
        assert.equal(practicePrompt(q, '', en, workshopTopic(q, en)), workshopTopic(q, en))
      }
    }
  }
  assert.throws(() => practicePrompt({ type: 'clock', h: 16, m: 20 }, 'train', true))
})
test('translated interest labels are unique, keep original keys and reject duplicate display names', () => {
  assert.deepEqual(
    interestOptions(true).map((row) => row.label),
    ['Trains', 'Rocket', 'Dinosaur', 'Ocean', 'Forest'],
  )
  const duplicate = { ...motifs, extra: [' 火车 ', 'TRAINS', '🛤️'] }
  for (const en of [true, false]) {
    const rows = interestOptions(en, duplicate)
    assert.deepEqual(
      rows.map((r) => r.id),
      Object.keys(motifs),
    )
    assert.equal(rows.filter((r) => r.label === (en ? 'Trains' : '火车')).length, 1)
  }
})
test('new parent routes preserve existing preview and review links', () => {
  for (const [next, old] of [
    ['parent-preview', 'trial'],
    ['lesson-review', 'preview'],
  ]) {
    assert.deepEqual(parseRoute('#' + next + '/example'), parseRoute('#' + old + '/example'))
    assert.ok(resumeAfterLogin('#' + next + '/example'))
  }
})

import { classroomLesson, classroomTargets } from '../src/practiceSetting.js'
import { workshopLesson } from '../../server/taskBrief.mjs'
import { nextScene } from '../src/experimentRules.js'
import { consolidation } from '../src/consolidation.js'
import { practiceBoard } from '../src/practiceBoard.js'

test('workshop openings invite a preference without changing the two choices or grading', () => {
  for (const en of [false, true]) {
    for (const query of ['5:30', '16−8', '7+4']) {
      const source = {
        ...workshopLesson(workshopFor(query), en, { cover: { focus: 'star' } }),
        en,
      }
      const lesson = classroomLesson(source)
      assert.match(lesson.coach.question, en ? /Either hand|no wrong choice/ : /都可以|不分对错/)
      assert.deepEqual(lesson.coach.ideas, source.coach.ideas)
      assert.deepEqual(lesson.tasks, source.tasks)
    }
  }
})

test('outline, parent check and independent challenge agree even when a saved caption is stale', () => {
  for (const [query, motif, en, targets, after] of [
    ['5:30', 'train', true, ['5:30', '5:00', '7:30'], '6:30'],
    ['6:30', 'train', true, ['6:30', '6:00', '8:30'], '7:30'],
    ['11:00', 'train', true, ['11:00', '11:30', '1:00'], '12:00'],
    ['16−8', 'dinosaur', false, ['16 − 8', '16 − 6', '17 − 8'], '15 − 8'],
    ['15−8', 'dinosaur', false, ['15 − 8', '15 − 5', '16 − 8'], '14 − 8'],
  ]) {
    const board = workshopFor(query)
    const source = {
      ...workshopLesson(board, en, {
        title: 'Clock',
        opening: 'Story',
        reflection: 'How?',
        home: 'Talk',
        cover: { focus: 'train' },
      }),
      en,
      motif,
    }
    source.lines[2] = 'Incorrect old task 4:30'
    source.coach.support.line = 'Old practice 6:30'
    const raw = JSON.stringify(source)
    const lesson = classroomLesson(source)
    assert.deepEqual(classroomTargets(lesson), targets)
    assert.equal(lesson.lines[0], source.lines[0])
    assert.ok(lesson.lines[3].endsWith(source.lines[3]))
    assert.match(lesson.lines[3], en ? /train/i : /恐龙/)
    const direct = nextScene(lesson, 1, false, false)
    for (const parent of [true, false]) {
      const guided = consolidation(lesson, true, parent)
      assert.equal(guided.line, direct.line)
      assert.deepEqual(guided.task, direct.task)
      const steps = [nextScene(lesson, 0, false, false), practiceBoard(lesson), guided]
      steps.forEach(({ task, line }, i) => {
        assert.ok(line.includes(targets[i]))
        assert.match(line, en ? /train/i : /恐龙/)
        assert.ok(!line.includes(after))
        if (en) assert.equal(task.options[task.answer], targets[i])
        else assert.equal(+task.options[task.answer], arithmeticResult(task.workshop))
      })
    }
    assert.ok(workshopTopic(practiceWorkshop({ workshop: board }), en).includes(after))
    assert.equal(JSON.stringify(source), raw)
  }
})
test('parent check links and saved profiles remain compatible', () => {
  assert.deepEqual(parseRoute('#parent-check/example'), parseRoute('#parent-preview/example'))
  assert.ok(resumeAfterLogin('#parent-check/example'))
  const source = { tasks: [{ lab: 'share' }] }
  assert.equal(classroomLesson(source), source)
})

test('space lessons keep their objects and comparison question through all three checked stages', () => {
  for (const topic of [
    'My 6-year-old loves space. Is 4:30 or 5:00 later, and where is the minute hand at half past?',
    '13 - 6 stars',
  ]) {
    const spec = workshopFor(topic)
    const source = {
      ...workshopLesson(spec, true, {
        opening: 'The space station needs help.',
        reflection: 'How did you check?',
        cover: { focus: 'star' },
      }),
      motif: 'train',
      custom: 'trains and telling time',
      topic,
      en: true,
    }
    const b = classroomLesson(source)
    assert.equal(b.motif, 'space')
    for (const line of [b.lines[1], b.lines[2], b.lines[3], b.coach.support.line]) {
      assert.match(line, /space station/i)
      assert.doesNotMatch(line, /trains?|ticket/i)
    }
    if (spec.type === 'clock') {
      assert.match(b.lines[2], /which is later.*5:00.*4:30/i)
      assert.doesNotMatch(b.lines[2], /set the clock to 5:00/i)
      assert.deepEqual(classroomTargets(b), ['4:30', '4:00', '5:00'])
    } else {
      assert.match(b.lines[1], /13 stars.*6.*13 − 6/)
      assert.match(b.lines[2], /14 stars.*6.*14 − 6/)
    }
  }
  assert.equal(inSetting('dinosaur', false, '小猫的拼音卡'), '小猫的拼音卡')
  assert.equal(inSetting('train', true, 'Kitten sounds'), 'Kitten sounds')
})
