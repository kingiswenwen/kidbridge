import React, { useEffect, useState } from 'react'
import { Picture } from './Commons'
import { imageSource } from './library'

const cache = new Map()
const isPrivate = (url) => url.startsWith('/storybook-images/')
export function previewSource(url) {
  return isPrivate(url) ? url + (url.includes('?') ? '&' : '?') + 'preview=read' : url
}
export function imageReady(url) {
  return !!cache.get(url)?.decoded
}
const root = '/static/kb2-art/fast/'
export const coverFor = (book) => root + (book.id === 'tree' ? '' : book.id + '-') + '0.webp'
export function pageFor(book, i) {
  const page = book.pages[i]
  return ['tree', 'boots'].includes(book.id)
    ? root + 'page-' + (book.id === 'tree' ? '' : 'boots-') + (i + 1) + '.webp'
    : imageSource(page)
}
export function forgetImages(id = '') {
  for (const [url, entry] of cache)
    if (url.startsWith('/storybook-images/' + id)) {
      cache.delete(url)
      entry.controller.abort()
      if (entry.blob) URL.revokeObjectURL(entry.blob)
    }
}
// Share in-flight downloads across the editor, reader and shelf. Private copies
// are memory-only, versioned and discarded on sign-out or deletion.
export function warmImage(url, priority = 'low') {
  if (!url) return Promise.resolve()
  let entry = cache.get(url)
  if (entry) {
    cache.delete(url)
    cache.set(url, entry)
    return entry.ready
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 14000)
  entry = { controller }
  cache.set(url, entry)
  entry.ready = fetch(previewSource(url), {
    signal: controller.signal,
    priority,
    credentials: 'same-origin',
    cache: url.startsWith('/static/') ? 'force-cache' : 'no-store',
  })
    .then(async (res) => {
      if (res.status === 401 && isPrivate(url)) window.dispatchEvent(new Event('kb-expired'))
      if (!res.ok) throw Error('image')
      const bytes = await res.blob()
      if (cache.get(url) !== entry) return
      const blob = URL.createObjectURL(bytes)
      entry.blob = blob
      const img = new Image()
      img.src = blob
      await img.decode?.()
      if (cache.get(url) !== entry) return null
      entry.decoded = blob
      for (const [key, old] of cache) {
        if (cache.size <= 24) break
        if (
          !old.users &&
          old.decoded &&
          !(key.includes('/fast/') && key.endsWith('0.webp') && !key.includes('page-')) &&
          old !== entry
        ) {
          cache.delete(key)
          URL.revokeObjectURL(old.blob)
        }
      }
      return blob
    })
    .catch(() => {
      if (cache.get(url) === entry) cache.delete(url)
      if (entry.blob) URL.revokeObjectURL(entry.blob)
      return null
    })
    .finally(() => clearTimeout(timer))
  return entry.ready
}
export function BookImage({ src, ...props }) {
  return <Cached key={src} src={src} {...props} />
}
function Cached({ src, priority, english, reader, thumbnail, ...props }) {
  const [miniFailed, noMini] = useState(false)
  const mini = thumbnail || (isPrivate(src) && src + (src.includes('?') ? '&' : '?') + 'preview=tiny')
  const [ready, set] = useState(() => cache.get(src)?.decoded)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let active = true
    warmImage(src, priority ? 'high' : 'auto').then((url) => {
      if (active) set(url)
    })
    const entry = cache.get(src)
    if (entry) entry.users = (entry.users || 0) + 1
    return () => {
      active = false
      if (entry) entry.users--
    }
  }, [src, priority, attempt])
  if (ready === null) {
    if (!reader) return <Picture {...props} priority src={previewSource(src)} />
    return (
      <button
        className="bookSkeleton secondary"
        onClick={() => {
          set(undefined)
          retry((n) => n + 1)
        }}
      >
        {english ? 'Retry illustration' : '重新加载插画'}
      </button>
    )
  }
  // Let the browser start the small version at mount, before the full fetch.
  // Only the decoded reading image can unlock continuous narration.
  if (!ready && mini && !miniFailed)
    return (
      <img
        {...props}
        className={(props.className || '') + ' artReady'}
        data-preview="tiny"
        src={mini}
        fetchPriority={priority ? 'high' : 'auto'}
        onError={() => noMini(true)}
      />
    )
  if (!ready)
    return (
      <span role="status" className="bookSkeleton skeleton">
        {(english ?? document.documentElement.lang === 'en') ? 'Loading illustration…' : '正在加载插画……'}
      </span>
    )
  return <Picture {...props} priority src={ready} />
}
