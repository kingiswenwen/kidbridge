import { motifs, motifOf, workshopTopic, validWorkshop } from '../../server/taskBrief.mjs'

// The value stored in the profile stays independent of its localized label.
export function interestOptions(en, source = motifs) {
  const labels = new Set()
  return Object.entries(source).flatMap(([id, [zh, english, icon]]) => {
    const label = (en ? (id === 'train' ? 'Trains' : english) : zh).trim()
    const key = label.normalize('NFKC').toLowerCase()
    if (!key || labels.has(key)) return []
    labels.add(key)
    return [{ id, label, icon }]
  })
}

const scenes = {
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
  if (!line || !Object.hasOwn(scenes, interest) || motifOf(line) === interest) return line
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
