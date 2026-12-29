// The frame and the recap count the same objects.
export const workshopCounters = {
  dinosaur: '🥚',
  train: '🎟️',
  rocket: '🚀',
  ocean: '🐚',
  forest: '🌰',
  space: '⭐',
}

// Preserve each counter's position while the same quantity is shown on either tool.
export function numberState(spec, jumps = 0) {
  const minus = spec.type === 'subtraction'
  const capacity = minus ? spec.a : Math.min(20, spec.a + spec.b + 2)
  const value = spec.a + (minus ? -jumps : jumps)
  if (!Number.isInteger(value) || value < (minus ? 0 : spec.a) || value > capacity)
    throw RangeError('Invalid counter position')
  return { jumps, cells: Array.from({ length: capacity }, (_, i) => i < value) }
}

export function tapCell(spec, state, index) {
  const fixed = spec.type === 'addition' ? spec.a : 0
  if (!Number.isInteger(index) || index < fixed || index >= state.cells.length) return state
  const cells = state.cells.slice()
  cells[index] = !cells[index]
  const jumps = Math.abs(spec.a - cells.filter(Boolean).length)
  return { cells, jumps }
}

export function stepCell(spec, state, direction) {
  const remove = spec.type === 'subtraction' ? direction === 1 : direction === -1
  const index = remove ? state.cells.lastIndexOf(true) : state.cells.indexOf(false)
  return tapCell(spec, state, index)
}

// A check changes the representation, never the submitted quantity. Once the
// frame has helped, let the learner keep correcting it without bouncing back.
export function subtractionRetry({ a, b }, jumps, usingFrame, missed, en) {
  const value = a - jumps
  const delta = Math.abs(jumps - b)
  const excess = jumps > b
  const frame = !usingFrame || missed
  const action = frame
    ? excess
      ? [
          `在十格框里点 ${delta} 个虚线格放回去。`,
          `Tap ${delta} dashed ${delta === 1 ? 'space' : 'spaces'} to put ${delta === 1 ? 'it' : 'them'} back.`,
        ]
      : [
          `在十格框里再点 ${delta} 个实物拿走。`,
          `Take away ${delta} more by tapping the counters in the ten-frame.`,
        ]
    : [
        `从 ${value} 出发，在数轴上向${excess ? '右' : '左'}走 ${delta} 步。`,
        `From ${value}, move ${delta} ${delta === 1 ? 'step' : 'steps'} ${excess ? 'right' : 'left'} on the number line.`,
      ]
  const message = en
    ? `You have ${value} left. You took away ${jumps} instead of ${b}. ${action[1]}`
    : `现在剩 ${value} 个，拿走了 ${jumps} 个，${excess ? '多' : '少'}拿了 ${delta} 个。${action[0]}`
  return { frame, message }
}

export function shiftHour(hour, delta) {
  return ((hour - 1 + delta + 12) % 12) + 1
}
export function journeyTime(start, minutes) {
  if (
    !Number.isInteger(start) ||
    start < 1 ||
    start > 12 ||
    !Number.isInteger(minutes) ||
    minutes < 0 ||
    minutes > 60
  )
    throw RangeError('Invalid journey')
  const hour = minutes === 60 ? shiftHour(start, 1) : start
  const minute = minutes % 60
  return { hour, minute, label: hour + ':' + String(minute).padStart(2, '0') }
}
