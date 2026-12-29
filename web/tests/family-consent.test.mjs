import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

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
  ])
    assert.match(render(changes), /<button[^>]+quickGenerate[^>]+disabled=/)
  assert.match(render({ inline: false }), /<dialog.*确认 AI 专属课.*孩子年龄/)

  const english = render({
    topic: 'How can 3 friends share 8 bananas equally?',
    en: true,
    t: (_, en) => en,
    learning: { records: [], index: 0, profile: {} },
  })
  assert.doesNotMatch(english, /<dialog|type="submit"|disabled=/)
  assert.match(english, /Goal · 7 · English.*id="guardianConsent".*As guardian, I agree.*OpenAI.*review before play/)
  assert.match(english, /aria-describedby="guardianConsent".*Agree and create this lesson/)
})
