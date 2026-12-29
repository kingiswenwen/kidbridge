import { createElement, use, useEffect, useState } from 'react'

// React.lazy suspends on first render even when an earlier import has finished.
// Share the same promise between navigation intent, route aliases and rendering.
// Only the public JS module is cached, never a session or a rendered page.
export function routeModule(load) {
  let loaded, pending
  let requested = false
  function preload() {
    if (!pending) {
      pending = load().then((module) => (loaded = module))
      // Retry a failed hover on navigation. Once requested, let the route
      // error boundary handle a failed import rather than retrying forever.
      pending.catch(() => {
        if (!requested) pending = null
      })
    }
    return pending
  }
  function page(name = 'default') {
    return function Page(props) {
      requested = true
      const module = loaded || use(preload())
      return createElement(module[name], props)
    }
  }
  return { page, preload }
}

// Allow a quick Suspense retry to finish before announcing a wait. Carry the
// original start through script download, session check and page import.
export function remainingDelay(start, now) {
  return Math.max(0, 350 - (now - start))
}

export function DelayedStatus({ since, children }) {
  const [delay] = useState(() => remainingDelay(since ?? performance.now(), performance.now()))
  const [show, reveal] = useState(delay === 0)
  useEffect(() => {
    if (!delay) return
    const timer = setTimeout(() => reveal(true), delay)
    return () => clearTimeout(timer)
  }, [delay])
  return show ? children : null
}
