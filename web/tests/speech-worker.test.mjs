import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

test('the packaged worker renders non-silent English and Mandarin with only local assets', async () => {
  const read = (file) => readFileSync(new URL('../public/static/kb-speech-v1/' + file, import.meta.url))
  const messages = []
  const ctx = vm.createContext({
    console,
    WorkerGlobalScope: class {},
    location: { href: 'https://test.invalid/worker.js', pathname: '/worker.js' },
    setTimeout,
    clearTimeout,
    performance,
    TextDecoder,
    TextEncoder,
    URL,
    importScripts(path) {
      assert.equal(path, './espeak-ng.js')
      vm.runInContext(read(path).toString(), ctx)
    },
    postMessage(data) {
      messages.push(data)
    },
  })
  ctx.self = ctx
  ctx.fetch = async (path) => {
    assert.equal(path, './espeak-ng.data')
    const bytes = read(path)
    const buffer = vm.runInContext('new ArrayBuffer(' + bytes.length + ')', ctx)
    new Uint8Array(buffer).set(bytes)
    return { ok: true, arrayBuffer: async () => buffer }
  }
  vm.runInContext(read('worker.js').toString(), ctx)
  for (const [id, text, english] of [
    [1, '小兔子数了三朵花。', false],
    [2, 'The rabbit found three blue flowers.', true],
  ]) {
    await ctx.onmessage({ data: { id, text, english } })
    const msg = messages.at(-1)
    assert.equal(msg.id, id)
    assert.equal(msg.rate, 22050)
    assert(msg.pcm.length > 22050)
    assert(msg.pcm.some((x) => Math.abs(x) > 1500))
  }
})
