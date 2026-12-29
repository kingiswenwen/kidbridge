import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToReadableStream, renderToStaticMarkup } from 'react-dom/server'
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
    document: {
      documentElement: { dataset: {} },
      querySelector: (selector) =>
        selector === 'meta[name=kidbridge-release]' ? { content: 'abcdef1234' } : null,
    },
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
    assert.doesNotMatch(html, /<select\b|role="combobox"/)
    for (const label of query
      ? ['本机学习档案', '档案年龄', '喜欢的情境']
      : ['Local learner', 'Profile age', 'Favorite setting']) {
      assert.ok(html.includes('aria-label="' + label + '" role="radiogroup"'))
    }
    assert.equal(html.match(/role="radio" aria-checked="true"/g)?.length, 3)
    assert.ok(html.includes((query ? '版本' : 'Version') + ' abcdef1'))
    assert.doesNotMatch(html, /class="routeWait"/)
    for (const [path, title] of [
      ['library', query ? '我的内容' : 'My content'],
      ['stories', query ? '绘本馆' : 'Stories'],
      ['subjects', query ? '学科乐园' : 'Subjects'],
    ]) {
      location.hash = '#' + path
      assert.doesNotMatch(render(), /class="routeWait"|loadingPanel/)
      // Resolve only the public page JS. The private session remains pending.
      const stream = await renderToReadableStream(createElement(App))
      await stream.allReady
      await stream.cancel()
      const ready = render()
      assert.ok(ready.includes('<h1>' + title + '</h1>'), path)
      assert.doesNotMatch(ready, /class="routeWait"|loadingPanel/)
    }
    location.hash = '#library/books'
    assert.doesNotMatch(render(), /class="routeWait"|<h1>/)
    document.documentElement.dataset.launchStart = performance.now() - 500
    assert.match(render(), query ? /我的内容加载中……/ : /Loading my content…/)
    location.hash = '#library'
    const waitingForSession = render()
    assert.match(waitingForSession, /loadingPanel/)
    assert.doesNotMatch(waitingForSession, /暂无新版作品|No current drafts/)
    delete document.documentElement.dataset.launchStart
  }
})
