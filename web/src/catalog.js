import story from './story.json' with { type: 'json' }

const moon = [
  ['傍晚，米米推着小红车，嘟嘟嘟。', 'At dusk, Mimi pushed the little red car. Beep, beep!'],
  ['灯亮了，车后跟着一位黑黑的小客人。', 'The lamp came on. A little dark guest followed the car.'],
  ['小车靠近灯光，墙上的影子变得好大！', 'Near the light, the car cast a big shadow on the wall.'],
  ['小车开向墙边，影子又变小了。', 'As it rolled toward the wall, its shadow grew smaller.'],
  ['团团来敲门。“能带我一起玩吗？”', 'Tuantuan stopped by. “Can I join in?”'],
  ['两只小爪挥一挥，墙上的小爪也挥一挥。', 'Two paws waved. Two shadows waved back.'],
  ['小猫和小兔的影子，轻轻碰了碰鼻尖。', 'The kitten and bunny shadows touched noses.'],
  ['灯关了。“晚安，小影子。明天见。”', 'The light went out. “Good night, little shadow. See you tomorrow.”'],
]
export const featured = [
  {
    id: 'tree',
    title: '团团的小树',
    english: 'Tuantuan’s Little Tree',
    cover: '/static/kb2-art/0.webp',
    pages: story.map((p, i) => ({ ...p, imageUrl: '/static/kb2-art/' + (i + 1) + '.webp' })),
  },
  {
    id: 'moon',
    title: '米米的影子剧场',
    english: 'Mimi’s Shadow Show',
    cover: '/static/kb2-art/moon/0.webp',
    pages: moon.map(([zh, en], i) => ({ zh, en, imageUrl: '/static/kb2-art/moon/' + (i + 1) + '.webp' })),
  },
]
export const title = (item, en) => (en && item.english ? item.english : item.title)
export const aiEnabled = import.meta.env?.VITE_KB_AI === 'on'
export async function request(path, body) {
  if (!aiEnabled && !['session', 'login', 'logout'].includes(path)) throw new Error('offline')
  const res = await fetch('/api/storybook/' + path, {
    cache: 'no-store',
    signal: AbortSignal.timeout(110000),
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
  if (!res.headers.get('content-type')?.includes('application/json')) throw new Error('offline')
  const data = await res.json()
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event('kb-expired'))
    throw Object.assign(new Error(data.message || 'offline'), { status: res.status })
  }
  return data
}
