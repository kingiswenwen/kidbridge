import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  newAttempt,
  pathMessage,
  sharePraise,
  describeFirst,
  challengeIntro,
  markAttempt,
  pathReason,
  needsSupport,
  nextMove,
  shadowSize,
  shadowStops,
} from '../src/coachSteps.js'
import { sampleLesson, matchQuestion, items, shareId } from '../src/discoveries.js'
import { validLesson, validTask } from '../src/guide.js'
import { phaseType, blend, sharesMatch } from '../src/experimentRules.js'
import { createSpeaker } from '../src/speech.js'

const t = (a) => a
test('a self-correction, requested help, a demonstration, repeated tries and a skip have different consequences', () => {
  const fresh = newAttempt()
  const retry = markAttempt(fresh, { type: 'retry', observation: 'orange' })
  const changed = markAttempt(retry, { type: 'retry', observation: 'purple' })
  assert.equal(pathReason(fresh), 'independent')
  assert.equal(pathReason(retry), 'revised')
  assert.equal(needsSupport(pathReason(retry)), false)
  assert.equal(pathReason(changed), 'practice')
  assert.equal(changed.observation, 'orange')
  assert.equal(pathReason(markAttempt(fresh, { type: 'hint' })), 'hint')
  assert.equal(pathReason(markAttempt(retry, { type: 'demo' })), 'demo')
  assert.equal(pathReason(changed, true), 'skip')
  assert.equal(markAttempt(changed, { type: 'retry' }).misses, 2)
  for (const reason of ['hint', 'practice', 'skip', 'demo']) assert(needsSupport(reason))
  assert.deepEqual(fresh, newAttempt())
})

function* layouts(n, left, prefix = []) {
  if (!n) {
    yield prefix
    return
  }
  for (let i = 0; i <= left; i++) yield* layouts(n - 1, left - i, [...prefix, i])
}
test('one suggested plate move is always enabled, reversible and closer to a maximal fair share', () => {
  for (const k of [2, 3, 4])
    for (let n = k; n <= 10; n++) {
      const task = sampleLesson(shareId(n, items[n % items.length], k), false, true).tasks[0]
      const distance = (v) => v.reduce((total, p) => total + Math.abs(p - Math.floor(n / k)), 0)
      for (const plates of layouts(k, n)) {
        const sum = plates.reduce((a, b) => a + b, 0)
        const move = nextMove(task, Object.freeze(plates), t)
        if (sharesMatch(plates, n)) {
          assert.equal(move, null)
          continue
        }
        const [action, idx] = move.key.split('-')
        if (action === 'give') assert(sum < n)
        else {
          assert.equal(action, 'take')
          assert(plates[idx] > 0)
        }
        assert.equal(distance(move.value), distance(plates) - 1)
        assert.equal(move.value[idx] - plates[idx], action === 'take' ? -1 : 1)
        assert.equal(move.value.filter((v, i) => plates[i] !== v).length, 1)
      }
    }
  const task = sampleLesson('share-7-strawberry-3', false, false).tasks[0]
  assert.equal(nextMove(task, [7, 0, 0], t).key, 'take-0')
  assert.equal(nextMove(task, [6, 0, 0], t).key, 'give-1')
})

test('all light, lunar, seed and pigment states converge one legal move at a time', () => {
  const solve = (task, start, valid) => {
    let v = start
    for (let i = 0; i < 9; i++) {
      const before = JSON.stringify(v)
      const move = nextMove(task, v, t)
      assert.equal(JSON.stringify(v), before)
      if (!move) {
        assert(valid(v))
        return
      }
      assert(move.label.trim())
      v = move.value
    }
    assert.fail(JSON.stringify([task, start]))
  }
  for (const target of ['full', 'half', 'crescent'])
    for (let i = 0; i < 8; i++) solve({ lab: 'moon', target }, i, (v) => phaseType(v) === target)
  for (const target of ['big', 'small'])
    for (const [i, x] of shadowStops.entries()) {
      if (i) assert(shadowSize(i) < shadowSize(i - 1))
      assert.equal(shadowSize(i) * x, 8200)
      solve({ lab: 'shadow', target }, i, (v) => v === (target === 'big' ? 0 : 4))
    }
  for (const target of ['left', 'right'])
    for (const a of [false, true])
      for (const b of [false, true])
        for (let day = 0; day < 4; day++)
          solve(
            { lab: 'seed', target },
            { wet: [a, b], day },
            (r) => r.day >= 2 && r.wet[0] !== r.wet[1] && r.wet[0] === (target === 'left'),
          )
  const colors = ['red', 'yellow', 'blue']
  for (const target of ['green', 'purple', 'orange'])
    for (const pair of [
      [],
      ...colors.map((id) => [id]),
      ...colors.flatMap((a) => colors.filter((b) => b !== a).map((b) => [a, b])),
    ])
      solve({ lab: 'paint', target }, pair, (r) => blend(r) === target)
  for (const target of ['green', 'purple']) {
    const step = nextMove({ lab: 'paint', target, fixedBlue: true }, ['blue'], t)
    assert.notEqual(step.key, 'blue')
    assert.equal(blend(step.value), target)
  }
})
test('the shadow scene offers a visible question, a reversible support step, and fallback when speech is unavailable', () => {
  for (const en of [true, false])
    for (const older of [true, false]) {
      const b = sampleLesson('shadow', en, older)
      assert.equal(matchQuestion(b.topic), 'shadow')
      assert.ok(b.coach.question.length > 4)
      assert.equal(b.coach.support.task.oneAway, true)
      assert.equal(b.tasks[0].target, 'big')
      assert.equal(b.book, 'moon')
      assert.equal(b.tasks[1].kind, older ? 'experiment' : 'choice')
      assert.notEqual(b.coach.paths.practice.goal, b.coach.paths.challenge.goal)
      let errors = 0
      assert.equal(
        createSpeaker({}).speak(b.lines[0] + ' ' + b.coach.question, en, { onError: () => errors++ }),
        false,
      )
      assert.equal(errors, 1)
      assert(validLesson({ ...b, mode: 0, index: 0, art: [1, 2, 3, 4] }))
    }
  assert.equal(
    validTask({ kind: 'experiment', lab: 'shadow', target: 'wrong', hint: 'a', feedback: 'b' }),
    false,
  )
})
test('old lessons remain usable but corrupt routes, empty hints and mixed-up answer slots are rejected', () => {
  const b = { ...sampleLesson('shadow', false, false), mode: 0, index: 0, art: [1, 2, 3, 4] }
  const { paths, ...old } = b.coach
  assert(validLesson({ ...b, coach: old }))
  assert(!validLesson({ ...b, coach: { ...b.coach, paths: { practice: paths.practice } } }))
  assert(!validTask({ ...b.tasks[1], clues: ['选这个', ''] }))
  assert(!validTask({ ...b.tasks[1], clues: [''] }))
  assert(!validTask({ ...b.tasks[1], clues: ['', ''] }))
  assert(!validTask({ ...b.tasks[1], clues: ['', {}] }))
})

test('3-3-2 preview names and moves the same friend for each total', () => {
  for (const [target, key, name, after] of [
    [8, 'take-0', '团团', [2, 3, 2]],
    [9, 'give-2', '小鸭', [3, 3, 3]],
    [10, 'give-2', '小鸭', [3, 3, 3]],
  ]) {
    const move = nextMove({ lab: 'share', target }, Object.freeze([3, 3, 2]), t)
    assert.equal(move.key, key)
    assert(move.label.includes(name))
    assert.deepEqual(move.value, after)
  }
})

test('gesture retry replays a blocked local recording without advancing a stale page', async () => {
  let plays = 0
  const speaker = createSpeaker({
    Audio: class {
      pause() {}
      play() {
        if (++plays === 1) return Promise.reject({ name: 'NotAllowedError' })
        this.onplaying()
        return Promise.resolve()
      }
    },
  })
  speaker.speak('apple', true)
  await Promise.resolve()
  assert.equal(speaker.snapshot().line, 'apple')
  speaker.snapshot().retry()
  assert.equal(speaker.snapshot().status, 'playing')
  speaker.stop()
})

test('first sharing observation names every friend even with tied stacks', () => {
  for (const [n, board] of [
    [9, [3, 3, 2]],
    [10, [1, 1, 1, 1]],
  ]) {
    const move = nextMove({ lab: 'share', target: n }, board, t)
    board.forEach((amount, i) =>
      assert(move.observation.includes(['团团', '小猫', '小鸭', '小牛'][i] + '有 ' + amount + ' 个')),
    )
    assert.notEqual(move.observation, move.label)
  }
})

test('every sharing preview shows only equal rounds, even after the learner overfills a plate', async () => {
  const { fairRound } = await import('../src/coachSteps.js')
  const { division } = await import('../../server/taskBrief.mjs')
  for (let shares = 2; shares <= 4; shares++)
    for (let target = shares; target <= 10; target++) {
      const task = { lab: 'share', object: 'banana', target, shares }
      const { each, remainder } = division(target, shares)
      assert.equal(each * shares + remainder, target)
      assert(remainder >= 0 && remainder < shares)
      for (const layout of layouts(shares, target)) {
        let state = Object.freeze(layout)
        for (let attempts = 0; attempts <= each; attempts++) {
          const next = fairRound(task, state, t)
          if (!next) break
          assert.equal(new Set(next.value).size, 1)
          assert(next.value[0] <= each)
          state = next.value
        }
        assert(sharesMatch(state, target))
      }
    }
  const task = { lab: 'share', target: 8, shares: 3, object: 'banana' }
  assert.deepEqual(fairRound(task, [3, 2, 2], t).value, [2, 2, 2])
  assert.equal(fairRound(task, [2, 2, 2], t), null)
})

test('second cue names the plate to fix and never starts another partial round', async () => {
  const { sharingHint } = await import('../src/coachSteps.js')
  assert.match(sharingHint({ target: 8 }, [3, 2, 2], t), /团团.*拿回/)
  assert.match(sharingHint({ target: 9 }, [3, 3, 2], t), /小鸭.*补/)
  assert.match(sharingHint({ target: 8 }, [1, 1, 1], t), /圈出 3 个/)
})

test('a clean split and one correction never imply a change of strategy', () => {
  const english = (_, en) => en
  const first = newAttempt()
  for (const attempt of [first, markAttempt(first, { type: 'retry' })]) {
    const reason = pathReason(attempt)
    assert.doesNotMatch(
      pathMessage(reason, english) + describeFirst(reason, english),
      /another way|different way/i,
    )
  }
  const task = { lab: 'share', target: 9 }
  const old = 'You tried another way to share it. What happens now?'
  assert.equal(challengeIntro(task, old, true), 'Will there be any left this time?')
  const original = 'Bunny changed the total. Will any be left?'
  assert.equal(challengeIntro(task, original, true), original)
})

test('praise describes the current sharing board and only a verified clean result earns first-try praise', () => {
  const board = { lab: 'share', target: 9, object: 'banana', shares: 3 }
  for (const en of [true, false]) {
    const tr = (zh, eng) => (en ? eng : zh)
    const clean = sharePraise(board, { solved: true, corrected: false }, tr)
    assert.match(clean.heading, /一次就|first try/)
    assert.match(clean.detail, /3 根香蕉|3 bananas/)
    assert.match(clean.detail, /正好分完|None left/)
    for (const state of [
      { solved: false },
      { solved: true, assisted: true },
      { solved: true, corrected: true },
      { solved: true, assisted: true, corrected: true },
    ]) {
      const msg = sharePraise(board, state, tr)
      assert.doesNotMatch(msg.heading + msg.detail, /一次就|换了|first try|another way/i)
      if (!state.solved) assert.doesNotMatch(msg.detail, /3|分对了/)
      if (state.corrected) assert.match(msg.heading, /调整后|fixed it/)
    }
  }
  assert.doesNotMatch(
    challengeIntro(board, '你一次就找到了「一样多」的方法！你换了一种分法。', false),
    /一次就|换了/,
  )
  assert.doesNotMatch(challengeIntro(board, '你换了一种分法，结果会怎样？', false), /换了/)
  assert.equal(challengeIntro(board, '小兔子换了总数。', false), '小兔子换了总数。')
})
