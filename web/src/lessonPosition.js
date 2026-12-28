import { courseProgress } from './courseProgress.js'
import { useLayoutEffect, useState } from 'react'
import { division } from '../../server/taskBrief.mjs'

// A cursor belongs to the current history entry. Never copy lesson text, guesses,
// a user's board or identifiers into it. Opening the lesson again starts fresh.
export function stepCursor(kind, page, { support = false, applying = false, outcomes = {} } = {}) {
  const state = { kind, page }
  if (kind === 'coach') {
    state.support = !!support
    state.applying = page >= 2 && !!applying
  }
  const keys = kind === 'coach' ? ['first', 'practice', 'test'] : kind === 'lesson' ? ['1', '2'] : []
  state.completed = keys.filter((k) => outcomes[k] === true)
  state.skipped = keys.filter((k) => outcomes[k] === false)
  return state
}
export function readCursor(kind, cursor) {
  if (
    cursor?.kind !== kind ||
    !Number.isInteger(cursor.page) ||
    cursor.page < 0 ||
    cursor.page > (kind === 'preview' ? 3 : 4)
  )
    return { page: 0, outcomes: {} }
  const outcomes = {}
  for (const key of kind === 'coach' ? ['first', 'practice', 'test'] : ['1', '2']) {
    if (Array.isArray(cursor.completed) && cursor.completed.includes(key)) outcomes[key] = true
    if (Array.isArray(cursor.skipped) && cursor.skipped.includes(key)) outcomes[key] = false
  }
  return {
    page: cursor.page,
    outcomes,
    support: cursor.support === true,
    applying: cursor.page >= 2 && cursor.applying === true,
  }
}
export function usePosition(kind, key = null) {
  const [start] = useState(() =>
    readCursor(
      kind,
      key
        ? courseProgress(key)
        : performance.getEntriesByType?.('navigation')[0]?.type === 'reload'
          ? history.state?.kbStep
          : null,
    ),
  )
  const [page, setPage] = useState(start.page)
  return [page, setPage, start]
}
export function useCheckpoint(kind, page, details, key = null) {
  const { support, applying, outcomes, attemptRef } = details ?? {}
  useLayoutEffect(() => {
    try {
      if (key) {
        const saved = attemptRef || (page === 4 ? courseProgress(key)?.ref : null)
        localStorage.setItem(
          key,
          JSON.stringify({
            ...stepCursor(kind, page, { support, applying, outcomes }),
            updated: Date.now(),
            ...(saved && { ref: saved }),
          }),
        )
      }
      if (key) window.dispatchEvent(new Event('kb-sync-step'))
      history.replaceState(
        { ...history.state, kbStep: stepCursor(kind, page, { support, applying, outcomes }) },
        '',
        location.href,
      )
    } catch {
      /* Private browsing can disable history updates. The lesson still works. */
    }
  }, [kind, page, support, applying, outcomes, key, attemptRef])
}

// Only a screen left via the success button can contribute to the recap.
// Rebuild the teaching example from the verified lesson, never from stored answers.
export function exampleFor(task) {
  const { lab, target } = task
  let value
  if (lab === 'share') value = division(target, task.shares ?? 2).plates
  else if (lab === 'moon') value = { crescent: 1, half: 2, full: 4 }[target]
  else if (lab === 'paint')
    value = { green: ['blue', 'yellow'], orange: ['yellow', 'red'], purple: ['blue', 'red'] }[target]
  else if (lab === 'seed') value = { day: 3, wet: [target === 'left', target === 'right'] }
  else if (lab === 'shadow') value = target === 'big' ? 0 : 4
  else if (task.kind === 'compare') value = [task.a, task.b]
  else value = task.amount ?? task.answer
  return { task, value }
}
export function recapFromCursor(outcomes, first, practice, test) {
  const completed = [outcomes.first && first, outcomes.practice && practice, outcomes.test && test].filter(
    Boolean,
  )
  if (!completed.length) return null
  const result = exampleFor(completed[0])
  if (completed.length > 1) result.second = exampleFor(completed.at(-1))
  return result
}
