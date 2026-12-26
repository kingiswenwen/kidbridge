import { clean, chinese, ServiceError } from './provider.mjs'
import { pictures } from './taskBrief.mjs'
function phrase(value, n) {
  return typeof value === 'string' && /\p{Script=Han}/u.test(value) ? chinese(value, n) : clean(value, n)
}
function invalid() {
  throw new ServiceError(400, '请换个主题重新生成')
}
function labels(values, n, max = 50) {
  if (!Array.isArray(values) || !n.includes(values.length)) invalid()
  const out = values.map((v) => phrase(v, max))
  if (new Set(out.map((v) => v.toLowerCase().replace(/[\s\p{P}]/gu, ''))).size !== out.length) invalid()
  return out
}
export function validateTask(item, ageGroup = '3-4', adaptive = false) {
  const kind = item?.kind ?? 'choice'
  const base = { kind, hint: phrase(item?.hint, 130), feedback: phrase(item?.feedback, 130) }
  const max = ageGroup === '5-6' ? 10 : 5
  if (adaptive && kind === 'experiment') return experiment(item, base, max)
  if (kind === 'compare') {
    const { object, a, b, direction } = item
    if (
      !pictures.includes(object) ||
      ![a, b].every((n) => Number.isInteger(n) && n >= 1 && n <= max) ||
      a === b ||
      !['more', 'fewer'].includes(direction)
    )
      invalid()
    return { ...base, object, a, b, direction }
  }
  if (kind === 'count' || kind === 'build') {
    if (
      !pictures.includes(item.object) ||
      !Number.isInteger(item.amount) ||
      item.amount < 2 ||
      item.amount > (kind === 'build' && max === 10 ? 9 : 5)
    )
      invalid()
    return { ...base, amount: item.amount, object: item.object }
  }
  const options = labels(item.options, kind === 'choice' ? [2, 3] : [3])
  if (kind === 'order') return { ...base, options }
  if (kind === 'pair') return { ...base, options, matches: labels(item.matches, [3]) }
  if (kind !== 'choice' || !Number.isInteger(item.answer) || item.answer < 0 || item.answer >= options.length)
    invalid()
  return { ...base, options, answer: item.answer }
}
export function lessonMeta(data) {
  return {
    title: data.title ? phrase(data.title, 64) : undefined,
    illustration: pictures.includes(data.illustration) ? data.illustration : 'star',
  }
}

function experiment(item, base, max) {
  const { lab, target, object } = item
  if (lab === 'share') {
    const shares = item.shares ?? 2
    if (
      !['apple', 'banana', 'orange', 'strawberry', 'leaf', 'flower'].includes(object) ||
      ![2, 3, 4].includes(shares) ||
      !Number.isInteger(target) ||
      target < shares ||
      target > max
    )
      invalid()
    return { ...base, lab, target, object, shares }
  }
  const allowed = {
    moon: ['full', 'half', 'crescent'],
    paint: ['green', 'orange', 'purple'],
    seed: ['left', 'right'],
  }
  if (typeof lab !== 'string' || !Object.hasOwn(allowed, lab) || !allowed[lab].includes(target)) invalid()
  return { ...base, lab, target }
}

export function validateCoach(coach, tasks, ageGroup, en) {
  const line = (v, n = 135) => {
    const s = phrase(v, n)
    if (en ? !/[a-z]/i.test(s) : !/\p{Script=Han}/u.test(s)) invalid()
    return s
  }
  if (!Array.isArray(coach?.ideas) || coach.ideas.length !== 2 || !coach.support?.task) invalid()
  const ideas = coach.ideas.map((i) => ({ label: line(i?.label, 40), reply: line(i?.reply) }))
  for (const key of ['label', 'reply'])
    labels(
      ideas.map((i) => i[key]),
      [2],
      key === 'reply' ? 135 : 40,
    )
  const task = validateTask(coach.support.task, ageGroup, true)
  const content = (t) => {
    const { hint, feedback, ...rest } = t
    return JSON.stringify(rest)
  }
  if (tasks.some((t) => content(t) === content(task))) invalid()
  return {
    question: line(coach.question),
    ideas,
    support: { line: line(coach.support.line), task },
    home: line(coach.home, 180),
    next: line(coach.next, 110),
  }
}
