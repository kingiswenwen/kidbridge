import { useEffect, useState } from 'react'
const cache = new Map()
export const isPrivate = (url) => url.startsWith('/storybook-images/')
export function previewSource(url) {
  return isPrivate(url) ? url + (url.includes('?') ? '&' : '?') + 'preview=read' : url
}
export function imageReady(url) {
  return !!cache.get(url)?.decoded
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
  let controller = new AbortController()
  const publicArt = url.startsWith('/static/')
  entry = { controller }
  cache.set(url, entry)
  async function load(retry) {
    const timer = setTimeout(() => controller.abort(), 14000)
    try {
      const res = await fetch(previewSource(url), {
        signal: controller.signal,
        priority,
        credentials: 'same-origin',
        cache: retry ? 'reload' : publicArt ? 'force-cache' : 'no-store',
      })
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
        if (cache.size <= 36) break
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
    } catch {
      if (entry.blob) URL.revokeObjectURL(entry.blob)
      entry.blob = null
      if (cache.get(url) !== entry) return null
      // Retry public assets once, bypassing a stale or undecodable cached response.
      if (publicArt && !retry) {
        controller = new AbortController()
        entry.controller = controller
        return load(true)
      }
      cache.delete(url)
      return null
    } finally {
      clearTimeout(timer)
    }
  }
  entry.ready = load(false)
  return entry.ready
}
export function useDecodedImage(src, priority) {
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
  useEffect(() => {
    if (ready !== null || !src.startsWith('/static/')) return
    const reconnect = () => {
      set(undefined)
      retry((n) => n + 1)
    }
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [ready, src])
  return [
    ready,
    () => {
      set(undefined)
      retry((n) => n + 1)
    },
  ]
}
