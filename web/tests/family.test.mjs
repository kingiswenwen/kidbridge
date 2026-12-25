import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { catalogs, slides, words, initials, vowels, tones, subjects } from '../src/materials.js'
import {
  ageOrder,
  descriptions,
  parseRoute,
  localeFor,
  validLesson,
  courseKey,
  bookKey,
  favoriteKey,
  preferenceKey,
  oldActivities,
  spot,
} from '../src/guide.js'
import { clearLocal, shelf, mergeImages, validBook, writeBook, isComplete } from '../src/library.js'
import { createLesson } from '../src/lessons.js'
import { freshDeck } from '../src/gameRules.js'
import { createSpeaker, clipFor, phoneticClip } from '../src/speech.js'

test('default region and explicit language preferences are independent', () => {
  assert.equal(localeFor('', null, 'international'), 'en')
  assert.equal(localeFor('?lang=zh', null, 'international'), 'zh')
  assert.equal(localeFor('', null, 'domestic'), 'zh')
  assert.equal(localeFor('?lang=no', 'en', 'domestic'), 'en')
  assert.equal(localeFor('?lang=zh', 'en', 'domestic'), 'zh')
})
test('public catalog has distinct practice, exploration and story routes with ages and materials', () => {
  const routes = new Set()
  for (const [name, list] of Object.entries({ ...catalogs, activities: slides })) {
    for (const [slug] of list) {
      const [age, minutes, zh, en, art] = descriptions[slug]
      assert([3, 4, 5, 6].includes(age) && minutes > 0 && zh && en && art !== undefined)
      assert(!routes.has(slug))
      routes.add(slug)
      assert.deepEqual(parseRoute('#/' + name + '/' + slug), [name, slug])
    }
    const sorted = ageOrder(list, 3)
    assert.deepEqual(
      sorted,
      list.filter(([s]) => descriptions[s][0] <= 3).concat(list.filter(([s]) => descriptions[s][0] > 3)),
    )
  }
  assert.deepEqual(parseRoute(''), ['home', ''])
  for (const [id, dest] of Object.entries(oldActivities)) {
    const [name, activity] = parseRoute('#activities/' + id)
    assert.equal(name + '/' + activity, dest)
    assert(catalogs[name].some(([v]) => v === activity))
  }
  for (const file of [
    ...subjects.map((s) => spot(s[3])),
    ...Array.from({ length: 9 }, (_, i) => spot(i)),
    ...['0', '1', '2', '3'].map((i) => '/static/kb2-art/growth/' + i + '.webp'),
  ])
    assert(existsSync('public' + file), file)
})
test('vocabulary deck covers every picture once, without recording an answer history', () => {
  for (let i = 0; i < 80; i++) {
    const order = freshDeck(words.length, i % words.length)
    assert.notEqual(order[0], i % words.length)
    assert.deepEqual(new Set(order), new Set(words.map((w) => w.id)))
  }
})
test('local audio for Mandarin examples, numbers and English words resolves', () => {
  for (const [mode, rows] of [
    ['vowels', vowels],
    ['initials', initials],
    ['tone', tones],
  ]) {
    const ids = rows.map((row, index) => phoneticClip(mode, row[0], index))
    assert.equal(new Set(ids).size, rows.length)
    for (const path of ids) assert(existsSync('public' + path), path)
  }
  const en = words.map((w) => clipFor(w.en, true)).filter(Boolean)
  assert.equal(en.length, 32)
  for (const path of en) assert(existsSync('public' + path), path)
  for (let n = 1; n <= 10; n++)
    for (const lang of [false, true]) assert(existsSync('public' + clipFor(String(n), lang)))
})
test('a stopped narration cannot turn a page, clips can fall back, empty engines report failure', () => {
  const utterances = []
  class Voice {
    constructor(line) {
      this.text = line
    }
  }
  class Failing {
    pause() {}
    play() {
      this.onerror()
    }
  }
  let time = 0
  const engine = createSpeaker({
    performance: { now: () => time },
    Audio: Failing,
    SpeechSynthesisUtterance: Voice,
    speechSynthesis: {
      cancel() {},
      speak(v) {
        utterances.push(v)
        v.onstart()
      },
    },
  })
  let ended = 0
  engine.speak('apple', true, { onEnd: () => ended++ })
  const old = utterances[0].onend
  assert.equal(engine.snapshot().status, 'playing')
  engine.speak('中文', false, { onEnd: () => ended++ })
  old()
  assert.equal(ended, 0)
  assert.equal(utterances[1].lang, 'zh-CN')
  assert.equal(engine.snapshot().line, '中文')
  time += 1400
  utterances[1].onend()
  assert.equal(ended, 1)
  assert.equal(engine.snapshot().status, 'idle')
  engine.speak('stop', true, { onEnd: () => ended++ })
  const finish = utterances[2].onend
  engine.stop()
  finish()
  assert.equal(ended, 1)
  let failed = false
  const absent = createSpeaker({})
  assert.equal(absent.speak('apple', true, { onError: () => (failed = true) }), false)
  assert(failed)
  assert.equal(absent.snapshot().status, 'unavailable')
  absent.stop()
})
test('safe library parsing, stale job replies and owner-only clearing', (t) => {
  const saved = new Map()
  globalThis.localStorage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, str) => saved.set(key, str),
    removeItem: (key) => saved.delete(key),
  }
  globalThis.window = new EventTarget()
  t.after(() => {
    delete globalThis.localStorage
    delete globalThis.window
  })
  const demo = createLesson({ mode: 0, en: false, index: 0, topic: '', custom: '', older: false })
  assert(validLesson(demo))
  assert(!validLesson({ ...demo, index: 3 }))
  assert(!validLesson({ ...demo, art: [0] }))
  const id = crypto.randomUUID()
  const draft = { id, title: '测试绘本', pages: [{ zh: '一颗种子', en: 'A seed' }] }
  assert(validBook(draft))
  const bad = { ...draft, pages: [{ zh: '例子', imageUrl: 'https://example.org/test' }] }
  assert(!validBook(bad))
  saved.set(bookKey, 'broken')
  assert.throws(() => writeBook(draft, { create: true }))
  assert.equal(saved.get(bookKey), 'broken')
  saved.delete(bookKey)
  assert(writeBook(draft, { create: true }))
  assert.throws(() => mergeImages(draft, { urls: ['/other'] }))
  const ready = mergeImages(draft, { urls: ['/storybook-images/' + id + '/0.png'], versions: [137] })
  assert(isComplete(ready))
  assert(writeBook(ready))
  assert.equal(shelf()[0].pages[0].version, 137)
  const privateLesson = {
    ...demo,
    tasks: [
      { kind: 'count', amount: 2 },
      { kind: 'count', amount: 3 },
    ],
  }
  saved.set(courseKey, JSON.stringify([demo, privateLesson]))
  saved.set(favoriteKey, '["math/count"]')
  saved.set(preferenceKey, '{"age":4}')
  saved.set('another-app', 'kept')
  clearLocal(false)
  assert.deepEqual(JSON.parse(saved.get(courseKey)), [privateLesson])
  assert.equal(shelf().length, 1)
  assert(!saved.has(favoriteKey) && !saved.has(preferenceKey))
  clearLocal(true)
  assert(!writeBook(ready))
  assert.deepEqual(shelf(), [])
  assert.deepEqual([...saved.keys()], ['another-app'])
})

test('an immediate system speech completion is silent and never advances a book', () => {
  let turns = 0,
    errors = 0,
    now = 250
  const speaker = createSpeaker({
    performance: { now: () => now },
    SpeechSynthesisUtterance: class {},
    speechSynthesis: {
      speak(u) {
        u.onstart()
        now += 12
        u.onend()
      },
      cancel() {},
    },
  })
  const ok = speaker.speak('一粒种子会长出一棵树吗？', false, {
    onEnd: () => turns++,
    onError: () => errors++,
  })
  assert.equal(ok, false)
  assert.equal(turns, 0)
  assert.equal(errors, 1)
  assert.equal(speaker.snapshot().status, 'unavailable')
})

test('narrations only reference published content, preserving the complete text edition', async () => {
  const { recording, isAbridged } = await import('../src/narration.js')
  for (const id of [crypto.randomUUID(), 'tree', '..', 'constructor', '__proto__'])
    assert.equal(recording(id, 0, false), null)
  const audio = new Set()
  let short = 0
  for (const id of ['moon', 'luna', 'mix']) {
    for (const en of [false, true]) {
      for (let i = 0; i < 8; i++) {
        const file = recording(id, i, en)
        assert(file && existsSync('public' + file), file)
        audio.add(file)
        if (isAbridged(id, i, en)) {
          assert(!en)
          short++
        }
      }
    }
    assert.equal(recording(id, 8, true), null)
    assert.equal(recording(id, -1, false), null)
  }
  assert.equal(short, 5)
  assert.equal(audio.size, 48)
})
