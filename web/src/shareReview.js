import { division } from '../../server/taskBrief.mjs'
import { sharesMatch, validExperiment } from './experimentRules.js'
import { portion, classifiers } from './discoveries.js'

export function predictionLabel(b, i) {
  const label = b.coach.ideas[i].label
  if (
    b.tasks[0].lab !== 'share' ||
    (!b.sample &&
      !['每人一样多，还会剩下吗？', 'Will any be left if everyone gets the same number?'].includes(
        b.coach.question,
      ))
  )
    return label
  // Authored samples ask if everything can be shared. Custom lessons ask the opposite.
  const yes = i === 0
  const extra =
    b.coach.question.startsWith('不切开') || b.coach.question.startsWith('Can we use') ? !yes : yes
  if (b.en) return (yes ? 'Yes, ' : 'No, ') + (extra ? 'some will be left' : 'none will be left')
  return (yes ? '是，' : '否，') + (extra ? '会有剩余' : '正好分完')
}

export function checkedBoard({ task, value }, en) {
  if (task?.lab !== 'share' || !validExperiment(task) || !Array.isArray(value)) return null
  const { target, object, shares = 2 } = task
  if (value.length !== shares || !sharesMatch(value, target)) return null
  const { each, remainder } = division(target, shares)
  const unit = classifiers[object] || '个'
  const amount = portion(target, object, en)
  const per = en ? `${shares} friends · ${each} each` : `${shares} 人，每人 ${each} ${unit}`
  const left = en ? `${remainder} left` : `剩 ${remainder} ${unit}`
  const equation = `${shares} × ${each} + ${remainder} = ${target}`
  const spoken = en
    ? `${amount}. ${shares} friends get ${each} each. ${remainder} left. Check. ${shares} times ${each} plus ${remainder} equals ${target}.`
    : `${amount}，${per}，${left}。验算，${shares}乘${each}加${remainder}等于${target}。`
  return { task, value, amount, per, left, remainder, equation, spoken }
}

export function shareReview(evidence, en) {
  if (!evidence) return null
  const boards = [evidence, evidence.second]
    .filter(Boolean)
    .map((item) => checkedBoard(item, en))
    .filter(
      (board, i, all) =>
        board &&
        all.findIndex((b) => b?.amount === board.amount && b.value.length === board.value.length) === i,
    )
  if (!boards.length) return null
  const [a, b] = boards
  const question = b
    ? en
      ? 'Did we have the same number left both times?'
      : '两次剩下的数量一样吗？'
    : en
      ? 'Is there anything left?'
      : '分完还有剩余吗？'
  const yes = b ? a.remainder === b.remainder : a.remainder > 0
  const spoken = boards
    .map((row) => row.spoken)
    .concat(question)
    .join(' ')
  const clue = en ? 'Look below the plates. Count what’s left.' : '看看盘子外面，还剩多少？'
  const fact =
    boards.map((row) => row.amount + (en ? ', ' : '，') + row.left).join(en ? '. ' : '。') + (en ? '.' : '。')
  return { boards, question, spoken, yes, clue, fact }
}
