export const positionKey = (id) => 'kb-reader-page-v1-' + id
export const languageKey = (en) => 'kb-reader-language-v2-' + (en ? 'en' : 'zh')
export function readingLanguage(siteEnglish, saved) {
  return saved === 'zh' ? false : saved === 'en' ? true : siteEnglish
}
export function resumePage(book, published) {
  try {
    const page = Number((published ? localStorage : sessionStorage).getItem(positionKey(book.id)))
    return Number.isInteger(page) && page > 0 && page < book.pages.length ? page : 0
  } catch {
    return 0
  }
}
export function readingAction(book, published, t) {
  const page = resumePage(book, published)
  if (page === 0) return t('开始阅读', 'Read story')
  return t('继续读 · 第 ' + (page + 1) + ' 页', 'Continue reading · p. ' + (page + 1))
}
