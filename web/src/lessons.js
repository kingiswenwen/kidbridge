import story from './story.json' with { type: 'json' }

export const topics = [
  {
    name: ['小兔子种树', 'Bunny plants a tree'],
    title: ['团团的小树', 'Tuantuan’s Little Tree'],
    image: 0,
    goals: [
      ['知道种子发芽需要水', 'Learn why seeds need water'],
      ['数一数有几片叶子', 'Count the leaves'],
      ['用自己的话讲种树的过程', 'Retell how to grow a tree'],
    ],
  },
  {
    name: ['秋天的落叶', 'Autumn leaves'],
    title: ['落叶小被子', 'A Blanket of Leaves'],
    image: 7,
    goals: [
      ['发现秋天树叶的变化', 'Notice how leaves change'],
      ['数一数飘下几片叶子', 'Count the falling leaves'],
      ['讲讲小树怎样照顾团团', 'Tell how the tree helped Tuantuan'],
    ],
  },
  {
    name: ['团团的黄围巾', 'A yellow scarf'],
    title: ['围巾里的种子', 'The Seed in the Scarf'],
    image: 1,
    goals: [
      ['认出围巾和树叶的颜色', 'Spot matching colors'],
      ['数出袋子里的种子', 'Count the seeds'],
      ['说说团团怎样照顾种子', 'Tell how Tuantuan cared for a seed'],
    ],
  },
]

export const say = (en, words) => words[+en]
export const image = (n) => '/static/kb2-art/' + n + '.webp'
export const caption = (n, en) => story[n - 1][en ? 'en' : 'zh']
export const sceneNames = [
  ['听一听', 'Listen'],
  ['试一试', 'Try'],
  ['换个例子', 'Try again'],
  ['讲一讲', 'Tell'],
]
export const topicOf = (b) => b.topic || say(b.en, topics[b.index].name)
export const goalOf = (b) => b.custom || say(b.en, topics[b.index].goals[b.mode])
export const titleOf = (b) => b.title || b.topic || say(b.en, topics[b.index].title)
export const choose = (b, zh, en) => (b.en ? en : zh)

export function outline(b) {
  const t = (zh, en) => choose(b, zh, en)
  const i = b.index
  const art = i === 0 ? [1, 3, 4, 5] : i === 1 ? [5, 6, 7, 8] : [1, 2, 3, 4]
  if (b.mode === 1 && i === 0) art.splice(0, 4, 5, 5, 6, 7)
  const intro =
    b.mode === 1
      ? [
          t('团团的小树长大了，枝头多了几片新叶。', 'Tuantuan’s tree has grown new leaves.'),
          t('一阵风吹来，叶子轻轻飘了下来。', 'A breeze sends leaves floating down.'),
          t('团团在围巾里藏了几粒种子。', 'Tuantuan tucked some seeds into the scarf.'),
        ][i]
      : caption(art[0], b.en)
  const science = [
    [
      t('种子口渴了，给它什么呢？', 'The seed is thirsty. What does it need?'),
      t('哪边的豆子有水，更可能先发芽？', 'Which bean has water and is more likely to sprout first?'),
      t('团团做了什么，让种子冒出了小芽？', 'What did Tuantuan give the little seed?'),
    ],
    [
      t('秋天到了，找找金黄的叶子。', 'It’s autumn. Find a golden leaf.'),
      t('找一找，哪幅画里的树叶变黄了？', 'In which picture have the leaves turned gold?'),
      t('从春天到秋天，小树有什么变化？', 'What changed between spring and autumn?'),
    ],
    [
      t('找一个和围巾一样的颜色。', 'Find the color of the scarf.'),
      t('哪幅画里有和围巾同色的叶子？', 'Which leaves are the color of the scarf?'),
      t('你身边也有黄色的东西吗？', 'Can you find something yellow near you?'),
    ],
  ][i]
  const n = b.older ? 5 : 3
  const name = i === 2 ? t('种子', 'seeds') : t('叶子', 'leaves')
  const counts = [
    t('点一点，收集' + n + '片叶子。', 'Tap to collect ' + n + ' ' + name + '.'),
    t('这回有几片叶子？', 'How many ' + name + ' can you see now?'),
    t('请在身边找出' + (n - 1) + '样东西。', 'Find ' + (n - 1) + ' things in the room.'),
  ]
  if (i === 2) {
    counts[0] = t('点一点，收集' + n + '粒种子。', counts[0])
    counts[1] = t('这回有几粒种子？', counts[1])
  }
  const retell = [
    t('先发生了哪件事？', 'Which happened first?'),
    t('接下来发生了什么？', 'What happened next?'),
    b.older
      ? t('用“先、再、最后”讲给家人听。', 'Tell it in your own words. What came first, next and last?')
      : t('指着画，讲给家人听吧。', 'Point to the pictures and tell the story.'),
  ]
  const custom = b.custom || b.topic
  const prompts = custom
    ? [
        t('一起找找和“' + topicOf(b) + '”有关的东西。', 'Find something related to “' + topicOf(b) + '”.'),
        t('换一个例子，一起试试“' + goalOf(b) + '”。', 'Try “' + goalOf(b) + '” with a new example.'),
        t('告诉家人，今天有什么新发现？', 'Tell your family one thing you discovered.'),
      ]
    : [science, counts, retell][b.mode]
  const start = custom
    ? t(
        '今天和团团一起探索“' + topicOf(b) + '”。',
        'Today, let’s explore “' + topicOf(b) + '” with Tuantuan.',
      )
    : intro
  if (!custom && b.older && b.mode === 0 && !i)
    prompts[2] = t(
      '为什么湿纸巾上的种子更可能发芽？',
      'Why is the bean on the damp towel more likely to sprout?',
    )
  const lines = [start, ...prompts]
  return { art, lines }
}

export function createLesson(form) {
  return { ...form, ...outline(form), id: crypto.randomUUID(), ready: false }
}
export function readData(key) {
  try {
    const items = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}
export function speak(line, en) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false
  window.speechSynthesis.cancel()
  const voice = new SpeechSynthesisUtterance(line)
  voice.lang = en ? 'en-US' : 'zh-CN'
  voice.rate = 0.88
  window.speechSynthesis.speak(voice)
  return true
}
