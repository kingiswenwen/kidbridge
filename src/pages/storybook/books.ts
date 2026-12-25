export const styles = { cartoon: '卡通', watercolor: '水彩', ink: '国风' }
export type Style = keyof typeof styles
export type Form = {
  name: string
  idea: string
  ageGroup: '3-4' | '5-6'
  pages: number
  style: Style
  bilingual: boolean
}
export type Scene = { zh: string; en?: string }
export type Book = {
  id: string
  title: string
  name: string
  style: Style
  bilingual: boolean
  pages: (Scene & { imageUrl: string })[]
  createdAt: number
  ageGroup: Form['ageGroup']
  current: number
  started: boolean
}
export type Quota = {
  daily: number
  monthly: number
  reason: string
  imageReason: string
  imageRemaining: number
}
export type Status = { running: boolean; message: string; urls: string[] }
export const offline = '生成服务暂不可用，已保存的绘本可以继续阅读'
const key = 'kidbridge-storybooks-v1'

export function shelf(): Book[] {
  const books = JSON.parse(localStorage.getItem(key) || '[]')
  if (!Array.isArray(books)) throw new Error('绘本架数据异常，请保留本机数据')
  return books
}
function write(books: Book[]) {
  try {
    localStorage.setItem(key, JSON.stringify(books))
  } catch {
    throw new Error('本机空间不足，请释放空间后重试')
  }
}
export function save(book: Book) {
  const books = shelf()
  const i = books.findIndex((item) => item.id === book.id)
  if (i === -1) books.unshift(book)
  else books[i] = book
  write(books)
}
export function remove(id: string) {
  write(shelf().filter((book) => book.id !== id))
}
export function done(book: Book) {
  return book.pages.filter((page) => page.imageUrl).length
}
export function go(route: 'read' | 'create', id = '') {
  uni.navigateTo({ url: '/pages/storybook/' + route + '?id=' + encodeURIComponent(id) })
}
export async function api<T>(path: string, data?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch('/api/storybook/' + path, {
      cache: 'no-store',
      signal: AbortSignal.timeout(100000),
      ...(data
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
        : {}),
    })
  } catch {
    throw new Error(offline)
  }
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error(offline)
  const result = await response.json()
  if (!response.ok) throw new Error(result.message || offline)
  return result
}
export function paint(book: Book, page?: number) {
  return api<Status>('images', {
    storyId: book.id,
    style: book.style,
    page,
    scenes: book.pages.map(({ zh, en }) => ({ zh, en })),
  })
}
export function applyStatus(book: Book, status: Status) {
  status.urls.forEach((url, i) => {
    if (url === '/storybook-images/' + book.id + '/' + i + '.png') book.pages[i].imageUrl = url
  })
  if (shelf().some((item) => item.id === book.id)) save(book)
}
