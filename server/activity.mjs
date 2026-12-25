import { clean, chinese, ServiceError } from './provider.mjs'
import { pictures } from './taskBrief.mjs'
function phrase(value, n) {
  return typeof value === 'string' && /\p{Script=Han}/u.test(value) ? chinese(value, n) : clean(value, n)
}
function invalid() {
  throw new ServiceError(400, '请换个主题重新生成')
}
function labels(values, n) {
  if (!Array.isArray(values) || !n.includes(values.length)) invalid()
  const out = values.map((v) => phrase(v, 50))
  if (new Set(out.map((v) => v.toLowerCase().replace(/[\s\p{P}]/gu, ''))).size !== out.length) invalid()
  return out
}
export function validateTask(item, ageGroup = '3-4') {
  const kind = item?.kind ?? 'choice'
  const base = { kind, hint: phrase(item?.hint, 130), feedback: phrase(item?.feedback, 130) }
  const max = ageGroup === '5-6' ? 10 : 5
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
