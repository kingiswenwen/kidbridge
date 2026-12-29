import {
  sharingPractice,
  newShareTotal,
  items as shareItems,
  shareLimit,
  shareCounts,
  explicitShare,
  validShare,
} from '../../server/taskBrief.mjs'
// Authored public investigations. They work before login and never masquerade as a model response.
import { publicPaths } from './publicPaths.js'
import { classifiers } from './experimentRules.js'
import { fileBase } from './guide.js'
import { words } from './materials.js'

export const topicsToTry = [
  {
    id: 'moon',
    image: 'luna/1',
    name: ['月亮怎么变瘦了？', 'Why does the Moon get thinner?'],

    book: 'luna',
  },
  {
    id: 'paint',
    image: 'mix/2',
    name: ['没有绿颜料，怎么画叶子？', 'Can we paint a leaf without green?'],

    book: 'mix',
  },
  {
    id: 'share',
    image: 'share',
    name: ['五个苹果，两个人怎么分？', 'How can two friends share five apples?'],

    book: 'boots',
  },
  {
    id: 'seed',
    image: '4',
    name: ['种子也会口渴吗？', 'Do seeds get thirsty?'],

    book: 'tree',
  },
  {
    id: 'shadow',
    image: 'moon/3',
    name: ['小车没变，影子怎么变大了？', 'Why did the little car’s shadow grow?'],
    book: 'moon',
  },
]
export const artPath = (key) => fileBase + '/' + key + '.webp'
export const items = Object.keys(shareItems)
const names = new Map(words.map((w) => [w.en, w]))
const numerals = '零 一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十'.split(
  ' ',
)
const englishNums = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

// Only encode supported public parameters. Never put a family's raw text into a URL.
export function shareQuestion(q) {
  return /分给|分一分|平分|公平|一样多|怎么分|分成|平均分|分享|分配|人分|\b(shar(?:e|es|ed|ing)|divide|split|fair\w*|equal\w*)\b/i.test(
    q,
  )
}
export function shareId(n, item, shares, recipient) {
  return (
    'share-' + n + '-' + item + (shares === 2 ? '' : '-' + shares) + (recipient === 'bird' ? '-bird' : '')
  )
}
export function matchQuestion(input) {
  const q = input.normalize('NFKC').toLowerCase().trim()
  if (!q) return null
  const example = topicsToTry.find((o) => o.name.some((v) => v.normalize('NFKC').toLowerCase() === q))
  if (example) return example.id === 'share' ? 'share-5-apple' : example.id
  if (!shareQuestion(q)) {
    if (/影子|车影|手影|影戏|灯影|影剧|\bshadows?\b/.test(q)) return 'shadow'
    if (/月亮|月相|月球|弯月|满月|\bmoon\b/.test(q)) return 'moon'
    if (/颜料|调色|混色|绿色|紫色|橙色|\b(paints?|mix|green|purple|orange colou?r)\b/.test(q)) return 'paint'
    if (/种子|发芽|豆子|豆芽|\b(seeds?|sprout|germin\w*|beans?)\b/.test(q)) return 'seed'
    return null
  }
  // Never infer an omitted divisor. A speaker may mention a count, a group size,
  // a second kind of fruit, or someone's age. Only accept a single unambiguous pair.
  if (
    /\d[.,/]\d|[-−]\s*\d|[负点]\s*[一二三四五六七八九十\d]|每人\s*\d|各有|每人有\s*[一二三四五六七八九十\d]|each gets|half an? |\b(?:minus|negative|dozen)\b/i.test(
      q,
    )
  )
    return null
  const number = (raw) =>
    /^\d+$/.test(raw)
      ? Number(raw)
      : Math.max(numerals.indexOf(raw.replace('两', '二')), englishNums.indexOf(raw))
  const board = explicitShare(q)
  if (validShare(board) && (board.recipient || /(?:恐龙|火箭|宇航员|dinosaur|rocket|astronaut)/i.test(q)))
    return shareId(board.target, board.object, board.shares, board.recipient)
  const people = [
    ...q.matchAll(
      /(\d+|[零一二三四五六七八九十百千万两]+)\s*(?:个|位|只)?\s*(?:小朋友|小伙伴|同学|小学生|学生|兄弟|姐妹|哥哥|姐姐|弟弟|妹妹|家长|老师|小孩|人|朋友|宝宝|孩子|小兔|小动物|盘子)/g,
    ),
    ...q.matchAll(
      /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:kids?|friends?|children|people|plates?|rabbits?|sisters?|brothers?|siblings?|classmates?|students?|pupils?|boys?|girls?|teachers?|parents?)\b/g,
    ),
  ]
  if (people.length !== 1) return null
  const shares = number(people[0][1])
  if (!shareCounts.includes(shares)) return null
  const rest = q.replace(people[0][0], ' ')
  const hits = []
  for (const item of items) {
    const cnName =
      item === 'flower' ? '花(?:朵)?' : item === 'leaf' ? '(?:树叶|叶子)' : shareItems[item][0].slice(1)
    const cn = new RegExp(
      '(\\d+|[零一二三四五六七八九十百千万两]+)\\s*[个颗片朵根只枚块艘架]?\\s*' + cnName,
      'g',
    )
    const en = new RegExp(
      '\\b(\\d+|' +
        englishNums.join('|') +
        ')\\s+' +
        ({ strawberry: 'strawberr(?:y|ies)', leaf: 'lea(?:f|ves)' }[item] || item + 's?') +
        '\\b',
      'g',
    )
    for (const match of [...rest.matchAll(cn), ...rest.matchAll(en)])
      hits.push({ item, n: number(match[1]), match })
  }
  if (hits.length !== 1) return null
  const { item, n, match } = hits[0]
  const remainder = rest.replace(match[0], ' ')
  // An uncounted second pile or recipient also makes a direct match ambiguous.
  if (
    /(?:和|加上|还有|与|、)\s*(?:苹果|橙子|花朵|树叶|香蕉|草莓|一[个位只])|\b(?:and|plus)\s+(?:apples?|oranges?|bananas?|flowers?|leaves|strawberries)\b/.test(
      remainder,
    )
  )
    return null
  if (
    n < shares ||
    n > shareLimit ||
    /\d|[零二三四五六七八九十百千万两]|\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\b/.test(
      remainder,
    )
  )
    return null
  return shareId(n, item, shares)
}
export function sampleRef(id) {
  if (topicsToTry.some((o) => o.id === id)) return { kind: id }
  const parts = /^share-([2-9]|1[0-9]|20)-([a-z]+)(?:-([345]))?(-bird)?$/.exec(id)
  return parts && +parts[1] >= Number(parts[3] || 2) && items.includes(parts[2])
    ? {
        kind: 'share',
        count: Number(parts[1]),
        object: parts[2],
        shares: Number(parts[3] || 2),
        ...(parts[4] && { recipient: 'bird' }),
      }
    : null
}
export const labBook = { moon: 'luna', seed: 'tree', paint: 'mix', share: 'boots', shadow: 'moon' }
export function lessonPicture(b) {
  if (b.coverArt) return artPath(b.coverArt)
  const lab = b.tasks?.[0]?.lab
  const match = topicsToTry.find((o) => o.id === lab)
  return match && lab !== 'share' ? artPath(match.image) : null
}
const idea = (label, reply) => ({ label, reply })
const experiment = (lab, target, hint, feedback) => ({ kind: 'experiment', lab, target, hint, feedback })
const choice = (options, answer, hint, feedback) => ({ kind: 'choice', options, answer, hint, feedback })
function moon(t, older) {
  const opening = t(
    '栗栗上次画的月亮像圆饼，过了些天，月亮变成了小镰刀。',
    'Pip draws the Moon. On one night it looked like a coin. Later it looked like a little banana.',
  )
  const pick = older ? 'half' : 'full'
  const find = t(
    older ? '拨动月历，找到看起来只有一半亮的月亮。' : '拨动月历，找一轮圆圆的满月。',
    older
      ? 'Slide through the nights. Can you find a half-lit circle?'
      : 'Slide through the nights to find a full moon.',
  )
  const first = experiment(
    'moon',
    pick,
    t(
      older ? '找一条直直的明暗分界线。' : '试着把整个圆都点亮。',
      older
        ? 'Look for a straight line between dark and light.'
        : 'Look for light all the way across the circle.',
    ),
    t(
      '月亮绕着地球转，我们看到的亮面就有多有少。',
      'The round edge stays. As the Moon orbits Earth, we see different amounts of its sunlit half.',
    ),
  )
  const follow = choice(
    [t('球变小了', 'The ball shrank'), t('看见的亮面变了', 'We see a different part lit')],
    1,
    t('记住刚才那条没动的圆边。', 'Remember the outside edge of the Moon.'),
    t(
      '从不同的地方看同一个球，看到的亮面也会不同。',
      'Look at the same ball from another spot and you can see a different part of its bright side.',
    ),
  )
  return {
    goal: t(
      '分清月亮本来的形状和我们看见的亮面',
      'Tell the shape of the Moon from the part that looks bright',
    ),
    lines: [
      opening,
      find,
      t(
        '灯照着一个球。你走到另一边，哪里变了？',
        'Imagine a ball by a lamp. Walk around the ball. What changes?',
      ),
      t(
        '栗栗忘了，月亮变弯的时候，暗的那块去哪儿了？',
        'When the Moon looks thin, where is the rest of it? Can you tell Pip?',
      ),
    ],
    tasks: [first, follow],
    illustration: 'moon',
    coach: {
      question: t('月亮真的变小了吗？', 'Did the Moon actually shrink?'),
      ideas: [
        idea(
          t('它被咬掉了', 'A bite is missing'),
          t(
            '那就找找牙印吧！盯着月亮最外面那圈边。',
            'Let’s look for bite marks! Watch the outside edge of the Moon.',
          ),
        ),
        idea(
          t('有一块没亮', 'Part of it is dark'),
          t(
            '我们来追一追亮光，看亮和暗的分界线会往哪儿走。',
            'Follow the light. Which way does the line between light and dark move?',
          ),
        ),
      ],
      support: {
        line: t('回到夜空里，这次找找细细的弯月。', 'Back to the sky. Can you find a thin crescent?'),
        task: experiment(
          'moon',
          'crescent',
          t('让月亮像香蕉一样弯。', 'Find a skinny banana shape.'),
          t(
            '台灯像太阳，照亮小球的一半。月亮也是这样。',
            'The dark part is still there. Sunlight lights up half the Moon.',
          ),
        ),
      },
      home: t(
        '一起用手围成一个圆，再用手掌遮住一部分。说说圆变了吗？遮挡只用来比形状，月相是我们看见的亮面在变。',
        'Make a circle with your hands. Cover part of it and ask if the circle changed. This compares shapes only. Moon phases come from our view of the sunlit half.',
      ),
      next: t('白天也能看见月亮吗？', 'Can we see the Moon in the daytime?'),
    },
  }
}
function paint(t, older) {
  const a = t('黄色', 'Yellow'),
    b = t('蓝色', 'Blue'),
    c = t('红色', 'Red')
  return {
    goal: t('尝试把两种颜料调成新颜色', 'Explore how two paints make a new color'),
    illustration: 'leaf',
    lines: [
      t('小象想画绿叶，可是没有绿色的颜料。', 'Dot needs a green leaf. There’s no green paint!'),
      t('选两种颜料，帮朵朵调出绿色。', 'Pick two paints to make green for Dot.'),
      older
        ? t('留下蓝色，试着调出紫色。', 'Keep blue. Can you mix purple?')
        : t('刚才是哪两种颜色调出了绿色？', 'Which two paints made green?'),
      t('如果团团只有蓝色，还要借哪种颜料画绿叶？', 'If I have blue, what else do I need for a green leaf?'),
    ],
    tasks: [
      experiment(
        'paint',
        'green',
        t('天空的颜色，和太阳的颜色。', 'Think of a blue sky and warm sunshine.'),
        t(
          '蓝和黄调出绿色。真实颜料的深浅还会有点不同。',
          'Blue and yellow made green. Real paints can give different shades.',
        ),
      ),
      older
        ? experiment(
            'paint',
            'purple',
            t('留下蓝色，换掉另一种。', 'Keep blue and change the other paint.'),
            t('这回是红色和蓝色，调出了紫色。', 'Red and blue made purple.'),
          )
        : {
            ...choice(
              [a + ' + ' + b, a + ' + ' + c],
              0,
              t('想想天空的颜色。', 'Which pair has the color of the sky?'),
              t('绿叶里有黄和蓝。', 'There’s yellow and blue in the green.'),
            ),
            swatches: [
              ['yellow', 'blue'],
              ['yellow', 'red'],
            ],
          },
    ],
    coach: {
      question: t('先试试哪一种？', 'Which paint would you try first?'),
      ideas: [
        idea(a, t('像太阳一样暖。加点天空的颜色会怎样？', 'Warm like the sun. What if we add some sky?')),
        idea(
          c,
          t(
            '红色很显眼。先试一下，再比较两次调出的颜色。',
            'Red really stands out. Try it and compare the colors you get.',
          ),
        ),
      ],
      support: {
        line: t('我留好了蓝色。再加哪一种能调出绿色？', 'I kept the blue. Which paint will turn it green?'),
        task: {
          ...experiment(
            'paint',
            'green',
            t('想想太阳的颜色。', 'Think of sunshine.'),
            t('黄和蓝，调成绿！', 'Yellow and blue made green!'),
          ),
          fixedBlue: true,
        },
      },
      home: t(
        '和家人找两样不同深浅的绿色。哪一种更像小芽？',
        'Find two shades of green with a grown-up. Which one looks more like a sprout?',
      ),
      next: t('橙子的颜色可以怎么调出来？', 'How could we mix the color of an orange?'),
    },
  }
}
function seed(t, older) {
  const left = older
  return {
    goal: t('用两颗种子对比水分对发芽的作用', 'Compare what happens to beans with and without water'),
    illustration: 'leaf',
    lines: [
      t(
        '团团有两颗一样的豆子，准备让它们在同一个暖和的地方睡觉。',
        'Two beans are resting in the same warm place.',
      ),
      t(
        left ? '只打湿左边，再让时间过去。' : '只打湿右边，再让时间过去。',
        left
          ? 'Dampen just the left towel, then let time pass.'
          : 'Dampen just the right towel, then let time pass.',
      ),
      t('两张纸巾都干着，过几天会怎样？', 'What if both towels stay dry?'),
      t('想知道水有什么用，为什么要留一张纸巾干着？', 'Why did we leave one towel dry?'),
    ],
    tasks: [
      experiment(
        'seed',
        left ? 'left' : 'right',
        t('轻点豆子下面的水滴，可以改干湿。', 'Tap a drop under a bean to change the towel.'),
        t(
          '温度和空气都合适时，湿纸巾上的豆子吸水，慢慢长根。',
          'With air and warmth, the damp bean takes up water and starts to grow a root.',
        ),
      ),
      choice(
        [t('都长根', 'Both grow roots'), t('都还没长根', 'Neither grows a root')],
        1,
        t('想想刚才那颗干豆子。', 'Remember the dry bean.'),
        t('两颗干豆子都需要吸到水，才有机会发芽。', 'Both beans need to take in water to sprout.'),
      ),
    ],
    coach: {
      question: t('只让一颗豆子喝水，谁会先长根？', 'If just one bean gets water, which sprouts first?'),
      ideas: [
        idea(
          t('湿的那颗', 'The damp bean'),
          t('好，我们来看看它先变胖，还是先长出叶子。', 'Let’s see if it swells or grows leaves first.'),
        ),
        idea(
          t('两颗一起', 'Both together'),
          t(
            '它们一样暖和。我们只改变水分，看看还会一样吗？',
            'Both are warm. If we only change the water, will they still match?',
          ),
        ),
      ],
      support: {
        line: left
          ? t(
              '只打湿右边，等一等。哪颗豆子先长根？',
              'Dampen just the right towel. Let time pass. Which bean grows a root first?',
            )
          : t(
              '只打湿左边，等一等。哪颗豆子先长根？',
              'Dampen just the left towel. Let time pass. Which bean grows a root first?',
            ),
        task: experiment(
          'seed',
          left ? 'right' : 'left',
          t(
            left ? '只给右边的豆子水。' : '只给左边的豆子水。',
            left ? 'Give water only to the right bean.' : 'Give water only to the left bean.',
          ),
          t('换了位置，还是有水的那颗先长根。', 'The damp one sprouts first, even on a different side.'),
        ),
      },
      home: t(
        '和家人照顾一盆植物。浇水前摸一摸土，浇水后再比较。',
        'With a grown-up, feel the soil in a plant pot before and after watering.',
      ),
      next: t('小根为什么往下长？', 'Why do roots grow down?'),
    },
  }
}
export const itemName = (id, en, n = 2) =>
  en
    ? n === 1
      ? id
      : { leaf: 'leaves', strawberry: 'strawberries' }[id] || id + 's'
    : shareItems[id]?.[0].slice(1) || names.get(id)?.zh || ''
export { classifiers }
export function portion(n, object, en) {
  return en
    ? n + ' ' + itemName(object, true, n)
    : n + ' ' + (classifiers[object] || '个') + itemName(object, false)
}
export function sharingPrompt(t, n, object, shares = 2, recipient) {
  return t(
    '把 ' +
      portion(n, object, false) +
      '平均分给 ' +
      shares +
      (recipient === 'bird' ? ' 只小鸟' : ' 位朋友') +
      '，分不完的留下。',
    'Share ' +
      portion(n, object, true) +
      ' equally among ' +
      shares +
      (recipient === 'bird' ? ' birds.' : ' friends.') +
      ' Leave any extra aside.',
  )
}
function share(t, older, en, { count = older ? 7 : 4, object = 'apple', shares = 2, recipient }) {
  const birds = recipient === 'bird'
  const n = count,
    half = Math.floor(n / shares)
  const question = t(
    portion(n, object, false) + '，' + shares + (birds ? ' 只小鸟' : ' 个人') + '怎么分？',
    'How can ' + shares + (birds ? ' birds' : ' friends') + ' share ' + portion(n, object, true) + '?',
  )
  const another = birds ? newShareTotal(n, shares, older) : n === 10 || n === shareLimit ? n - 1 : n + 1
  const hint = t(
    '每个盘子轮流放一个，再看看够不够下一轮。',
    'Give everyone one at a time. Can you make another round?',
  )
  const fact = (m, k) =>
    t(
      (birds ? '每只小鸟 ' : '每人 ') +
        Math.floor(m / k) +
        ' 个，' +
        (m % k ? '还剩 ' + (m % k) + ' 个。' : '刚好分完。'),
      Math.floor(m / k) + ' each, ' + (m % k ? 'with ' + (m % k) + ' left over.' : 'with none left over.'),
    )
  const assignment = (m, k) => ({
    ...experiment('share', m, hint, fact(m, k)),
    object,
    shares: k,
    ...(birds && { recipient }),
  })
  const transfer = older ? another : newShareTotal(n, shares, older)
  const more = n === 2 ? 3 : n
  const start =
    !birds && n === 5 && shares === 2 && object === 'apple'
      ? t(
          '团团和小猫都有一个盘子。它们想分得一样多。',
          'Two friends have two plates. They want the same amount on each.',
        )
      : t(
          '桌上有 ' + portion(n, object, false) + '，来了 ' + shares + (birds ? ' 只小鸟。' : ' 位朋友。'),
          'There are ' +
            portion(n, object, true) +
            ' on the table for ' +
            shares +
            (birds ? ' birds.' : ' friends.'),
        )
  return {
    question,
    goal: t('轮流分，发现怎样才叫一样多', 'Use turns to share equally'),
    illustration: object,
    lines: [
      start,
      sharingPrompt(t, n, object, shares, recipient),
      older
        ? sharingPrompt(t, another, object, shares, recipient)
        : t('每个盘子里，各放了几个？', 'How many went on each plate?'),
      t('教教团团，怎么知道大家分得一样多？', 'Teach me your trick for sharing equally.'),
    ],
    tasks: [
      assignment(n, shares),
      older
        ? assignment(another, shares)
        : choice([String(half), String(half + 1)], 0, hint, fact(n, shares)),
    ],
    coach: {
      question: t(
        '不切开，能分得一样多又一个不剩吗？',
        'Can we use every whole one and still share equally?',
      ),
      ideas: [
        idea(
          t('可以分完', 'Yes, all of them'),
          t('一轮一轮地放，看看最后一轮够不够。', 'Let’s take turns. Can we finish the last round?'),
        ),
        idea(
          t('会有剩下的', 'There will be extras'),
          t('先不急着留下，看看大家能分到几轮。', 'Let’s see how many rounds we can make first.'),
        ),
      ],
      support: sharingPractice(assignment(n, shares), assignment(transfer, shares), en),
      home: t(
        '和家人一起分袜子，每人轮流拿一只。看看最后大家一样多吗？',
        'Take socks from a pile with a grown-up, one at a time. Do you end up with the same number?',
      ),
      next: t(
        '换成 ' +
          portion(more, object, false) +
          '，' +
          (shares === 2 && n >= 3 ? 3 : 2) +
          (birds ? ' 只小鸟' : ' 个人') +
          '怎么分？',
        'How can ' +
          (shares === 2 && n >= 3 ? 3 : 2) +
          (birds ? ' birds' : ' friends') +
          ' share ' +
          portion(more, object, true) +
          '?',
      ),
    },
  }
}
function shadow(t, older) {
  const findBig = experiment(
    'shadow',
    'big',
    t(
      '看幕布上的车影，试着让它再大一点。',
      'Watch the shadow on the screen. Try to make it a little bigger.',
    ),
    t(
      '小车靠近灯，挡住了更多照向幕布的光。',
      'Near the lamp, the car blocks more of the light going to the screen.',
    ),
  )
  return {
    illustration: 'car',
    goal: t('观察小车和灯的距离怎样改变影子的大小', 'Discover how the distance from a lamp changes a shadow'),
    lines: [
      t('米米打开小剧场，小红车有了一个影子。', 'Mimi opens her little theater. Her red car casts a shadow.'),
      t('移动小车，把影子变到最大。', 'Move the car to make the biggest shadow.'),
      older
        ? t('小车还是那一辆，试着把影子变到最小。', 'Now make the smallest shadow with the same car.')
        : t('影子最大时，小车离谁更近？', 'When the shadow was biggest, what was the car closest to?'),
      t(
        '小车没有长大，影子为什么变大了？教教米米吧。',
        'The car stayed the same. Tell Mimi how you made its shadow grow.',
      ),
    ],
    tasks: [
      findBig,
      older
        ? experiment(
            'shadow',
            'small',
            t('这一次，试试相反的方向。', 'Try the other direction.'),
            t('小车靠近幕布，车影就变小了。', 'The shadow shrinks as the car nears the screen.'),
          )
        : {
            ...choice(
              [t('小灯', 'The lamp'), t('幕布', 'The screen')],
              0,
              t('想想小车停在了哪一头。', 'Remember where you parked the car.'),
              t('小车离灯近，车影就变大。', 'The car made its biggest shadow near the lamp.'),
            ),
            symbols: ['lamp', 'screen'],
          },
    ],
    coach: {
      question: t(
        '小车往灯那边开，影子会怎样？',
        'What happens to the shadow as the car moves toward the lamp?',
      ),
      ideas: [
        idea(
          t('变大', 'It grows'),
          t('我们盯住车影的边，看看它能伸多远。', 'Follow the edge of the shadow. How far can it reach?'),
        ),
        idea(
          t('变小', 'It shrinks'),
          t('我们慢慢开。车轮的影子也会变小吗？', 'Move slowly. Will the shadows of the wheels shrink too?'),
        ),
      ],
      support: {
        line: t('只差一格。再把影子变到最大。', 'One step left. Make the biggest shadow again.'),
        task: { ...findBig, oneAway: true },
      },
      home: t(
        '和大人玩手势游戏。一人扮小车，另一人用双手比出影子的大小，再交换。',
        'Play with a grown-up. One person moves like the car. The other shows the shadow size with their hands. Switch roles.',
      ),
      next: t('手影也能变大变小吗？', 'Can a hand shadow grow and shrink too?'),
    },
  }
}
export function sampleLesson(slug, en, older) {
  const ref = sampleRef(slug)
  if (!ref) return null
  const meta = topicsToTry.find((o) => o.id === ref.kind)
  const t = (zh, eng) => (en ? eng : zh)
  const data = { moon, paint, seed, share, shadow }[ref.kind](t, older, en, ref)
  data.coach.paths = publicPaths(ref.kind, data, t, older, portion)
  const topic = data.question || t(...meta.name)
  return {
    ...data,
    id: slug,
    en,
    older,
    ready: true,
    sample: true,
    book: meta.book,
    coverArt:
      ref.kind === 'share' && (ref.count !== 5 || ref.object !== 'apple' || ref.shares !== 2)
        ? null
        : meta.image,
    topic,
    title: topic,
    custom: data.goal,
  }
}
