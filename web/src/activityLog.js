// Public catalog keys only. Never persist free text, child responses or owner IDs.
import { catalogs, slides, sequences } from './materials.js'
import { featured } from './pictureBooks.js'
import { safeList } from './guide.js'

const key = 'kidbridge-recent-public-v1'
const labels = new Map([
  ...Object.entries({ ...catalogs, activities: [...slides, sequences] }).flatMap(([view, rows]) =>
    rows.map(([id, zh, en]) => [view + '/' + id, [zh, en]]),
  ),
  ...featured.map((book) => ['stories/' + book.id, [book.title, book.english]]),
])
export const recent = () =>
  safeList(key)
    .filter((x) => labels.has(x?.route) && Number.isFinite(x.time) && Math.abs(x.time) < 8e15)
    .slice(0, 12)
export const activityName = (route, t) => t(...labels.get(route))
export function visit(route) {
  if (!labels.has(route)) return
  try {
    localStorage.setItem(
      key,
      JSON.stringify(
        [{ route, time: Date.now() }, ...recent().filter((x) => x.route !== route)].slice(0, 12),
      ),
    )
  } catch {
    /* optional on private browsers */
  }
}
export function clearRecent() {
  localStorage.removeItem(key)
}
