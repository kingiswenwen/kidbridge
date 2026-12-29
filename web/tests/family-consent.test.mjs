import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { countLesson } from '../../server/countLesson.mjs'

test('the home form shows the actual goal and requires an explicit guardian action', async (t) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { PersonalLesson } = await vite.ssrLoadModule('/src/PersonalLesson.jsx')
  const question = '有16颗恐龙蛋，拿走8颗，还剩几颗？'
  function render({ topic = question, inline = true, editOptions = false, ...changes } = {}) {
    const ctx = {
      age: 7,
      t: (zh) => zh,
      owner: {},
      learning: { records: [], index: 0, profile: { interestGoal: '用恐龙故事练习倒数' } },
      familyTrial: { state: 'ready', acceptance: true },
      generation: { busy: () => false },
      ...changes,
    }
    return renderToStaticMarkup(createElement(PersonalLesson, { ctx, topic, inline, editOptions }))
  }
  const form = render()
  assert.doesNotMatch(form, /<dialog|type="submit"|disabled=/)
  assert.match(form, /教学目标.*7 岁.*十格框.*用恐龙故事练习倒数/)
  assert.match(form, /id="guardianConsent".*监护人.*OpenAI.*aria-describedby="guardianConsent".*同意并生成/)
  const settings = render({ editOptions: true })
  assert.match(settings, /本机学习档案.*教法.*兴趣目标/)
  assert.doesNotMatch(settings, /孩子年龄/)
  for (const changes of [
    { age: 0 },
    { topic: '' },
    { topic: '5岁，' + question },
    { topic: '123456789' },
    { owner: { pending: true } },
    { familyTrial: { state: 'checking' } },
    { generation: { busy: () => true } },
  ]) {
    const html = render(changes)
    assert.match(html, /id="lessonBlockReason"[^>]*>[^<]+.*<\/p><button[^>]+quickGenerate[^>]+disabled=/)
    assert.match(html, /aria-describedby="guardianConsent lessonBlockReason"/)
  }
  assert.match(render({ inline: false }), /<dialog.*确认 AI 专属课.*孩子年龄/)

  const english = render({
    topic: 'How can 3 friends share 8 bananas equally?',
    en: true,
    t: (_, en) => en,
    learning: { records: [], index: 0, profile: {} },
  })
  assert.doesNotMatch(english, /<dialog|type="submit"|disabled=/)
  assert.match(
    english,
    /Goal · 7 · English.*id="guardianConsent".*As guardian, I agree.*OpenAI.*review before play/,
  )
  assert.match(english, /aria-describedby="guardianConsent".*Agree and create this lesson/)

  // A counting goal can supply a whole practice board. A single explicit
  // basket, ties and unsupported amounts must be fixed before submission.
  const plain = { records: [], index: 0, profile: {} }
  for (const [topic, amounts] of [
    ['孩子数数时总是跳着数，比较哪一组多也靠猜…', '3 只小兔和 5 根胡萝卜'],
    ['孩子数到5时总会漏数，比较哪一组多也说不清，怎么办？', '5 个苹果和 4 个篮子'],
    ['数到5，哪一组积木比较多？', '5 块红色积木和 4 块蓝色积木'],
  ]) {
    const html = render({ learning: plain, topic })
    assert.ok(html.includes('起始题 · ' + amounts))
    assert.doesNotMatch(html, /role="alert"|quickGenerate[^>]*disabled=/)
  }
  for (const topic of [
    '红色积木有 3 块，哪一组多？',
    '3 块红积木和 3 块蓝积木，哪组多？',
    '3 块红积木和 6 块蓝积木，哪组多？',
  ]) {
    const html = render({ learning: plain, topic })
    assert.match(html, /role="alert".*可以不写数量.*每组 1–5 块/)
    assert.match(html, /quickGenerate[^>]*disabled=/)
  }
  const englishBlocks = render({
    learning: plain,
    topic: '1 green block and 4 red blocks, which group has fewer?',
    en: true,
    t: (_, en) => en,
  })
  assert.match(englishBlocks, /First activity · 1 green block and 4 red blocks/)
  assert.doesNotMatch(englishBlocks, /quickGenerate[^>]*disabled=/)

  const rockets = render({
    learning: { ...plain, profile: { interestGoal: 'loves space rockets' } },
    topic:
      'My child skip-counts to 5 and guesses which group has more instead of counting each one. How can we practice?',
    en: true,
    t: (_, en) => en,
  })
  assert.match(rockets, /Goal · 7 · English.*Count up to 5 one at a time.*Match one-to-one/)
  assert.match(rockets, /Match one-to-one\.<\/p><p>Interest goal · loves space rockets<\/p>/)
  assert.match(rockets, /First activity · 5 rockets and 3 stars/)
  assert.doesNotMatch(rockets, /role="alert"|lessonBlockReason|quickGenerate[^>]*disabled=/)

  const dinosaurs = render({
    learning: { ...plain, profile: { interestGoal: '喜欢恐龙' } },
    topic: '孩子数到5时总会漏数，比较哪一组多也说不清，怎么办？',
  })
  assert.match(dinosaurs, /一一对应比较多少。<\/p><p>兴趣目标 · 喜欢恐龙<\/p>/)
  assert.match(dinosaurs, /起始题 · 5 只恐龙和 4 片树叶/)

  const objects = render({
    learning: {
      ...plain,
      profile: { interest: 'train', interestGoal: 'Train time' },
      usesInterest: () => false,
    },
    topic: 'My child skips one when counting objects up to 5. How can we practice?',
    en: true,
    t: (_, en) => en,
  })
  assert.match(objects, /Goal · 7 · English.*Count up to 5 one at a time.*Match one-to-one/)
  assert.match(objects, /First activity · 5 rabbits and 4 carrots/)
  assert.doesNotMatch(objects, /train|role="alert"|lessonBlockReason|quickGenerate[^>]*disabled=/i)

  const learning = {
    records: [],
    index: 0,
    profile: { age: 7, interest: 'dinosaur', interestGoal: '用恐龙蛋倒数' },
    usesInterest: () => false,
  }
  const withoutInterest = render({
    learning,
    topic: '蓝色和黄色的积木一共有几块？',
    age: 3,
    editOptions: true,
  })
  assert.match(withoutInterest, /用档案里的兴趣/)
  assert.match(withoutInterest, /兴趣目标.*value=""/)
  assert.doesNotMatch(withoutInterest, /恐龙|颜料|checked=""|quickGenerate[^>]*disabled=/)
  const newTopic = render({
    learning: { ...learning, usesInterest: () => true },
    topic: '孩子4岁喜欢小猫，拼音b和p总是分不清，ba和pa读起来也混怎么办？',
    age: 4,
    editOptions: true,
  })
  assert.match(newTopic, /小猫.*声母 b 和 p/)
  assert.doesNotMatch(newTopic, /恐龙|quickGenerate[^>]*disabled=/)

  const { Family } = await vite.ssrLoadModule('/src/LearningReport.jsx')
  for (const [age, expected] of [
    [7, '7 岁'],
    [0, '未设置'],
  ]) {
    const ctx = { t: (zh) => zh, age: 3, learning: { ...learning, profile: { age, interest: '' } }, sync: {} }
    const profile = renderToStaticMarkup(createElement(Family, { ctx }))
    assert.ok(profile.includes('aria-checked="true">' + expected + '</button>'))
    assert.match(profile, /aria-checked="false">3 岁<\/button>/)
  }

  // Restore the actual hook from tab storage, without mounting or starting any jobs.
  const { useLearning } = await vite.ssrLoadModule('/src/useLearning.js')
  const tab = new Map()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (k) => tab.get(k),
      setItem: (k, v) => tab.set(k, v),
      removeItem: (k) => tab.delete(k),
    },
  })
  t.after(() =>
    previous
      ? Object.defineProperty(globalThis, 'sessionStorage', previous)
      : delete globalThis.sessionStorage,
  )
  function reload() {
    let result
    function Profile() {
      result = useLearning()
      return null
    }
    renderToStaticMarkup(createElement(Profile))
    return result
  }
  reload().setInterestEnabled(false)
  assert.equal(reload().usesInterest(0), false)
  reload().select(1)
  assert.equal(reload().usesInterest(1), true)
  reload().select(0)
  assert.equal(reload().usesInterest(0), false)
  reload().setInterestEnabled(true)
  assert.equal(reload().usesInterest(0), true)

  // Use the actual two next questions from the classroom report. A ready
  // service needs no further edits or separate consent checkbox.
  for (const en of [false, true]) {
    const localize = (zh, english) => (en ? english : zh)
    const topic = localize(
      '孩子数到5时总会漏数，比较哪一组多也说不清',
      'My child skips numbers when counting to five and cannot tell which group has more.',
    )
    const lesson = countLesson(
      { en, topic, ageGroup: '7' },
      {
        opening: localize('果园里，苹果等着装进篮子。', 'The rabbits hop over to the carrots.'),
        transfer: localize('新的苹果送到了。', 'Rabbits arrive at the garden gate.'),
        cover: {
          focus: localize('apple', 'rabbit'),
          accent: localize('tree', 'leaf'),
          palette: 'meadow',
          layout: 'hills',
        },
      },
    )
    for (const { question, goal } of Object.values(lesson.coach.paths)) {
      const repeat = (state, suggestion = {}, index = 0, familyRequest = null) =>
        render({
          en,
          t: localize,
          topic: question,
          recommendation: { topic: question, goal, en, age: 7, index: 0, ...suggestion },
          familyRequest,
          familyTrial: { state, acceptance: true },
          learning: {
            records: [{ activity: 'lesson', style: 1, issue: 'retry' }],
            index,
            profile: {
              age: 0,
              interest: en ? 'train' : 'dinosaur',
              interestGoal: localize('数恐龙蛋', 'Count trains'),
            },
          },
        })
      const ready = repeat('ready')
      assert.match(ready, en ? /Goal · 7 · English/ : /教学目标 · 7 岁/)
      assert.equal(ready.match(/checked=""/g)?.length, 2)
      assert.doesNotMatch(ready, /lessonBlockReason|quickGenerate[^>]*disabled=/)
      // A new tab has no per-learner switch. An explicit opt-out on this
      // lesson must still exclude both saved fields, keeping the suggestion.
      const optedOut = { skipSavedInterest: true }
      const next = repeat('ready', optedOut)
      assert.equal(next.match(/class="consentLine kbCheckChoice"/g)?.length, 2)
      assert.match(next, /data-kb="check" type="checkbox"\/><span>(用档案里的兴趣|Use saved interest)/)
      assert.match(next, /checked=""\/><span>(沿用报告建议|Use the report suggestion)/)
      assert.doesNotMatch(next, /恐龙|train|lessonBlockReason|quickGenerate[^>]*disabled=/i)
      assert.doesNotMatch(next, /积木|\bblocks?\b/i)
      assert.ok(next.includes(goal))
      const previousTicket = {
        state: 'failed',
        form: { topic: question },
        options: { useInterest: true, useNext: false },
      }
      assert.equal(repeat('ready', optedOut, 0, previousTicket), next)
      const other = repeat('ready', optedOut, 1)
      assert.match(other, en ? /Count trains/ : /数恐龙蛋/)
      assert.doesNotMatch(other, /沿用报告建议|Use the report suggestion/)
      for (const [state, zh, english] of [
        ['checking', '正在确认', 'Checking lesson'],
        ['limited', '1 分钟', 'one minute'],
        ['running', '原标签页', 'original tab'],
        ['used', '我的内容', 'My content'],
        ['busy', '繁忙', 'busy'],
        ['offline', '检查网络', 'network'],
        ['full', '名额', 'slots'],
        ['closed', '暂未开放', 'unavailable'],
      ]) {
        const blocked = repeat(state)
        assert.match(
          blocked,
          /<button[^>]+quickGenerate[^>]+disabled=.*aria-describedby="guardianConsent lessonBlockReason"/,
        )
        const reason = blocked.match(/id="lessonBlockReason" class="note"[^>]*>([^<]+)<\/p><button/)[1]
        assert.ok(reason.includes(localize(zh, english)), reason)
      }
    }
  }
})
