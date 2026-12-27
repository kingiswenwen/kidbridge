// One progress cursor per lesson, profile and mode. No raw answers or prompts.
export function progressKey(b, index, trial = false) {
  return b?.id && (b.familyTrial || b.origin === 'adaptive')
    ? 'kb-class-v1-' + b.id + '-' + index + '-' + (trial ? 'preview' : 'lesson')
    : null
}
export function courseProgress(key) {
  if (!key) return null
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    return v?.kind === 'coach' && Number.isInteger(v.page) && v.page >= 0 && v.page <= 4 ? v : null
  } catch {
    return null
  }
}
export function clearProgress(b) {
  for (const index of [0, 1, 2])
    for (const trial of [false, true]) {
      const key = progressKey(b, index, trial)
      if (key) localStorage.removeItem(key)
    }
}
