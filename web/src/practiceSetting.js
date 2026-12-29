import {
  motifs,
  motifOf,
  spaceTopic,
  workshopTopic,
  validWorkshop,
  workshopLesson,
} from '../../server/taskBrief.mjs'
import { namesInterest } from './learning.js'

// The value stored in the profile stays independent of its localized label.
export function interestOptions(en, source = motifs) {
  const labels = new Set()
  return Object.entries(source).flatMap(([id, [zh, english, icon]]) => {
    const name = (en ? (id === 'train' ? 'Trains' : english) : zh).trim()
    const key = name.normalize('NFKC').toLowerCase()
    if (!key || labels.has(key)) return []
    labels.add(key)
    const label = en ? name[0].toUpperCase() + name.slice(1) : name
    return [{ id, label, icon }]
  })
}

const scenes = {
  space: {
    place: ['太空站', 'the space station'],
    object: ['颗星星', 'star', 'stars'],
    clock: ['太空站要按时发出信号。', 'The space station needs to send a signal on time.'],
  },
  dinosaur: {
    place: ['恐龙谷', 'Dinosaur Valley'],
    object: ['枚恐龙蛋', 'dinosaur egg', 'dinosaur eggs'],
    clock: ['小恐龙要按时去探险。', 'The little dinosaur is heading out on an adventure.'],
  },
  train: {
    place: ['火车站', 'the train station'],
    object: ['张火车票', 'train ticket', 'train tickets'],
    clock: ['下一班火车要出发了。', 'The next train is about to leave.'],
  },
  rocket: {
    place: ['火箭发射场', 'the rocket launch pad'],
    object: ['枚火箭贴纸', 'rocket sticker', 'rocket stickers'],
    clock: ['火箭要准时发射。', 'The rocket needs to launch on time.'],
  },
  forest: {
    place: ['森林营地', 'the forest camp'],
    object: ['颗松果', 'pine cone', 'pine cones'],
    clock: ['森林音乐会快开始了。', 'The forest concert starts soon.'],
  },
  ocean: {
    place: ['海洋馆', 'the ocean exhibit'],
    object: ['枚贝壳', 'shell', 'shells'],
    clock: ['海洋馆就要开门了。', 'The ocean exhibit opens soon.'],
  },
}

export function inSetting(interest, en, line) {
  if (!line || !Object.hasOwn(scenes, interest) || motifOf(line) || spaceTopic(line) || namesInterest(line))
    return line
  const place = scenes[interest].place[+en]
  return en ? 'At ' + place + ', ' + line[0].toLowerCase() + line.slice(1) : '在' + place + '，' + line
}

// The same checked spec supplies the report, prompt, spoken line and board.
export function practicePrompt(spec, interest, en, fallback) {
  if (!validWorkshop(spec)) throw RangeError('Invalid board')
  if (!Object.hasOwn(scenes, interest)) return fallback
  const { clock, object, place } = scenes[interest]
  if (spec.type === 'clock') return clock[+en] + (en ? ' ' : '') + workshopTopic(spec, en) + (en ? '.' : '。')
  const { a, b } = spec
  const minus = spec.type === 'subtraction'
  const formula = a + (minus ? ' − ' : ' + ') + b
  if (en)
    return (
      'At ' +
      place[1] +
      ', you have ' +
      a +
      ' ' +
      object[a === 1 ? 1 : 2] +
      '. ' +
      (minus ? 'Take away ' : 'Add ') +
      b +
      '. How many ' +
      (minus ? 'are left' : 'are there now') +
      '? (' +
      formula +
      ')'
    )
  return (
    place[0] +
    '有 ' +
    a +
    ' ' +
    object[0] +
    '，' +
    (minus ? '拿走 ' : '又添了 ') +
    b +
    ' ' +
    object[0][0] +
    '，' +
    (minus ? '还剩' : '一共有') +
    '多少？（' +
    formula +
    '）'
  )
}

// Keep the authored reflection in the story, with an explicit role for the child.
export function storyReview(interest, en, line, kind) {
  if (!line || !Object.hasOwn(scenes, interest)) return line
  const { object, place } = scenes[interest]
  let lead
  if (kind === 'clock') {
    lead =
      interest === 'train'
        ? ['请帮小乘客核对火车的发车时间。', 'Help a passenger check when the train leaves.']
        : ['请帮伙伴核对' + place[0] + '的钟。', 'Help a friend read the clock at ' + place[1] + '.']
  } else if (kind === 'subtraction' || kind === 'addition') {
    lead = [
      '请帮' + place[0] + '的伙伴数一数' + object[0].slice(1) + '。',
      'Help a friend at ' + place[1] + ' count the ' + object[2] + '.',
    ]
  } else if (kind === 'share') {
    lead = [
      '在' + place[0] + '，伙伴们想核对分盘的结果。',
      'Your friends at ' + place[1] + ' want to check the plates.',
    ]
  } else return inSetting(interest, en, line)
  return lead[+en] + (en ? ' ' : '') + line
}

// Build all three classroom activities from a single checked board. Only the
// view is decorated. Keep the original lesson intact for storage and sync.
export function classroomLesson(source) {
  const first = source.tasks?.[0]?.workshop
  if (!validWorkshop(first) || !source.coach?.support) return source
  const interest =
    motifOf(source.topic) ||
    (spaceTopic(source.topic) && 'space') ||
    source.motif ||
    motifOf(source.custom) ||
    (spaceTopic(source.custom) ? 'space' : undefined)
  const checked = workshopLesson(first, source.en, {
    cover: source.cover || { focus: 'star' },
    title: source.title,
    opening: source.lines[0],
    reflection: source.lines[3],
    home: source.coach.home,
  })
  const { lines, coach, tasks } = checked
  // Only workshop openings ask for a preference. Other lessons can ask for a prediction.
  if (first.type === 'clock') {
    coach.question = source.en
      ? 'Either hand works. Which would you like to look at first?'
      : '先看哪根针都可以。你想先看哪根？'
  } else {
    coach.question = source.en
      ? 'Which way feels easier to you? There’s no wrong choice.'
      : '你觉得哪种方法更顺手？这一步不分对错。'
  }
  const describe = (task, line, step) => {
    const spec = task.workshop
    if (interest === 'train' && spec.type === 'clock') {
      const heading = source.en
        ? {
            first: 'A train is leaving the station.',
            practice: 'Check the train station clock on the hour.',
            test: 'A different train is ready to depart.',
          }
        : { first: '火车准备出发。', practice: '先看火车站的整点钟面。', test: '另一班火车准备出发。' }
      if (step !== 'practice' || spec.m === 0) return heading[step] + (source.en ? ' ' : '') + line
    }
    if (spec.type === 'clock' && Object.hasOwn(scenes, interest))
      return scenes[interest].clock[+source.en] + (source.en ? ' ' : '') + line
    return practicePrompt(spec, interest, source.en, line)
  }
  lines[3] = storyReview(interest, source.en, lines[3], first.type)
  lines[1] = describe(tasks[0], lines[1], 'first')
  lines[2] = describe(tasks[1], lines[2], 'test')
  coach.support.line = describe(coach.support.task, coach.support.line, 'practice')
  return { ...source, motif: interest, lines, coach, tasks }
}

export function classroomTargets(b) {
  if (!b.tasks?.[0]?.workshop || !b.coach?.support) return []
  return [b.tasks[0], b.coach.support.task, b.tasks[1]].map(({ workshop: s }) =>
    s.type === 'clock'
      ? s.h + ':' + String(s.m).padStart(2, '0')
      : s.a + (s.type === 'subtraction' ? ' − ' : ' + ') + s.b,
  )
}
