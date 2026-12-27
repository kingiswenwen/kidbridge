import { sharingCopy } from '../../server/taskBrief.mjs'
import { classifiers, portion } from './discoveries.js'

// The small problem describes the loose pieces. Reconstruct only complete
// rounds of the same game, never a guessed or uneven answer.
export function practiceBoard(b) {
  const { task: small, line } = b.coach.support
  const original = b.tasks[0]
  const separate = { task: small, line, intro: b.coach.paths?.practice?.intro }
  if (
    original.lab !== 'share' ||
    small.lab !== 'share' ||
    original.object !== small.object ||
    (original.shares ?? 2) !== (small.shares ?? 2)
  )
    return separate
  const { target, shares = 2, object } = original
  const initialEach = (target - small.target) / shares
  if (!Number.isInteger(initialEach) || initialEach < 1) return separate
  const unit = classifiers[object] || '个'
  const rounds = initialEach === 1 ? '一轮' : initialEach + ' 轮'
  const intro = b.en
    ? 'After ' +
      (initialEach === 1 ? 'one round' : initialEach + ' rounds') +
      ' with ' +
      portion(target, object, true) +
      ', each friend has ' +
      initialEach +
      '. ' +
      small.target +
      ' are left to share.'
    : portion(target, object, false) +
      '先分' +
      rounds +
      '，每人已有 ' +
      initialEach +
      ' ' +
      unit +
      '，还剩 ' +
      small.target +
      ' ' +
      unit +
      '。'
  const prompt = b.en
    ? 'Keep sharing the ' + small.target + ' left. Can everyone get one more?'
    : '接着分这 ' + small.target + ' ' + unit + '。够每人再拿一个吗？'
  const hint = b.en
    ? 'Leave the first pieces in place. Give everyone one more before checking what is left.'
    : '保留盘里已有的，每人再放一个，然后数数盘外还剩多少。'
  return {
    intro,
    line: prompt,
    task: { ...original, initialEach, hint, feedback: sharingCopy(original, b.en).feedback },
  }
}

export function initialPlates(task) {
  return Array(task.shares ?? 2).fill(task.initialEach ?? 0)
}
