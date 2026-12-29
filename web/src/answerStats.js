// Store counts and first-check outcomes only. No text, positions or answer
// values belong here: these aggregates can travel with a linked profile.
export const phases = ['first', 'practice', 'test']

export function cleanStats(raw) {
  const stats = {}
  for (const phase of phases) {
    const row = raw?.[phase]
    if (!row || ![row.attempts, row.hints].every((n) => Number.isSafeInteger(n) && n >= 0)) continue
    if (!['pending', 'passed', 'skipped'].includes(row.state)) continue
    if (row.attempts > 0 && typeof row.firstCorrect !== 'boolean') continue
    if (row.state === 'passed' && !row.attempts) continue
    stats[phase] = {
      attempts: row.attempts,
      hints: row.hints,
      state: row.state,
      ...(row.attempts > 0 && { firstCorrect: row.firstCorrect }),
      ...(phase === 'first' && row.attempts && row.predicted === true && { predicted: true }),
      ...(row.hints && row.autoHint === true && { autoHint: true }),
    }
  }
  return Object.keys(stats).length ? stats : undefined
}

export function recordAction(stats, phase, type, { predicted, automatic } = {}) {
  if (!phases.includes(phase) || !['retry', 'pass', 'hint', 'skip'].includes(type)) return stats
  const row = { attempts: 0, hints: 0, ...stats?.[phase], state: 'pending' }
  if (type === 'hint') {
    row.hints++
    if (automatic) row.autoHint = true
  } else if (type === 'skip') row.state = 'skipped'
  else {
    if (row.attempts === 0) {
      row.firstCorrect = type === 'pass'
      if (predicted) row.predicted = true
    }
    row.attempts++
    // A color choice answers the question, but the child still needs to check the board.
    if (type === 'pass' && !predicted) row.state = 'passed'
  }
  return { ...stats, [phase]: row }
}

// Keep the initial mistake even when later checks fill the local six-value limit.
export function addMistake(values = [], value) {
  if (values.includes(value)) return values
  return values.length < 6 ? [...values, value] : [values[0], ...values.slice(-4), value]
}
