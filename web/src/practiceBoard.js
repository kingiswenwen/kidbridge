import { division } from '../../server/taskBrief.mjs'
import { classifiers, portion } from './discoveries.js'

// Distinguish the amount left at the start of practice from the original inventory.
export function practiceResult(task, en) {
  const { initialEach = 0, target, object, shares = 2 } = task
  if (!initialEach) return null
  const loose = target - initialEach * shares
  const { each: gain, remainder } = division(loose, shares)
  const total = initialEach + gain
  const unit = classifiers[object] || '个'
  const equation = `${shares} × ${gain} + ${remainder} = ${loose}`
  const detail = en
    ? `Of the ${portion(loose, object, true)} left, each friend gets ${gain} more. ${remainder} left. Each now has ${total}.`
    : `剩下的 ${portion(loose, object, false)}，每人再得 ${gain} ${unit}，剩 ${remainder} ${unit}。每人现在有 ${total} ${unit}。`
  const spoken =
    detail +
    (en
      ? ` Check. ${shares} times ${gain} plus ${remainder} equals ${loose}.`
      : `验算，${shares}乘${gain}加${remainder}等于${loose}。`)
  return { loose, gain, total, remainder, detail, equation, spoken }
}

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
  const task = { ...original, initialEach, hint }
  const { detail, equation } = practiceResult(task, b.en)
  return { intro, line: prompt, task: { ...task, feedback: detail + ' ' + equation } }
}

export function initialPlates(task) {
  return Array(task.shares ?? 2).fill(task.initialEach ?? 0)
}
