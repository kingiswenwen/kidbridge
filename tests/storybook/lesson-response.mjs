// Offline transport fixtures only. These are never imported by a production bundle.
import { sampleLesson } from '../../web/src/discoveries.js'
const modes = {
  seed: [
    ['种子', 'seed'],
    ['种子的小实验', 'Seed experiment'],
    ['种子在干湿不同的纸巾上休息。', 'The seed rests on a towel.'],
    ['tree', 'cloud', 'lagoon', 'window'],
  ],
  moon: [
    ['月亮', 'Moon'],
    ['月亮观察站', 'Moon watch'],
    ['今晚看月亮，记录亮面的形状。', 'Let’s observe the Moon tonight.'],
    ['moon', 'planet', 'night', 'hills'],
  ],
  paint: [
    ['蓝色', 'blue'],
    ['蓝色颜料的伙伴', 'Blue paint partners'],
    ['蓝色颜料旁有一盘黄色颜料。', 'Blue paint sits beside yellow paint.'],
    ['leaf', 'flower', 'berry', 'orbit'],
  ],
}
export function mockDesign(input, forced) {
  const en = input.en
  const kind =
    forced || (/月亮|moon/i.test(input.topic) ? 'moon' : /蓝色|blue/i.test(input.topic) ? 'paint' : 'seed')
  const [anchors, titles, intros, cover] = modes[kind]
  const lesson = sampleLesson(kind, en, true)
  if (kind === 'paint') {
    lesson.lines[2] = en ? 'Which paints make green?' : '哪两种颜料能调出绿色？'
    lesson.tasks[1] = {
      kind: 'choice',
      options: en ? ['Yellow and blue', 'Red and yellow'] : ['黄和蓝', '红和黄'],
      answer: 0,
      clues: ['', en ? 'Think about the leaf.' : '想想叶子的颜色。'],
      hint: en ? 'Use the two colors on the tray.' : '看看盘子里的两种颜色。',
      feedback: en ? 'Blue and yellow make green.' : '蓝和黄可以调出绿色。',
    }
  }
  lesson.lines[0] = intros[+en]
  const [focus, accent, palette, layout] = cover
  return {
    ...lesson,
    title: titles[+en],
    topicAnchor: anchors[+en],
    concept: anchors[+en],
    cover: { focus, accent, palette, layout },
  }
}
