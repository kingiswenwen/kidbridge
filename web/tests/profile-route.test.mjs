import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('the first profile render includes local controls while private content still waits', async (t) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const location = new URL('https://kidbridge.wynsunny.top/#family')
  const globals = {
    location,
    document: { querySelector: () => null },
    window: { addEventListener() {}, removeEventListener() {} },
    history: { state: {} },
    localStorage: { getItem: () => null },
    sessionStorage: { getItem: () => null },
  }
  for (const [name, value] of Object.entries(globals)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value })
    t.after(() => {
      if (before) Object.defineProperty(globalThis, name, before)
      else delete globalThis[name]
    })
  }
  // Rendering only the first frame catches even a short-lived Suspense fallback.
  for (const [query, heading] of [
    ['', 'Learning profiles'],
    ['?lang=zh', '学习档案'],
  ]) {
    location.search = query
    location.hash = '#family'
    const { App } = await vite.ssrLoadModule('/src/App.jsx' + query)
    const render = () => renderToStaticMarkup(createElement(App))
    const html = render()
    assert.ok(html.includes('<h1>' + heading + '</h1>'))
    assert.match(html, /role="combobox"/)
    assert.doesNotMatch(html, /class="routeWait"/)
    location.hash = '#library'
    assert.match(render(), /class="routeWait"/)
  }
})
