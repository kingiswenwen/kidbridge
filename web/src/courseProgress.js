import { cleanStats } from './answerStats.js'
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
      if (key) {
        localStorage.removeItem(key)
        try {
          sessionStorage.removeItem(key)
        } catch {
          /* session storage unavailable */
        }
      }
    }
}

// A reload must retain the distinction between an early correction and a
// later challenge. Keep only controlled categories until the tab is closed.
// Family AI summaries are stored separately in the local profile.
export function teachingState(events = {}, challenge) {
  const result = {}
  for (const stage of ['first', 'practice', 'test']) {
    const tag = events?.[stage]
    if (['hour', 'minute', 'short', 'far', 'compare', 'round', 'excess', 'retry'].includes(tag))
      result[stage] = tag
  }
  const stats = cleanStats(events?.stats)
  if (stats) result.stats = stats
  if (Number.isSafeInteger(events?.hints) && events.hints >= 0) result.hints = events.hints
  if ([-1, 0, 1].includes(events?.idea)) result.idea = events.idea
  if (events?.help === true) result.help = true
  return {
    events: result,
    challenge: ['independent', 'corrected', 'supported', 'skipped'].includes(challenge) ? challenge : null,
  }
}
export function readTeaching(key, storage) {
  if (key)
    try {
      const saved = JSON.parse((storage ?? sessionStorage).getItem(key) || 'null')
      return teachingState(saved?.events, saved?.challenge)
    } catch {
      /* No persistent learner history is needed to resume a step. */
    }
  return teachingState()
}
