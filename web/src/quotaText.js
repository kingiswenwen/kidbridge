// All quota nouns here have a regular English plural. The counter itself
// comes from the server; this helper only formats the display.
export const counted = (amount, noun) => `${amount} ${noun}${amount === 1 ? '' : 's'}`
export function quotaText(lessons, daily, text, books, images) {
  return {
    lessons: `Up to ${counted(lessons, 'more lesson')} today`,
    requests: `${counted(daily, 'daily slot')} and ${counted(text, 'monthly text request')} left across lessons and stories. The lower limit applies. Retries also use requests.`,
    books: `Up to ${counted(books, 'more book')} today`,
    images: `${counted(images, 'illustration request')} available this month`,
  }
}
