import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { Script } from 'node:vm'
import { lessons } from '../../scripts/courseware/lessons.mjs'
import routes from '../helpers/h5-routes.cjs'

const root = new URL('../../src/static/h5/courseware/', import.meta.url)
test('the H5 catalog has exactly ten standalone files', () => {
  assert(routes.some(route => route.path === 'pages/courseware/index'))
  assert.equal(new Set(lessons.map(item => item.slug)).size, 10)
  assert.deepEqual(readdirSync(root).filter(name => name.endsWith('.html')).sort(),
    lessons.map(item => item.slug + '.html').sort())
})

for (const lesson of lessons) {
  test(lesson.slug + ' has three playable steps, offline audio and a safe retry', () => {
    const html = readFileSync(new URL(lesson.slug + '.html', root), 'utf8')
    assert(!/<(?:script|link|img|iframe|audio|video|source)\b[^>]*\b(?:href|src)=|@import|url\(/i.test(html))
    assert(html.includes("default-src 'none'"))
    assert.equal(lesson.steps.length, 3)
    const messages = []
    const elements = Object.fromEntries(['action','words','stars','back','repeat','scene'].map(id =>
      [id, { setAttribute() {}, classList: { add() {} }, lastChild: { style: {} } }]))
    const origin = 'https://example.test'
    class Audio {
      constructor(data) { assert.match(data, /^data:audio\/(wav|mpeg);base64,/) }
      play() { return Promise.resolve() }
      pause() {}
    }
    const script = new Script(html.match(/<script>([\s\S]+)<\/script>/)[1])
    const context = {
      window: { addEventListener() {} }, location: { origin }, Audio,
      parent: { postMessage(message, target) {
        assert.equal(target, origin)
        assert.equal(message.slug, lesson.slug)
        messages.push(message)
      } },
      document: { getElementById: id => elements[id] }
    }
    script.runInNewContext(context)
    const { action, words, scene, repeat, back } = elements
    for (const [i, [prompt,,target,,answer]] of lesson.steps.entries()) {
      assert.equal(action.textContent, target)
      assert.equal(words.textContent, prompt)
      scene.onclick()
      assert.match(words.textContent, /虚线框/)
      repeat.onclick()
      assert.equal(messages.at(-1).text, prompt)
      action.onclick()
      assert.equal(words.textContent, answer)
      assert.equal(messages.filter(m => m.type === 'progress').length, i + 1)
      action.onclick()
    }
    assert.equal(words.textContent, lesson.steps[0][0])
    assert.deepEqual(messages.filter(m => m.type === 'progress').map(m => m.stars), [1,2,3])
    back.onclick()
    assert.equal(messages.at(-1).type, 'back')
    messages.length = 0
    context.location.hash = '#mute'
    script.runInNewContext({ ...context, Audio: class extends Audio {
      play() { assert.fail('muted course triggered playback') }
    } })
    action.onclick()
    assert.deepEqual(messages.map(m => m.type), ['progress'])
  })
}
