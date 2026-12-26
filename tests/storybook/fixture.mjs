import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { ownerHash } from '../../server/owner.mjs'
import { createApp } from '../../server/http.mjs'

export const input = {
  name: '团团',
  idea: '小兔子种树',
  ageGroup: '3-4',
  style: 'cartoon',
  bilingual: true,
  pages: 8,
}
export const png = readFileSync(new URL('../../src/static/icons/book.png', import.meta.url))
export const fixture = {
  async checkModels() {
    return { reachable: true, authenticated: true, text: true, image: true }
  },
  async generatePlan(data) {
    if (data.adaptive) {
      // Integration fixture only. No credentials and no network calls.
      const { sampleLesson } = await import('../../web/src/discoveries.js')
      const b = sampleLesson('moon', data.en, data.ageGroup === '5-6')
      return { title: b.title, illustration: b.illustration, lines: b.lines, tasks: b.tasks, coach: b.coach }
    }
    if (data?.topic === '天平小商店')
      return {
        title: '分苹果',
        illustration: 'apple',
        lines: ['我们去买苹果。', '帮忙放三个苹果。', '哪一篮比较多？', '讲给家人听。'],
        tasks: [
          { kind: 'build', amount: 3, object: 'apple', hint: '一次移动一个', feedback: '三个，正好！' },
          {
            kind: 'compare',
            direction: 'more',
            a: 2,
            b: 5,
            object: 'apple',
            hint: '两边数一数',
            feedback: '五个比两个多。',
          },
        ],
      }
    return {
      title: '小兔的花园',
      illustration: 'rabbit',
      lines: ['小兔走进花园。', '种子怎么变成小苗？', '帮团团配对。', '给家人讲一讲吧。'],
      tasks: [
        { kind: 'order', options: ['放种子', '浇水', '发芽'], hint: '从种子开始', feedback: '小芽长出来了' },
        {
          kind: 'pair',
          options: ['树', '猫', '兔子'],
          matches: ['tree', 'cat', 'rabbit'],
          hint: '听听看',
          feedback: '都找到了',
        },
      ],
    }
  },
  async generateStory({ name, pages }) {
    const lines = [
      ['捡到一颗种子。', 'found a seed.'],
      ['给种子盖上泥土。', 'covered it with soil.'],
      ['送给它一滴水。', 'gave it some water.'],
      ['等来一场春雨。', 'watched the spring rain.'],
      ['发现了一片绿叶。', 'saw a green leaf.'],
      ['开心地笑了。', 'smiled happily.'],
      ['叫来小鸟。', 'called a bird.'],
      ['和小鸟一起唱歌。', 'sang with the bird.'],
      ['在树下看云。', 'watched the clouds.'],
      ['给小树一个拥抱。', 'hugged the tree.'],
    ]
    return {
      title: name + '的小树',
      character: '白兔，卷毛，红衣，黄围巾',
      scenes: lines.slice(0, pages).map(([zh, en]) => ({ zh: name + zh, en: 'Bunny ' + en })),
    }
  },
  async generateImage() {
    return png
  },
}
export function config(now = Date.now()) {
  return {
    STORYBOOK_ENABLED: 'yes',
    FREE_ONLY_MONTH: new Date(now + 28800000).toISOString().slice(0, 7),
    TEXT_MONTH_LIMIT: 100,
    IMAGE_MONTH_LIMIT: 100,
    OPENAI_API_KEY: 'fixture',
    TEXT_MODEL: 'mock',
    IMAGE_MODEL: 'mock',
  }
}

// Local test data only. No environment credentials, no network provider.
if (process.argv.includes('--serve')) {
  const root = mkdtempSync(join(tmpdir(), 'kidbridge-test-'))
  const { server } = createApp({
    root,
    env: config(),
    owner: {
      username: 'preview',
      salt: '11'.repeat(24),
      hash: (await ownerHash('preview-only', '11'.repeat(24))).toString('hex'),
    },
    provider: {
      ...fixture,
      async generateStory(input) {
        await delay(Number(process.env.FIXTURE_DELAY_MS) || 0)
        return fixture.generateStory(input)
      },
      async generatePlan(input) {
        await delay(Number(process.env.FIXTURE_DELAY_MS) || 0)
        return fixture.generatePlan(input)
      },
      async generateImage() {
        await delay(500)
        return png
      },
    },
  })
  server.listen(+process.env.FIXTURE_PORT || 8787, '127.0.0.1', () =>
    console.log('本地模拟绘本服务，无真实生成'),
  )
  process.on('exit', () => rmSync(root, { recursive: true, force: true }))
  process.on('SIGTERM', () => process.exit())
}
