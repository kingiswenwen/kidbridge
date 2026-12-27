// A deliberate selection in this tab wins over a source lesson's age.
// Undefined means no choice yet. False is an explicit 3–4 selection.
export function lessonAge(selection, source, fallback = false) {
  if (typeof selection?.older === 'boolean') return selection.older
  return typeof source?.older === 'boolean' ? source.older : fallback
}
