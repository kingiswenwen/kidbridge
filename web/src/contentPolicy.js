import { checkedPinyinLesson } from '../../server/pinyinLesson.mjs'
import { checkedCountLesson } from '../../server/countLesson.mjs'
import { subjectOf, subjectName, teachingLanguage, instruction } from './topicSubjects.js'
import {
  edition,
  validCover,
  workshopFor,
  arithmeticIntent,
  checkedMathLesson,
  checkedSharingLesson,
} from '../../server/taskBrief.mjs'
export function isLocal(b) {
  return b?.edition === edition && b.origin === 'local' && !b.generationId
}
export function verifiedMath(b) {
  if (b.tasks?.[0]?.lab === 'share' && !arithmeticIntent(b.topic) && !arithmeticIntent(b.custom)) return true
  return checkedMathLesson(b)
}
// Use the same checks when an in-flight generation crosses a deployment
// and when a family reopens a local or synchronized lesson.
export function verifiedFamily(b) {
  return verifiedMath(b) && checkedSharingLesson(b) && checkedPinyinLesson(b) && checkedCountLesson(b)
}
export function currentLesson(b) {
  if (b?.edition !== edition || !validCover(b.cover) || !b.title?.trim() || !b.topic?.trim()) return false
  if (teachingLanguage(b) !== b.en || instruction(b.title) || b.lines?.some(instruction)) return false
  // Older free-form hand positions cannot be verified. Keep the original for
  // adult review/export and require a checked clock before the next handoff.
  if (
    b.familyTrial &&
    workshopFor(b.topic)?.type === 'clock' &&
    !b.tasks?.[0]?.workshop &&
    b.tasks?.[0]?.lab !== 'share'
  )
    return false
  if (b.origin === 'model' && !(b.familyTrial ? verifiedFamily(b) : verifiedMath(b))) return false
  const subject = subjectOf(b.topic)
  if (b.origin === 'adaptive')
    return (
      !b.generationId &&
      !!b.coach?.paths &&
      b.tasks?.length === 2 &&
      b.tasks.every((task) => task.lab === 'share')
    )
  if (isLocal(b)) {
    // Old generic discussions and earlier mismatched topics are export-only.
    return (
      !b.coach &&
      b.tasks?.length === 2 &&
      (b.tasks[0].lab === 'share' ||
        (subject === b.subject && (!subject || subjectOf(b.lines.join(' ')) === subject)))
    )
  }
  if (
    subject &&
    !b.tasks?.[0]?.workshop &&
    b.tasks?.[0]?.lab !== 'share' &&
    subjectOf([b.title, ...(b.lines || [])].join(' ')) !== subject
  )
    return false
  return b.origin === 'model' && !!b.generationId && !!b.coach?.paths && b.tasks?.length === 2
}

// No free-form fields or per-record titles are sent to the archive view.
// Counts describe topic families, not a claim that private copies are identical.
export function archiveGroups(lessons, books, en) {
  const groups = new Map()
  const add = (key, label, topic, book = false) => {
    if (!groups.has(key)) groups.set(key, { key, label, topic, book, count: 0 })
    groups.get(key).count++
  }
  for (const b of lessons) {
    const text = [b.topic, b.title, b.custom, ...(b.lines || [])].join(' ')
    const key = subjectOf(b.topic || b.title) || (/香蕉皮|banana[ -]?(skin|peel)/i.test(text) ? 'peel' : null)
    if (key) add(key, subjectName(key, en), subjectName(key, en))
    else if (b.tasks?.some((t) => t.object === 'banana') || /香蕉|banana/i.test(text))
      add('banana', en ? 'Bananas' : '香蕉主题')
    else add('lesson', en ? 'Other lessons' : '其他课程')
  }
  const characters = new Map()
  for (const book of books) {
    const name = String(book.settings?.name || book.name || '')
      .normalize('NFKC')
      .replace(/[\s-]/g, '')
      .toLocaleLowerCase()
    if (!name) {
      add('books', en ? 'Earlier stories' : '旧版绘本', null, true)
      continue
    }
    if (!characters.has(name)) characters.set(name, characters.size + 1)
    const n = characters.get(name)
    add('books-' + n, (en ? 'Story group ' : '同主角绘本组 ') + n, null, true)
  }
  return [...groups.values()]
}
