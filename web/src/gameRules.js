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
  if (task.kind === 'count' || task.kind === 'build') return String(task.amount)
  if (task.kind === 'compare')
    return String(task.direction === 'more' ? Math.max(task.a, task.b) : Math.min(task.a, task.b))
  return task.options[task.answer]
}

// A round is a shuffled deck. Never remember a child's answers or fixed first word.
export function freshDeck(size, previous, random = Math.random) {
  const deck = shuffled(
    Array.from({ length: size }, (_, i) => i),
    random,
  )
  if (size > 1 && deck[0] === previous) deck.push(deck.shift())
  return deck
}
export function findNumber(set, index) {
  return set.includes(index) ? set : set.concat(index)
}

// One unanswered boot at a time. Older children can count several pairs.
export function bootRound(older, turn, random = Math.random) {
  const count = older ? 2 + (turn % 4) : 1 + (turn % 2)
  const pool = [0, 1, 2, 3, 4]
  const left = shuffled(pool, random).slice(0, count)
  return {
    left,
    choices: left.map((id) =>
      shuffled(
        [
          id,
          ...shuffled(
            pool.filter((v) => v !== id),
            random,
          ).slice(0, 2),
        ],
        random,
      ),
    ),
    total: count * 2,
    answers: shuffled([count, count * 2, count * 2 + (count === 5 ? -1 : 1)], random),
  }
}

// A completed theme stays on its summary until a deliberate review or replay.
// Other pagers (colors, spelling and sentences) keep their circular navigation.
export function cardPage(state, event, size, themed) {
  const { index, mode } = state
  if (mode === 'complete') {
    if (event.type === 'replay') return { index: 0, mode: 'cards' }
    if (event.type === 'review' && Number.isInteger(event.index) && event.index >= 0 && event.index < size)
      return { index: event.index, mode: 'review' }
    return state
  }
  if (mode === 'review') return event.type === 'return' ? { index: size - 1, mode: 'complete' } : state
  if (event.type === 'previous') {
    if (themed && index === 0) return state
    return { ...state, index: (index + size - 1) % size }
  }
  if (event.type !== 'next') return state
  if (themed && index === size - 1) return { ...state, mode: 'complete' }
  return { ...state, index: (index + 1) % size }
}
