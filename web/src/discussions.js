import { newShareTotal, explicitShare } from '../../server/taskBrief.mjs'
import { artPath, matchQuestion, sampleRef, portion } from './discoveries.js'

// Small activities for families without a model connection. Every custom card
// is an editable discussion prompt, never a generated answer or a scored quiz.
export function discussionKind(topic) {
  const q = topic.trim()
  if (/^白天也能看见月亮吗[?？]?$|^can we see the moon in the daytime\??$/i.test(q)) return 'dayMoon'
  if (/^小根为什么往下长[?？]?$|^why do roots grow down\??$/i.test(q)) return 'roots'
  if (/^橙子的颜色可以怎么调出来[?？]?$|^how could we mix the color of an orange\??$/i.test(q))
    return 'orange'
  return sampleRef(matchQuestion(q))?.kind || 'other'
}
export function topicGoal(topic, en) {
  const goal = {
    shadow: ['看看小车的位置怎样改变影子的大小', 'Explore how position changes a shadow'],
    dayMoon: ['在白天和夜晚的天空里找月亮', 'Spot the Moon in daylight and at night'],
    roots: ['比较两天里根尖生长的方向', 'Compare the direction of a root tip over two days'],
    orange: ['试着调出像橙子一样的颜色', 'Mix a color that looks like an orange'],
    share: ['轮流分，检查每份是否一样多', 'Take turns and check for equal shares'],
  }[discussionKind(topic)]
  return goal?.[+en] || ''
}
// Old local discussion cards have no structured tasks. Only use an unambiguous quantity.
export function discussionInventory(b, index = 0) {
  if (b.tasks || !b.topic) return null
  const ref = sampleRef(matchQuestion(b.topic))
  const original =
    ref?.kind === 'share' && ref.count
      ? { target: ref.count, shares: ref.shares, object: ref.object }
      : explicitShare(b.topic)
  if (
    !original ||
    ![2, 3, 4].includes(original.shares) ||
    !Number.isInteger(original.target) ||
    original.target < original.shares ||
    original.target > 10
  )
    return null
  if (index < 2) return original
  if (ref?.kind !== 'share') return null
  return { ...original, target: newShareTotal(original.target, original.shares, b.older) }
}
export function discussionArt(b, step = 0) {
  const kind = discussionKind(b.topic || '')
  const scenes = {
    shadow: ['moon/2', 'moon/3', 'moon/4', 'moon/6'],
    moon: ['luna/1', 'luna/2', 'luna/6', 'luna/7'],
    dayMoon: ['luna/1', 'luna/2', 'luna/6', 'luna/7'],
    orange: ['mix/2', 'mix/3', 'mix/4', 'mix/5'],
    paint: ['mix/2', 'mix/3', 'mix/4', 'mix/5'],
    roots: ['growth/0', 'growth/2', 'growth/3', 'growth/2'],
    seed: ['growth/0', 'growth/1', 'growth/2', 'growth/3'],
  }
  if (kind === 'share')
    return artPath(
      'words/' +
        { apple: 0, banana: 1, orange: 2, strawberry: 3, flower: 10, leaf: 9 }[
          sampleRef(matchQuestion(b.topic)).object
        ],
    )
  return artPath(scenes[kind]?.[step] || 'discovery')
}
export function discussionSteps(topic, en, older, goal = '') {
  const t = (a, b) => (en ? b : a)
  const kind = discussionKind(topic)
  const first = t('团团也想知道：“' + topic + '” 你先猜一猜。', 'What’s your guess about “' + topic + '”?')
  let steps
  switch (kind) {
    case 'shadow':
      steps = [
        t('在图里找一找灯、小车和墙上的影子。', 'Point to the lamp, the car and the shadow in the picture.'),
        t(
          '小车开向灯，还是开向墙？用手比一比车影的大小。',
          'Which way did the car move? Use your hands to show how big the shadow looks.',
        ),
        t('换成小手挡光，你猜怎样会有一个更大的手影？', 'What could make a hand shadow grow bigger?'),
      ]
      break
    case 'dayMoon':
      steps = [
        t(
          '请大人找一张白天有月亮的照片，再找一张月夜的照片。',
          'Ask a grown-up for two pictures of the Moon, one in daylight and one at night.',
        ),
        t(
          '在两张照片里找月亮。哪一张更容易找到？把天空的颜色画下来。',
          'Point to the Moon in each picture. Where is it easier to find? Draw the two sky colors.',
        ),
        t('把白天的照片拿给家人看。你找到了什么？', 'Show your family the daytime photo. What can you spot?'),
      ]
      break
    case 'roots':
      steps = [
        t(
          '和大人看一颗刚发芽的豆子。指一指，哪里是小根？',
          'Find a sprouting bean with a grown-up. Point to its root.',
        ),
        t(
          '在纸上画出根尖的方向。请大人把豆子横放在湿纸巾上，过两天再画一次。',
          'Draw the direction of the root tip. Have a grown-up lay the bean on a damp towel. Draw it again two days later.',
        ),
        t(
          '把两幅画放在一起。根尖往哪边长了？',
          'Put your two pictures together. Which way did the root tip grow?',
        ),
      ]
      break
    case 'orange':
    case 'paint':
      steps = [
        t(
          '和大人选两种颜料，各在纸上点一点。你猜混在一起是什么颜色？',
          'With a grown-up, put two dots of different paints on paper. Guess the color they will make.',
        ),
        kind === 'orange'
          ? t(
              '另点一滴黄，慢慢添一点红。和橙子的颜色比一比。',
              'Start a fresh yellow dot and stir in a little red. Compare it with an orange.',
            )
          : t(
              '另找一块空白，把两种颜料混起来。留一点原来的颜色作比较。',
              'Mix them in a new spot. Keep the first two dots to compare.',
            ),
        t('指着纸上的颜色，教团团再调一次。', 'Point to the colors and teach Tuantuan how to mix them.'),
      ]
      break
    case 'seed':
      steps = [
        t(
          '请家长把两颗同样的豆子分开放在两张纸巾上。',
          'Ask a grown-up to put two similar beans on separate paper towels.',
        ),
        t(
          '只打湿一张，放在同一个暖和的地方。每天看一眼，把变化画下来。',
          'Dampen just one towel. Keep both in the same warm spot and draw what changes each day.',
        ),
        t('两颗豆子哪里不一样？指给家人看。', 'How do the beans differ? Show your family.'),
      ]
      break
    case 'moon':
      steps = [
        t(
          '找两张不同形状的月亮照片，沿着亮的地方描一描。',
          'Find two Moon photos with different shapes. Trace the bright part.',
        ),
        t(
          '在纸上画一个圆，涂出其中一张照片里的暗面。换张照片再试。',
          'Draw a circle and shade the dark part in one photo. Try again with the other.',
        ),
        t('两个圆的大小一样吗？请指出变化的地方。', 'Are the circles the same size? Point to what changed.'),
      ]
      break
    case 'share': {
      const { object, count, shares } = sampleRef(matchQuestion(topic))
      const next = newShareTotal(count, shares, older)
      steps = [
        t(
          '在纸上画 ' +
            shares +
            ' 个盘子，把' +
            portion(count, object, false) +
            '轮流画进盘子，不够一轮的留在外面。',
          'Draw ' +
            shares +
            ' plates and share ' +
            portion(count, object, true) +
            ' in full rounds. Leave extras outside.',
        ),
        t(
          '换成' + portion(next, object, false) + '，轮流分给' + shares + '位朋友。这次还会剩吗？',
          'Now share ' + portion(next, object, true) + ' among ' + shares + ' friends. Will any be left?',
        ),
        t('每个盘子收到几个？有没有剩下的？', 'How many go on each plate? Is there anything left?'),
      ]
      break
    }
    default:
      steps = [
        t(
          '把你的猜想画在纸的一边，也可以让大人帮你画。',
          'Draw your idea on one side of a page. A grown-up can help.',
        ),
        t(
          '和大人一起从书里找一条线索，把看到的画在另一边。',
          'Find a clue in a book together. Draw what you found on the other side.',
        ),
        older
          ? t(
              '两幅画哪里一样，哪里变了？用“我发现……因为……”说一说。',
              'Compare the two drawings. Finish “I think … because …”.',
            )
          : t('指一指你发现的地方，讲给家人听。', 'Point to what you found. Tell your family.'),
      ]
  }
  if (kind === 'other' && /顺序|先后|order|sequence/i.test(goal)) {
    steps[0] = t(
      '画三张小图，分别画出开始、中间和最后发生的事。',
      'Draw three small pictures of what happens first, next and last.',
    )
    steps[1] = t(
      '和家人把小图打乱。照着「' + goal + '」的目标，把它们排好。',
      'Shuffle the pictures. Use “' + goal + '” to put them back in order.',
    )
    steps[2] = t(
      '指着图，用“先、再、最后”讲给团团听。',
      'Point to the pictures. Tell Tuantuan what happened first, next and last.',
    )
  } else if (
    kind === 'other' &&
    goal &&
    !/用一个新例子回答这个问题|Explain it using a new example/i.test(goal)
  ) {
    steps[1] = t(
      '带着目标「' + goal + '」和家人一起找一条线索，画在纸的另一边。',
      'Keep “' + goal + '” in mind. Find a clue together and draw it on the other side.',
    )
  }
  return [first, ...steps]
}
