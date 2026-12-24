// Preserve the identity of each item. Only presentation order changes.
export function shuffled(items, random = Math.random) {
  const result = items.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
export function scramble(items, random = Math.random) {
  const result = shuffled(items, random)
  if (result.length > 1 && result.every((v, i) => v === items[i])) result.push(result.shift())
  return result
}
export function orderedPick(done, id) {
  return id === done.length ? [...done, id] : done
}
export function matchPick(done, left, right) {
  return left != null && left === right && !done.includes(left) ? [...done, left] : done
}
export function solution(task) {
  if (task.kind === 'order') return task.options.join(' → ')
  if (task.kind === 'pair') return task.options.map((v, i) => v + ' · ' + task.matches[i]).join(' / ')
  if (task.kind === 'count') return String(task.amount)
  return task.options[task.answer]
}
