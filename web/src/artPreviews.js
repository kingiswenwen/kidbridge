import { warmImage } from './imageCache'
// Only project-owned public illustrations are embedded. Private images stay
// behind the authenticated, versioned reader endpoint.
const base = '/static/kb2-art/'
const minis = new Map()
export function registerPreviews(files) {
  for (const [file, uri] of Object.entries(files)) minis.set(file.split('/').at(-1), uri)
}
registerPreviews(
  import.meta.glob('./inline-art/*.webp', { eager: true, query: '?inline', import: 'default' }),
)
export function thumbnail(src) {
  return src?.startsWith(base) ? minis.get(src.slice(base.length).replaceAll('/', '-')) : undefined
}
export function displaySource(src) {
  if (!src?.startsWith(base)) return src
  const name = src.slice(base.length)
  if (/^[1-8]\.webp$/.test(name)) return base + 'fast/page-' + name
  if (name === '0.webp') return base + 'fast/0.webp'
  if (/^(boots|moon|mix|luna)\/0\.webp$/.test(name)) return base + 'fast/' + name.replace('/', '-')
  if (['share.webp', 'discovery.webp'].includes(name)) return base + 'fast/' + name
  if (name === 'small/discovery.webp') return base + 'fast/discovery.webp'
  return src
}
export function warmArt(src) {
  const file = displaySource(src)
  if (file?.startsWith(base)) return warmImage(file)
}
