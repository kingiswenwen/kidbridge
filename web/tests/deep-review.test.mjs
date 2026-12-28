import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import {
  readingLanguage,
  languageKey,
  resumePage,
  positionKey,
  readingAction,
} from '../src/readingProgress.js'
import { quotaText, lessonBlocked } from '../src/quotaText.js'
import { lessonCard } from '../src/lessons.js'
import { featured } from '../src/pictureBooks.js'
import { recording } from '../src/narration.js'
import { catalogs, slides, words } from '../src/materials.js'
import { descriptions, forAge } from '../src/guide.js'
import { warmImage, forgetImages, imageReady } from '../src/imageCache.js'
test('filter by actual recommended age, including changes after a larger age', () => {
  for (const rows of [...Object.values(catalogs), slides]) {
    for (const age of [6, 5, 4, 3, 0]) {
      const items = forAge(rows, age)
      assert.deepEqual(
        items,
        rows.filter(([key]) => age === 0 || descriptions[key][0] <= age),
      )
      assert(items.length)
    }
  }
})
test('English library cards keep user input intact without exposing a Chinese prompt', () => {
  const lesson = {
    index: 0,
    en: true,
    mode: 0,
    custom: '请用水果店的故事给孩子讲分配',
    title: '小兔子分香蕉',
    tasks: [{ lab: 'share', object: 'banana', shares: 3, target: 8 }],
  }
  const before = JSON.stringify(lesson)
  const card = lessonCard(lesson, true)
  assert.match(card.title, /8 bananas.*3 friends/)
  assert.doesNotMatch(JSON.stringify(card), /\p{Script=Han}/u)
  assert.notEqual(card.title, card.description)
  assert.equal(JSON.stringify(lesson), before)
})
test('a stored last page still has an explicit resume entry, and language defaults follow the site', (t) => {
  const storage = new Map()
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => storage.get(k) },
  })
  t.after(() =>
    before ? Object.defineProperty(globalThis, 'localStorage', before) : delete globalThis.localStorage,
  )
  assert(readingLanguage(true, null))
  assert(!readingLanguage(true, 'zh'))
  assert(readingLanguage(false, 'en'))
  assert.notEqual(languageKey(false), languageKey(true))
  for (const book of featured) {
    storage.set(positionKey(book.id), String(book.pages.length - 1))
    assert.equal(resumePage(book, true), book.pages.length - 1)
    assert.match(
      readingAction(book, true, (_, en) => en),
      new RegExp('Continue reading.*' + book.pages.length),
    )
    storage.set(positionKey(book.id), '9999')
    assert.equal(resumePage(book, true), 0)
  }
})
test('zero monthly text overrides positive daily lesson slots', () => {
  assert(lessonBlocked({ planRemaining: 8, textRemaining: 0 }))
  assert(lessonBlocked({ planRemaining: 0, textRemaining: 8 }))
  assert(!lessonBlocked({ planRemaining: 1, textRemaining: 8 }))
  assert.equal(quotaText(0, 8, 0, 0, 1).lessons, '0 lessons available now')
})
test('the visible public preview sets cover books, vocabulary, paint and planning', () => {
  const size = (key) => statSync('src/' + key + '.webp').size
  for (const b of featured) {
    assert(size('inline-art/fast-' + (b.id === 'tree' ? '' : b.id + '-') + '0') > 0)
    b.pages.forEach((_, i) => assert(size('book-minis/' + b.id + '-' + (i + 1)) < 13000))
  }
  for (const word of words) assert(size('activity-minis/words-' + word.id) > 0)
  for (const id of ['mix-2', 'mix-6', 'small-cover-en', 'small-cover-zh', 'small-discovery'])
    assert(size('activity-minis/' + id) > 0)
  for (let i = 0; i < 9; i++) assert(size('inline-art/spots-' + i) > 0)
})
test('moon diary ending and both recordings refer only to the spoken promise', () => {
  const end = featured.find((b) => b.id === 'luna').pages.at(-1)
  assert.equal(end.zh, '“明晚，我还来画你！”')
  assert.equal(end.en, '“I’ll draw you again tomorrow night!”')
  for (const en of [true, false]) assert.match(recording('luna', 7, en), /-ending\.mp3$/)
})
test('in-flight and decoded images share one request, and logout discards only private blobs', async (t) => {
  let count = 0
  const old = globalThis.Image
  globalThis.Image = class {
    async decode() {}
  }
  t.after(() => {
    if (old) globalThis.Image = old
    else delete globalThis.Image
  })
  t.mock.method(globalThis, 'fetch', async () => {
    count++
    return new Response(new Uint8Array([1]))
  })
  const url = '/static/kb2-art/mix/6.webp'
  const results = await Promise.all([warmImage(url), warmImage(url)])
  assert(results[0].startsWith('blob:'))
  assert.equal(await warmImage(url), results[0])
  assert.equal(count, 1)
  const secret = '/storybook-images/test/1.png?v=1'
  await warmImage(secret)
  assert(imageReady(secret))
  forgetImages()
  assert(!imageReady(secret))
  assert(imageReady(url))
})

test('a failed public decode gets one shared fresh request, private images get no automatic retry', async (t) => {
  const old = globalThis.Image
  let n = 0
  globalThis.Image = class {
    async decode() {
      if (++n === 1) throw Error('bad cached image')
    }
  }
  t.after(() => {
    if (old) globalThis.Image = old
    else delete globalThis.Image
  })
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push(options.cache)
    return new Response(new Uint8Array([1]), { status: url.startsWith('/static/') ? 200 : 503 })
  })
  const url = '/static/test-failed-decode.webp'
  const [a, b] = await Promise.all([warmImage(url), warmImage(url)])
  assert(a && b === a)
  assert.equal(await warmImage('/storybook-images/test-missing/1.png'), null)
  assert.deepEqual(requests, ['force-cache', 'reload', 'no-store'])
})
