// Available now already applies all constraints. Show the underlying counters
// separately so an unused daily slot never promises an unavailable lesson.
export const counted = (amount, noun) => `${amount} ${noun}${amount === 1 ? '' : 's'}`
export function quotaText(lessons, daily, text, books, images) {
  return {
    lessons: `${counted(lessons, 'lesson')} available now`,
    requests: `Today · ${counted(daily, 'lesson slot')} left. This month · ${counted(text, 'text request')} left for lessons and stories combined. Retries count. The lower limit applies.`,
    books: `${counted(books, 'new book')} available now`,
    images: `This month · ${counted(images, 'illustration request')} left`,
  }
}
export function storyBlocked(quota) {
  return !quota || quota.textRemaining === 0 || quota.availableBooks === 0 || !!quota.reason
}
export function lessonBlocked(quota) {
  return !!quota && (quota.textRemaining === 0 || quota.planRemaining === 0 || !!quota.planReason)
}
