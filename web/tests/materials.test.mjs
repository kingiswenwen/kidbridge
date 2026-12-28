import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { groups, roundFor, choices, catalogs, initials, vowels, words, slides } from '../src/materials.js'
import { featured } from '../src/catalog.js'
import { booksForAge } from '../src/pictureBooks.js'
import { ageHint } from '../src/guide.js'

test('the featured book and shelf use the same inclusive age range', () => {
  const boots = featured.find((book) => book.id === 'boots')
  assert.deepEqual(booksForAge(null), featured)
  assert.equal(ageHint(boots.age, false, boots.maxAge), '3–6 岁')
  assert.equal(ageHint(boots.age, true, boots.maxAge), 'Ages 3–6')
  for (const age of [3, 4, 5, 6]) assert.ok(booksForAge(age).includes(boots))
  assert.deepEqual(booksForAge(7), featured.filter((book) => book !== boots))
  assert.ok(booksForAge(3).every((book) => book.age === 3))
})

test('illustrations, five bilingual books and activity links resolve', () => {
  assert.equal(words.length, 32)
  assert.equal(new Set(words.map((w) => w.en)).size, words.length)
  assert.equal(groups.length, 8)
  assert.deepEqual(
    groups.flatMap((g) => g[2]),
    words.map((w) => w.id),
  )
  assert.deepEqual(
    Object.values(catalogs).map((list) => list.length),
    [9, 6, 12],
  )
  assert.equal(initials.length, 23)
  assert.equal(vowels.length, 6)
  assert.equal(slides.length, 6)
  for (const board of slides) {
    if (typeof board[3] !== 'string') continue
    const [topic, activity] = board[3].split('/')
    if (activity) assert(catalogs[topic].find((row) => row[0] === activity))
  }
  assert.equal(featured.length, 5)
  for (const book of featured) {
    assert((catalogs[book.subject] || slides).some(([id]) => id === book.lab))
    assert.equal(book.pages.length, book.id === 'boots' ? 6 : 8)
    assert(book.pages.every((p) => p.zh && p.en))
  }
  for (const path of [
    ...words.map((w) => w.pic),
    ...featured.flatMap((b) => [b.cover, ...b.pages.map((p) => p.imageUrl)]),
  ]) {
    assert(existsSync('public' + path), path)
  }
})
test('math answers, single correct choices and age limits', () => {
  for (const older of [true, false])
    for (let turn = 0; turn < 100; turn++)
      for (const [mode] of catalogs.math.filter(([id]) => id !== 'boots')) {
        const { a, b, answer, row } = roundFor(mode, turn, older)
        const cap = older ? 10 : 5
        assert(a <= cap && b <= cap && answer <= cap)
        if (mode === 'compare') assert.equal(answer, a > b ? 0 : 1)
        if (mode === 'neighbor') assert.equal(answer, a + 1)
        if (mode === 'pattern') assert.equal(answer, row[row.length - (older ? 3 : 2)])
        if (mode === 'plus') assert.equal(answer, a + b)
        if (mode === 'minus' || mode === 'split') assert.equal(answer, a - b)
        const options = choices(answer, turn, cap)
        assert(
          options.includes(answer) && new Set(options).size === 3 && options.every((v) => v >= 0 && v <= cap),
        )
      }
})
test('family site does not collect answers or show old reporting routes', () => {
  for (const file of ['App.jsx', 'Subjects.jsx', 'Stories.jsx']) {
    const text = readFileSync('src/' + file, 'utf8')
    assert.doesNotMatch(
      text,
      /学习统计|学习档案|错题本|kb-design-journal|wrongBook|setRecords|journal|analytics/i,
    )
  }
})

test('recent activities deduplicate, exclude private data and never touch earlier storage', async (t) => {
  const { visit, recent, clearRecent, activityName } = await import('../src/activityLog.js')
  const data = new Map([['legacy', 'preserve']])
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => data.get(k),
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
  for (const [topic, rows] of Object.entries(catalogs)) for (const [id] of rows) visit(topic + '/' + id)
  visit('stories/tree')
  visit('stories/tree')
  visit('stories/private')
  visit('studio/secret')
  assert.equal(recent().length, 12)
  assert.equal(
    activityName(recent()[0].route, (zh) => zh),
    '团团的小树',
  )
  assert.equal(recent().filter((x) => x.route === 'stories/tree').length, 1)
  clearRecent()
  assert.deepEqual([...data], [['legacy', 'preserve']])
})

test('second listening hint gives the beginning of the heard word, never the full answer', async () => {
  const { listeningCue } = await import('../src/materials.js')
  for (const word of words) {
    assert(word.pinyin.startsWith(listeningCue(word, true)))
    assert(word.en.startsWith(listeningCue(word, false).toLowerCase()))
    assert(listeningCue(word, false).length < word.en.length)
  }
  assert.equal(
    listeningCue(
      words.find((w) => w.en === 'egg'),
      true,
    ),
    'j',
  )
})

test('mobile covers and first-screen resources are present and smaller than full assets', async () => {
  const { statSync } = await import('node:fs')
  const { topicsToTry } = await import('../src/discoveries.js')
  const size = (key) => statSync('public/static/kb2-art/' + key + '.webp').size
  for (const key of [
    'discovery',
    ...topicsToTry.map((x) => x.image),
    'boots/0',
    'luna/0',
    'moon/0',
    'mix/0',
    '0',
  ]) {
    assert(size('fast/' + key.replace('/', '-')) < size(key), key)
  }
  for (const prefix of ['boots/', ''])
    for (let i = 1; i <= (prefix ? 6 : 8); i++)
      assert(size('fast/page-' + prefix.replace('/', '-') + i) < size(prefix + i))
})
