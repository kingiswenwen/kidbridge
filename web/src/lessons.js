import { portion } from './discoveries.js'
import { discussionSteps } from './discussions.js'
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
// Count screens the learner actually visits, including a separate guided practice board.
export const coachStages = [
  ['猜一猜', 'Guess'],
  ['试一试', 'Try'],
  ['验证', 'Test'],
  ['回顾', 'Reflect'],
]
export const coachOverview = ['3 个互动步骤，最后 1 次回顾', '3 interactive steps and 1 reflection']
export const sceneNames = [
  ['听一听', 'Listen'],
  ['试一试', 'Try'],
  ['换个例子', 'Try again'],
  ['讲一讲', 'Tell'],
]
export function goalInstructions(choices, en) {
  const count = choices.length
  if (!count) return en ? 'Write your own learning goal.' : '请填写学习目标。'
  if (count === 1)
    return en ? 'Choose this learning goal or write your own.' : '选择这个学习目标，或自己填写。'
  return en
    ? `Choose one of ${count} learning goals or write your own.`
    : `从 ${count} 个学习目标中选一个，或自己填写。`
}
// Strip only a matching scene marker, never a quantity, an equation or a decimal.
export function stepPrompt(line, index) {
  const prefix =
    /^\s*(?:第\s*([1-6一二三四五六])\s*[步幕]|(?:step|scene)\s*([1-6])\b|([1-6])(?=[、.)．](?!\d))|([①②③④⑤⑥]))\s*[：:、.)．-]?\s*/i
  const match = prefix.exec(line)
  if (!match) return line
  const n = match.slice(1).find(Boolean)
  if (+n !== index + 1 && n !== '一二三四五六'[index] && n !== '①②③④⑤⑥'[index]) return line
  return line.slice(match[0].length) || line
}
export function coachProgress(page, en, hasPractice = false, applying = false) {
  const stages = hasPractice
    ? [...coachStages.slice(0, 2), ['分步练习', 'Practice'], ...coachStages.slice(2)]
    : coachStages
  const index = hasPractice && (page > 2 || (page === 2 && applying)) ? page + 1 : page
  const family = page === 4
  return {
    name: family ? (en ? 'Family time' : '亲子时间') : say(en, stages[index]),
    number: family ? '' : stepLabel(index, stages, en),
    active: family ? stages.length : index + 1,
    stages,
  }
}
export function boardTitle(task, en) {
  if (task?.lab !== 'share') return ''
  const amount = task.target - (task.initialEach ?? 0) * (task.shares ?? 2)
  return portion(amount, task.object, en)
}
// The activity keys only live in the open player. Revisiting a skipped activity replaces its outcome.
export function completionText(outcomes, en, trial = false) {
  const visited = Object.values(outcomes)
  const done = visited.filter(Boolean).length
  const count = visited.length
  const intro = trial ? (en ? 'Trial finished. ' : '试课结束。') : en ? 'Lesson finished. ' : '本节课结束。'
  if (!count)
    return trial ? (en ? 'Trial finished.' : '试课结束。') : en ? 'Lesson finished.' : '本节课结束。'
  if (en && count === 1) return intro + (done ? 'You completed the activity.' : 'You skipped the activity.')
  if (done === count)
    return intro + (en ? `You completed all ${count} activities.` : `${count} 项活动全部完成！`)
  return (
    intro +
    (en
      ? `You completed ${done} of ${count} activities and skipped ${count - done}.`
      : `完成 ${done} 项活动，跳过 ${count - done} 项。`)
  )
}
export function stepLabel(index, steps, en) {
  return en ? `Step ${index + 1} of ${steps.length}` : `第 ${index + 1}/${steps.length} 步`
}

export const topicOf = (b) => b.topic || say(b.en, topics[b.index].name)
export const goalOf = (b) => b.custom || say(b.en, topics[b.index].goals[b.mode])
export const titleOf = (b) => b.localTitle || b.title || b.topic || say(b.en, topics[b.index].title)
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
    t('第二次数到的比第一次多了几个？', 'How many more did you count the second time?'),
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
  if (b.custom || b.topic) return { art, lines: discussionSteps(topicOf(b), b.en, b.older, goalOf(b)) }
  const prompts = [science, counts, retell][b.mode]
  if (b.older && b.mode === 0 && !i)
    prompts[2] = t(
      '为什么湿纸巾上的种子更可能发芽？',
      'Why is the bean on the damp towel more likely to sprout?',
    )
  const lines = [intro, ...prompts]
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
export { speak } from './speech.js'

// Keep saved prompts and the actual lesson language intact. A library card
// only needs a localized title and a short description of what the child does.
export function lessonCard(b, en) {
  const foreign = (value) => en && /\p{Script=Han}/u.test(value || '')
  const task = b.tasks?.[0]
  const topic = topics[b.index]
  const defaultTitle = say(en, topic.title)
  const name = b.localTitle || b.title || (!b.topic ? defaultTitle : b.topic)
  const goal = goalOf(b)
  if (!en) {
    // Never replace authored lesson content. Only localize the catalog label.
    if (!b.en) return { title: name, description: goal }
    const share = task?.lab === 'share'
    const title =
      b.localTitle ||
      (share
        ? portion(task.target, task.object, false) + '，' + (task.shares ?? 2) + ' 人怎么分？'
        : b.title || b.topic || defaultTitle)
    return {
      title,
      description: share
        ? '轮流分，看看盘外还剩多少。'
        : b.custom || b.topic
          ? '英文课 · 先试玩，再讲给家人听。'
          : say(false, topic.goals[b.mode]),
    }
  }
  const summary = {
    share: 'Practise sharing equally and checking leftovers.',
    paint: 'Mix colors and test a prediction.',
    shadow: 'Explore how shadows change.',
    seed: 'Find out what helps a seed grow.',
    moon: 'Explore the phases of the Moon.',
  }[task?.lab]
  const activity =
    task?.lab === 'share'
      ? 'Share ' + portion(task.target, task.object, true) + ' among ' + (task.shares ?? 2) + ' friends'
      : { moon: 'Moon phases', seed: 'How seeds grow', shadow: 'Light and shadows', paint: 'Mixing paint' }[
          task?.lab
        ]
  const title = foreign(name)
    ? (!foreign(b.title) && b.title) || activity || (b.en ? 'Family lesson' : 'Mandarin lesson')
    : name
  const description =
    foreign(goal) || (b.tasks && b.custom && b.origin !== 'local')
      ? summary ||
        (b.tasks
          ? 'Make a prediction, try an activity and explain the result.'
          : 'Explore together with a grown-up.')
      : goal
  return { title, description }
}
