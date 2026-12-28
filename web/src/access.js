// A failed session read is not a sign-out. Keep private routes in place
// until the owner can authenticate again, without exposing saved titles.
export function resumeAfterLogin(hash) {
  return /^#\/?(?:library|plan|outline|lesson-review|parent-check|parent-preview|preview|trial|play|read|studio|stories|account|data|create)(?:[/\?]|$)/.test(
    hash,
  )
}
export function homeChoice({ live, blocked, tailored }) {
  if (live && !blocked) return 'ai'
  return tailored ? 'sample' : 'template'
}
