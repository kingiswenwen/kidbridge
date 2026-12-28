import { clearProgress } from './courseProgress.js'
import { profileKey, settingKey } from './learning.js'
import { edition } from '../../server/taskBrief.mjs'
import { bookKey, courseKey, preferenceKey, favoriteKey, updateItem, safeList } from './guide.js'

export const isBookId = (id) => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)
export function validBook(b) {
  return !!(
    b &&
    isBookId(b.id) &&
    typeof b.title === 'string' &&
    Array.isArray(b.pages) &&
    b.pages.length > 0 &&
    b.pages.length <= 10 &&
    b.pages.every(
      (p, i) =>
        p &&
        typeof p.zh === 'string' &&
        (!p.en || typeof p.en === 'string') &&
        (!p.imageUrl || p.imageUrl === '/storybook-images/' + b.id + '/' + i + '.png'),
    )
  )
}
export const shelf = () => safeList(bookKey).filter(validBook)
export const finished = (b) => b.pages.filter((p) => p.imageUrl).length
export const currentBook = (b) => b?.edition === edition && !!b.generationId && !b.erased
export const approvedBook = (b) =>
  currentBook(b) &&
  isComplete(b) &&
  b.pages.every((p) => p.zh?.trim() && (!b.bilingual || p.en?.trim()) && p.checkedVersion === imageSource(p))
export const isComplete = (b) => finished(b) === b.pages.length
export function writeBook(book, { create = false, remove = false } = {}) {
  if (!validBook(book)) throw new Error('invalid')
  // A status request finishing after the user deleted a local draft cannot bring it back.
  if (!create && !shelf().some((b) => b.id === book.id)) return false
  updateItem(bookKey, book, remove)
  return true
}
export function mergeImages(book, info) {
  if (!Array.isArray(info?.urls) || info.urls.length !== book.pages.length) throw Error('invalid')
  const pages = book.pages.map((p, i) => {
    const expected = '/storybook-images/' + book.id + '/' + i + '.png'
    if (info.urls[i] && info.urls[i] !== expected) throw Error('invalid')
    return { ...p, imageUrl: info.urls[i] || '', version: info.versions?.[i] || 0 }
  })
  return {
    ...book,
    pages,
    started: book.started || !!info.started || !!info.running || info.urls.some(Boolean),
  }
}
// The site preserves unrelated apps, preferences and private drafts on shared browsers.
export function clearLocal(owner) {
  const list = JSON.parse(localStorage.getItem(courseKey) || '[]')
  if (!Array.isArray(list)) throw Error('invalid')
  for (const lesson of list) clearProgress(lesson)
  if (owner) {
    localStorage.removeItem(courseKey)
    localStorage.removeItem(bookKey)
  } else
    localStorage.setItem(
      courseKey,
      JSON.stringify(
        list.filter((b) => b?.tasks && !b.familyTrial && !['local', 'adaptive'].includes(b.origin)),
      ),
    )
  for (const i of [0, 1, 2]) localStorage.removeItem('kb-sync-v1-' + i)
  localStorage.removeItem(profileKey)
  localStorage.removeItem(settingKey)
  localStorage.removeItem(favoriteKey)
  localStorage.removeItem(preferenceKey)
  localStorage.removeItem('kb-reader-language-v1')
  for (const id of ['tree', 'boots', 'luna', 'mix', 'moon'])
    localStorage.removeItem('kb-reader-page-v1-' + id)
  window.dispatchEvent(new Event('kb-library'))
}
export function publicLink(route) {
  const u = new URL('/', location.origin)
  u.searchParams.set('lang', document.documentElement.lang.startsWith('en') ? 'en' : 'zh')
  u.hash = route
  return u.href
}

export function imageSource(page) {
  return page?.imageUrl && page.version ? page.imageUrl + '?v=' + page.version : page?.imageUrl
}
