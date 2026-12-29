// Small bilingual multinomial Naive Bayes classifier. The training examples
// are authored here, not collected from families. Abstain on ambiguous input.
import {
  sharePicture,
  motifOf,
  motifs,
  sharingCopy,
  sharingPractice,
  division,
  edition,
} from '../../server/taskBrief.mjs'
import { sampleRef, matchQuestion, itemName } from './discoveries.js'
import { directions } from './learning.js'

const examples = {
  excess: [
    '总要分光 一个不剩 全部分完 剩下的也要分吗 不留零头 余数 不肯剩下 分完所有东西 全给出去',
    'uses every last one cannot leave leftovers shares everything no extras left over must give them all away remainder',
  ],
  compare: [
    '分得不一样多 有人多有人少 每份不同 不公平 一边多一边少 数量不同 不会比较 分不均匀',
    'unequal piles uneven plates one gets more than another different amounts not fair compare rows fewer',
  ],
  round: [
    '分一轮就停 还能再分一轮 每人一个就停 提前停下 剩下很多 够不够再分 忘了继续分',
    'stops after one round stops too soon leaves too many enough for another round forgets to continue',
  ],
}
// Overlapping bigrams keep short Chinese cues such as “分光” intact.
function features(s) {
  return [...s.toLowerCase().matchAll(/[a-z]+|(?=(\p{Script=Han}{2}))\p{Script=Han}/gu)].map(
    (m) => m[1] || m[0],
  )
}
const vocabulary = new Set()
const model = Object.entries(examples).map(([issue, corpus]) => {
  const counts = new Map()
  const words = features(corpus.join(' '))
  for (const w of words) {
    counts.set(w, (counts.get(w) || 0) + 1)
    vocabulary.add(w)
  }
  return { issue, counts, n: words.length }
})
export function predictFocus(text) {
  const words = features(text).filter((w) => vocabulary.has(w))
  const scores = model
    .map(({ issue, counts, n }) => ({
      issue,
      score: words.reduce(
        (s, w) => s + Math.log(((counts.get(w) || 0) + 0.3) / (n + vocabulary.size * 0.3)),
        0,
      ),
    }))
    .sort((a, b) => b.score - a.score)
  return scores[0].score - scores[1].score > 1 ? scores[0].issue : null
}

// Search legal, unseen tasks. A repeated difficulty calls for a smaller
// contrast. A completed transfer can add a round. The parent can override.
export function selectChallenge({ target, shares }, issue, age, history = []) {
  const max = target > 10 ? 20 : age && age < 5 && target <= 5 ? Math.max(5, shares + 1) : 10
  const repeated = history.filter((r) => r.issue === issue && !r.transfer).length >= 2
  const candidates = []
  for (let n = shares; n <= max; n++) {
    if (n === target) continue
    const { each, remainder } = division(n, shares)
    const fit = issue === 'excess' ? remainder > 0 : issue === 'round' ? each >= 2 && !remainder : !remainder
    const complexity = repeated ? n : Math.abs(n - (target + (history[0]?.transfer ? shares : 1)))
    const seen = history.some((r) => r.total === n)
    candidates.push({ n, score: (fit ? 0 : 40) + (seen ? 12 : 0) + complexity })
  }
  return candidates.sort((a, b) => a.score - b.score)[0].n
}

export function adaptiveLesson({ topic, age, en, issue, history = [], style = 0 }) {
  const ref = sampleRef(matchQuestion(topic))
  if (!ref?.count || !Object.hasOwn(directions, issue)) return null
  const { object, shares, count: target, recipient } = ref
  const birds = recipient === 'bird'
  const t = (a, b) => (en ? b : a)
  const build = (n) => {
    const spec = { kind: 'experiment', lab: 'share', object, shares, target: n, ...(birds && { recipient }) }
    const { line, hint, feedback, amount } = sharingCopy(spec, en)
    return { task: { ...spec, hint, feedback }, line, amount }
  }
  const second = selectChallenge({ target, shares }, issue, age, history)
  const first = build(target),
    transfer = build(second)
  const prompt = {
    excess: t('最后几件不够一轮，怎么办？', 'What if the last pieces cannot fill a round?'),
    round: t('每盘一样多，就可以停了吗？', 'Can we stop as soon as the plates match?'),
    compare: t('怎样看出谁的盘子里更多？', 'How could we tell who has more?'),
  }[issue]
  const choices = {
    excess: [
      ['先放在旁边', 'Set them aside'],
      ['全放进盘里', 'Use every piece'],
    ],
    round: [
      ['看看还剩多少', 'Check what is left'],
      ['一样多就停', 'Stop when even'],
    ],
    compare: [
      ['排成几行', 'Make rows'],
      ['轮流数一数', 'Count in turns'],
    ],
  }[issue]
  const tip = {
    excess: t(
      '把最后几件放在盘外比一比，每位朋友都能再拿一个吗？',
      'Compare the extras with the friends. Can each get one more?',
    ),
    round: t('用手指轮流点盘子，看够不够走完一圈。', 'Point to each plate in turn. Can you finish a circle?'),
    compare: t(
      '把每份从同一条线排起，看看哪行露出一截。',
      'Line up each row from the same edge. Does one stick out?',
    ),
  }[issue]
  const scene = motifOf(topic)
  const setting = scene
    ? en
      ? {
          train: 'On the train',
          rocket: 'On the rocket',
          dinosaur: 'At a dinosaur picnic',
          ocean: 'By the ocean',
          forest: 'In the forest',
        }[scene]
      : {
          train: '在火车上',
          rocket: '火箭舱里',
          dinosaur: '恐龙野餐会',
          ocean: '海洋乐园',
          forest: '森林里',
        }[scene]
    : [
        t('野餐垫上', 'On the picnic blanket'),
        t('松鼠的树屋里', 'In Squirrel’s treehouse'),
        t('神秘篮子里', 'Inside a mystery basket'),
      ][style]
  const title = t(setting + '的' + itemName(object, false) + '挑战', itemName(object, true) + ' · ' + setting)
  const opening = t(
    setting + '有' + first.amount + '，来了' + shares + (birds ? '只小鸟。' : '位朋友。'),
    setting + ', there are ' + first.amount + ' for ' + shares + (birds ? ' birds.' : ' friends.'),
  )
  const next = t('再来一位朋友，结果会怎样？', 'What changes if another friend joins?')
  return {
    en,
    ageYears: age,
    older: age >= 5,
    mode: 0,
    art: [1, 2, 3, 4],
    index: 0,
    ready: false,
    // Only the compiled problem is saved. The parent's free text stays out of the draft.
    topic: first.line,
    motif: scene,
    title,
    custom: t(...directions[issue]),
    firstTool: issue,
    oneSentence: true,
    origin: 'adaptive',
    edition,
    cover: {
      focus: sharePicture(object),
      accent:
        ['rabbit', 'tree', 'star'][style] === sharePicture(object)
          ? 'sun'
          : ['rabbit', 'tree', 'star'][style],
      palette: ['meadow', 'sunrise', 'night'][style],
      layout: ['hills', 'window', 'orbit'][style],
    },
    illustration: object,
    lines: [opening, first.line, transfer.line, prompt],
    tasks: [first.task, transfer.task],
    coach: {
      question: prompt,
      ideas: choices.map((pair, i) => ({
        label: t(...pair),
        reply: i ? tip : t('好，摆出来再检查一下。', 'Try it and check what happens.'),
        revisit: i ? prompt : t('刚才哪一步最有用？', 'Which move helped?'),
      })),
      support: sharingPractice(first.task, transfer.task, en),
      home: t('和大人一起把袜子分到几堆。' + tip, 'Share socks in piles with a grown-up. ' + tip),
      next,
      paths: {
        practice: { intro: tip, question: prompt, goal: t(...directions[issue]) },
        challenge: {
          intro: t('换成' + transfer.amount + '，这次自己试。', 'Try ' + transfer.amount + ' on your own.'),
          question: next,
          goal: t('换人数再平均分', 'Change the group size and share again'),
        },
      },
    },
  }
}
