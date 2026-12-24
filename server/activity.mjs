import { clean, ServiceError } from './provider.mjs'
import { pictures } from './taskBrief.mjs'
function invalid() {
  throw new ServiceError(400, '请换个主题重新生成')
}
function labels(values, n) {
  if (!Array.isArray(values) || !n.includes(values.length)) invalid()
  const out = values.map((v) => clean(v, 50))
  if (new Set(out.map((v) => v.toLowerCase().replace(/[\s\p{P}]/gu, ''))).size !== out.length) invalid()
  return out
}
export function validateTask(item) {
  const kind = item?.kind ?? 'choice'
  const base = { kind, hint: clean(item?.hint, 130), feedback: clean(item?.feedback, 130) }
  if (kind === 'count') {
    if (
      !pictures.includes(item.object) ||
      !Number.isInteger(item.amount) ||
      item.amount < 2 ||
      item.amount > 5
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
    title: data.title ? clean(data.title, 64) : undefined,
    illustration: pictures.includes(data.illustration) ? data.illustration : 'star',
  }
}
