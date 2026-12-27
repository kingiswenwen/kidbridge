import { edition, validCover } from '../../server/taskBrief.mjs'
export function isLocal(b) {
  return b?.edition === edition && b.origin === 'local' && !b.generationId
}
export function currentLesson(b) {
  if (b?.edition !== edition || !validCover(b.cover) || !b.title?.trim() || !b.topic?.trim()) return false
  if (isLocal(b))
    return (
      !b.coach &&
      (!!b.tasks ||
        (Array.isArray(b.prompts) &&
          b.prompts.length === 2 &&
          b.prompts.every(
            (row) =>
              Array.isArray(row) && row.length === 2 && row.every((s) => typeof s === 'string' && s.trim()),
          )))
    )
  return b.origin === 'model' && !!b.generationId && !!b.coach?.paths && b.tasks?.length === 2
}
