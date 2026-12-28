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
