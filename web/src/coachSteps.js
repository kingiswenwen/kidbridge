import { division } from '../../server/taskBrief.mjs'
import { blend, changePaint, phaseType, place, sharesMatch } from './experimentRules.js'
import { portion } from './discoveries.js'

// Open guesses are ungraded. A concrete block choice can trigger help on the first board.
// Counting stops once the route is determined, not a score or a timer.
export function newAttempt() {
  return { misses: 0, hint: false, demo: false, observation: '' }
}
export function markAttempt(old, { type, observation }) {
  return {
    misses: type === 'retry' ? Math.min(2, old.misses + 1) : old.misses,
    hint: old.hint || type === 'hint',
    demo: old.demo || type === 'demo',
    observation: old.observation || (type === 'retry' ? observation || '' : ''),
  }
}
export function pathReason(attempt, skipped = false) {
  if (skipped) return 'skip'
  if (attempt.demo) return 'demo'
  if (attempt.hint) return 'hint'
  if (attempt.misses > 1) return 'practice'
  return attempt.misses ? 'revised' : 'independent'
}
export const needsSupport = (reason) => !['independent', 'revised'].includes(reason)
export function pathMessage(reason, t) {
  return {
    independent: t('一次就找到了，换个情境试试。', 'You got it on your first try. Try a new situation.'),
    revised: t('做到了！来试试新题吧。', 'You got it! Let’s try a new example.'),
    hint: t('刚才用过提示，我们分步来。', 'We used a hint. Let’s try smaller steps.'),
    demo: t('看过示范，这回你来带路。', 'You saw one move. Now you lead.'),
    practice: t('我们换个简单的办法。', 'Let’s try it in a simpler way.'),
    skip: t('先放一放，换个小任务。', 'Let’s leave that one for now and try a small step.'),
  }[reason]
}
// Older drafts can also supply this transition. A successful placement
// doesn't establish that the child tried a different sharing strategy.
export function challengeIntro(task, intro, en) {
  if (
    task?.lab === 'share' &&
    !en &&
    /一次就|第一次就|一遍就|你(?:又|已经)?换了(?:一种|个|种)?(?:分法|方法)/.test(intro || '')
  )
    return '这一次，分完还会有剩余吗？'
  if (
    en &&
    task?.lab === 'share' &&
    /\byou(?:'ve|’ve| have)? (?:tried|used|found) (?:another|a different) way\b/i.test(intro || '')
  )
    return 'Will there be any left this time?'
  return intro
}
// Keep the current board's feedback separate from the attempt that selected
// this teaching path. Moving pieces alone never counts as a submitted error.
export function sharePraise(task, { solved, corrected, assisted }, t) {
  if (!solved)
    return {
      heading: t('再核对一下吧。', 'Let’s check the plates.'),
      detail: t(
        '每盘一样多吗？盘外还够分一轮吗？',
        'Do the plates match? Is there enough for another round?',
      ),
    }
  const { each, remainder } = division(task.target, task.shares ?? 2)
  return {
    heading: corrected
      ? t('调整后，你分对了！', 'You fixed it!')
      : assisted
        ? t('你分对了！', 'You got it!')
        : t('这道题一次就分对了！', 'You got this one on your first try!'),
    detail: task.initialEach
      ? t(
          '每人原来有 ' +
            portion(task.initialEach, task.object, false) +
            '，现在有 ' +
            portion(each, task.object, false) +
            '。',
          'Each friend started with ' +
            portion(task.initialEach, task.object, true) +
            ' and now has ' +
            each +
            '.',
        )
      : t(
          '每人 ' +
            portion(each, task.object, false) +
            '，' +
            (remainder ? '还剩 ' + portion(remainder, task.object, false) + '。' : '正好分完。'),
          'Each friend gets ' +
            portion(each, task.object, true) +
            '. ' +
            (remainder ? remainder + ' left over.' : 'None left over.'),
        ),
  }
}
export function describeFirst(reason, t) {
  return {
    independent: t('动手任务一次完成。', 'The first activity was completed on the first try.'),
    revised: t(
      '孩子第二次答对了，没有用提示。',
      'Your child completed the first activity on the second try without a hint.',
    ),
    hint: t('孩子用过提示，随后完成了动手任务。', 'Your child used a hint to finish the first activity.'),
    demo: t(
      '看过一步示范后，孩子亲手完成了动手任务。',
      'Your child finished the first task after seeing one move.',
    ),
    practice: t('孩子试了几次，最后做到了。', 'Your child got there after a few tries.'),
    skip: t('这次跳过了动手任务。', 'The first activity was skipped.'),
  }[reason]
}

const friends = [
  ['团团', 'Tuantuan', 6],
  ['小猫', 'Kitten', 4],
  ['小鸭', 'Duck', 15],
  ['小牛', 'Calf', 30],
  ['熊猫', 'Panda', 5],
  ['小狗', 'Puppy', 28],
]
export function recipient(index, task) {
  if (task?.recipient === 'bird') return ['小鸟' + (index + 1), 'Bird ' + (index + 1), 7]
  const giver = task?.giver
  if (!giver) return friends[index]
  // The mascot and the distributor must not appear on the receiving side too.
  return [...friends.slice(1), ['小鸟', 'Bird', 7]].filter(
    ([zh, en]) => giver !== zh && giver.toLowerCase() !== en.toLowerCase(),
  )[index]
}
export const friendName = (index, t, task) => {
  const [zh, en] = recipient(index, task)
  return t(zh, en)
}
const colorNames = {
  blue: ['蓝', 'blue'],
  yellow: ['黄', 'yellow'],
  red: ['红', 'red'],
  orange: ['橙', 'orange'],
  green: ['绿', 'green'],
  purple: ['紫', 'purple'],
}
const recipes = { green: ['yellow', 'blue'], purple: ['blue', 'red'], orange: ['yellow', 'red'] }
const sum = (a, b) => a + b
export const shadowStops = [32, 45, 58, 71, 84]
export function shadowSize(index) {
  return (82 * 100) / shadowStops[index]
}
export const shadowGoal = (task) => (task.target === 'big' ? 0 : shadowStops.length - 1)

// The cue and the demonstration are computed from the same legal move.
// A preview never mutates the learner's tray or wins the task for them.
export function sharingHint(task, plates, t) {
  const { each } = division(task.target, plates.length)
  const high = Math.max(...plates),
    low = Math.min(...plates)
  const more = friendName(plates.indexOf(high), t, task)
  const less = friendName(plates.indexOf(low), t, task)
  if (high > each)
    return t(
      more + '的盘子多了。先拿回一个，再比每行最后一颗点。',
      more + ' has too many. Take one back and compare the ends of the rows.',
    )
  if (low < high)
    return t(
      less + '的盘子比' + more + '少。先给' + less + '补一个。',
      less + ' has fewer than ' + more + '. Give one to ' + less + ' first.',
    )
  return t(
    '盘外还有 ' +
      (task.target - low * plates.length) +
      ' 个。先圈出 ' +
      plates.length +
      ' 个，每盘再放一个。',
    task.target -
      low * plates.length +
      ' remain. Make a group of ' +
      plates.length +
      ' and give one to each plate.',
  )
}
// A hint describes a move to try. The complete board belongs to the explicit demonstration.
export function sharePrompt(task, plates, t, level = 1) {
  if (level <= 1)
    return t(
      '每次轮到一个朋友。看看每个盘子里的数量一样吗？',
      'Take turns. Does each plate have the same number?',
    )
  if (level === 2) return sharingHint(task, plates, t)
  const high = Math.max(...plates),
    low = Math.min(...plates)
  if (high === low)
    return t(
      '每个盘子旁边先摆一个。够所有人拿一轮吗？',
      'Set one beside each plate. Is there enough for a whole round?',
    )
  const from = friendName(plates.indexOf(high), t, task)
  const to = friendName(plates.indexOf(low), t, task)
  return t(
    '把' + from + '和' + to + '的物品排成两行，找找没配成对的。',
    'Line up what ' + from + ' and ' + to + ' have. Which pieces have no partner?',
  )
}
export function fairRound(task, value, t) {
  const { each, plates, remainder } = division(task.target, task.shares ?? value.length)
  if (sharesMatch(value, task.target)) return null
  const lowest = Math.min(...value),
    highest = Math.max(...value)
  const equal = lowest === highest
  // Only show a whole round. When someone already took too much, undo the
  // excess first and fill any short plates without starting a partial round.
  const level = equal && highest < each ? highest + 1 : Math.min(highest, each)
  const next = level === each ? plates : Array(value.length).fill(level)
  const left = task.target - next.length * level
  const deltas = value.map((n, i) =>
    n === level
      ? ''
      : n > level
        ? t(
            '从' + friendName(i, t, task) + '拿回' + (n - level) + '个',
            'Take ' + (n - level) + ' back from ' + friendName(i, t, task),
          )
        : t(
            '给' + friendName(i, t, task) + '补' + (level - n) + '个',
            'Give ' + (level - n) + ' to ' + friendName(i, t, task),
          ),
  )
  const changes = deltas.filter(Boolean)
  const action = equal
    ? t('每人再分一个', 'Give everyone one more')
    : changes.length === 1
      ? changes[0]
      : t('先拿回多出的，再把每盘补到' + level + '个', 'Return any excess, then bring each plate to ' + level)
  const label =
    action +
    t('。每人' + level + '个，盘外' + left + '个。', '. ' + level + ' each, ' + left + ' outside. ') +
    (level === each
      ? remainder
        ? t('不够再分一轮，留在盘外。', 'Not enough for another full round. Leave the extras aside.')
        : t('刚好分完。', 'None left.')
      : t('再看看够不够下一轮。', 'Can you make another full round?'))
  const step = nextMove(task, value, t)
  return { value: next, label, key: changes.length === 1 ? step.key : null, observation: step.observation }
}
export function nextMove(task, value, t) {
  const { lab, target } = task
  if (lab === 'share') {
    if (sharesMatch(value, target)) return null
    const max = Math.max(...value),
      min = Math.min(...value)
    const ideal = Math.floor(target / value.length)
    const take = max > ideal && (value.reduce(sum, 0) === target || min >= ideal)
    const i = value.indexOf(take ? max : min)
    const name = friendName(i, t, task)
    const observation =
      value.map((n, j) => friendName(j, t, task) + t('有 ' + n + ' 个', ' has ' + n)).join(t('，', ', ')) +
      t('。', '. ') +
      t(
        '盘外还有 ' + (target - value.reduce(sum, 0)) + ' 个。',
        target - value.reduce(sum, 0) + ' left outside.',
      )
    const label = take
      ? t('从' + name + '的盘子里拿回一个。', 'Take one back from ' + name + '.')
      : t('给' + name + '放一个。', 'Give one to ' + name + '.')
    return {
      key: (take ? 'take-' : 'give-') + i,
      value: place(value, target, i, take ? -1 : 1),
      label,
      observation,
    }
  }
  if (lab === 'paint') {
    const mix = blend(value)
    if (mix === target) return null
    const col = (id) => t(...colorNames[id])
    const keep = recipes[target].find((id) => value.includes(id))
    const id = recipes[target].find((id) => !value.includes(id))
    const observation =
      value.length === 2 ? t('刚才调出了' + col(mix) + '色。', 'That made ' + col(mix) + '.') : ''
    const label = keep
      ? t(
          '留下' + col(keep) + '色，试试加' + col(id) + '色。',
          'Keep ' + col(keep) + ' and try adding ' + col(id) + '.',
        )
      : t('先点一滴' + col(id) + '色。', 'Start with a drop of ' + col(id) + '.')
    return { key: id, value: changePaint(value, id, task, true), label, observation }
  }
  if (lab === 'seed') {
    const { day, wet } = value
    const i = target === 'left' ? 0 : 1
    const side = (k) => (k === 0 ? t('左边', 'left') : t('右边', 'right'))
    if (wet[i] && !wet[1 - i]) {
      if (day >= 2) return null
      return {
        key: 'time',
        value: { wet: [...wet], day: day + 1 },
        label: t('点一次“过一段时间”，再看豆子。', 'Tap “Let time pass” once and look again.'),
        observation: t('只有一边湿了，还没长出根。', 'One side is damp. There is no root yet.'),
      }
    }
    const index = wet[1 - i] ? 1 - i : i
    const label = wet[index]
      ? t(
          '轻点' + side(index) + '水滴，让这边变干。',
          'Tap the ' + side(index) + ' drop to make that side dry.',
        )
      : t('点' + side(index) + '的水滴，打湿纸巾。', 'Dampen the towel with the ' + side(index) + ' drop.')
    const observation =
      wet[0] === wet[1]
        ? wet[0]
          ? t('两边都湿了。', 'Both sides are damp.')
          : t('两边都干着。', 'Both sides are dry.')
        : t('湿的是另一边。', 'The other side is damp.')
    return {
      key: 'water-' + index,
      value: { wet: wet.map((w, j) => (index === j ? !w : w)), day: 0 },
      observation,
      label,
    }
  }
  if (lab === 'moon') {
    if (phaseType(value) === target) return null
    const distance = (dir) => {
      for (let k = 1; k <= 4; k++) if (phaseType((value + dir * k + 8) % 8) === target) return k
      return Infinity
    }
    const dir = distance(1) <= distance(-1) ? 1 : -1
    const observation = [
      t('月亮几乎看不见。', 'The Moon is almost dark.'),
      t('亮面像小月牙。', 'The light forms a crescent.'),
      t('一半亮了。', 'Half of the disk is lit.'),
      t('亮了大半。', 'Most of the disk is lit.'),
      t('看见了满月。', 'There is a full moon.'),
    ][Math.min(value, 8 - value)]
    return {
      key: dir === 1 ? 'later' : 'earlier',
      value: (value + dir + 8) % 8,
      observation,
      label:
        dir === 1
          ? t('点右边的箭头，往后看一格。', 'Tap the right arrow to move one step later.')
          : t('点左边的箭头，往前看一格。', 'Tap the left arrow to go back one step.'),
    }
  }
  if (lab === 'shadow') {
    const delta = Math.sign(shadowGoal(task) - value)
    if (!delta) return null
    const observation =
      value === 2
        ? t('小车在中间。', 'The car is in the middle.')
        : value > 2
          ? t('靠近幕布，影子更小。', 'The shadow is smaller near the screen.')
          : t('靠近灯，影子更大。', 'The shadow is bigger near the lamp.')
    return {
      key: delta < 0 ? 'near' : 'far',
      value: value + delta,
      observation,
      label:
        delta < 0
          ? t('让小车向灯靠近一格。', 'Move the car one step toward the lamp.')
          : t('让小车向幕布靠近一格。', 'Move the car one step toward the screen.'),
    }
  }
  return null
}
export function describeResult(task, value, t) {
  if (task.kind === 'experiment') {
    if (task.lab === 'share') {
      const left = task.target - value.reduce(sum, 0)
      return t(
        '每个盘子里有 ' +
          portion(value[0], task.object, false) +
          '，' +
          (left ? '还剩 ' + portion(left, task.object, false) + '。' : '正好分完。'),
        portion(value[0], task.object, true) + ' per plate, ' + left + ' left.',
      )
    }
    if (task.lab === 'paint') {
      const c = (id) => t(...colorNames[id])
      return t(
        c(value[0]) + '色和' + c(value[1]) + '色调出了' + c(task.target) + '色。',
        c(value[0]) + ' + ' + c(value[1]) + ' = ' + c(task.target) + '.',
      )
    }
    if (task.lab === 'seed')
      return task.target === 'left'
        ? t('左边湿，左边的豆子长了根。', 'The damp bean on the left grew a root.')
        : t('右边湿，右边的豆子长了根。', 'The damp bean on the right grew a root.')
    if (task.lab === 'moon')
      return t(
        '找到了' + { full: '满月', half: '半月', crescent: '弯月' }[task.target] + '。',
        'Found a ' + { full: 'full moon', half: 'half moon', crescent: 'crescent' }[task.target] + '.',
      )
    if (task.lab === 'shadow')
      return task.target === 'big'
        ? t('小车靠近灯，车影变大了。', 'The shadow grew near the lamp.')
        : t('小车靠近幕布，车影变小了。', 'The shadow shrank near the screen.')
  }
  return task.feedback
}

// Only the Continue action on a solved board records evidence. Never use
// the initial guess, a failed attempt or a skipped task as a conclusion.
export function correctConclusions(evidence, t) {
  const lines = new Set()
  for (const item of [evidence, evidence?.second]) {
    if (!item) continue
    const { task, value } = item
    if (task.lab === 'share') {
      const shares = task.shares ?? 2
      const { each, remainder } = division(task.target, shares)
      if (!Array.isArray(value) || value.length !== shares || value.some((n) => n !== each)) continue
      lines.add(
        t(
          portion(task.target, task.object, false) +
            '分给 ' +
            shares +
            (task.recipient === 'bird' ? ' 只小鸟，每只 ' : ' 人，每人 ') +
            portion(each, task.object, false) +
            '，' +
            (remainder ? '剩 ' + portion(remainder, task.object, false) : '正好分完') +
            '。',
          portion(task.target, task.object, true) +
            ' shared by ' +
            shares +
            (task.recipient === 'bird' ? ' birds: ' : ' friends: ') +
            each +
            ' each, ' +
            remainder +
            ' left.',
        ),
      )
    } else {
      const result = describeResult(task, value, t)
      if (result) lines.add(result)
    }
  }
  return [...lines]
}
