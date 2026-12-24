// One illustrated vocabulary set shared by the three subjects. Mandarin audio
// uses the complete word or a common character as a tone model, never Latin TTS.
export const words = [
  ['苹果', 'píng guǒ', 'apple', 'A red apple rolls to me.', '一个红苹果滚到了我身边。', 'p', 'íng', '苹'],
  ['香蕉', 'xiāng jiāo', 'banana', 'I peel a banana.', '我剥开一根香蕉。', 'x', 'iāng', '香'],
  ['橙子', 'chéng zi', 'orange', 'This orange smells sweet.', '这个橙子闻起来甜甜的。', 'ch', 'éng', '橙'],
  ['草莓', 'cǎo méi', 'strawberry', 'Can you spot a strawberry?', '你能找到一颗草莓吗？', 'c', 'ǎo', '草'],
  ['小猫', 'xiǎo māo', 'cat', 'The cat is taking a nap.', '小猫在打盹。', 'm', 'āo', '猫'],
  ['熊猫', 'xióng māo', 'panda', 'The panda loves bamboo.', '熊猫爱吃竹子。', 'x', 'ióng', '熊'],
  ['兔子', 'tù zi', 'rabbit', 'The rabbit hops away.', '兔子蹦蹦跳跳地跑开了。', 't', 'ù', '兔'],
  ['小鸟', 'xiǎo niǎo', 'bird', 'A bird sings in the tree.', '小鸟在树上唱歌。', 'n', 'iǎo', '鸟'],
  ['大树', 'dà shù', 'tree', 'We sit under a tree.', '我们坐在树下。', 'sh', 'ù', '树'],
  ['树叶', 'shù yè', 'leaf', 'A leaf floats down.', '一片树叶飘下来。', 'sh', 'ù', '树'],
  ['花朵', 'huā duǒ', 'flower', 'A bee visits the flower.', '蜜蜂飞来找花朵。', 'h', 'uā', '花'],
  ['太阳', 'tài yáng', 'sun', 'Here comes the sun!', '太阳出来啦！', 't', 'ài', '太'],
  ['小马', 'xiǎo mǎ', 'horse', 'The horse runs fast.', '小马跑得快。', 'm', 'ǎ', '马'],
  ['小汽车', 'xiǎo qì chē', 'car', 'My car has four wheels.', '我的小汽车有四个车轮。', 'ch', 'ē', '车'],
  ['小鱼', 'xiǎo yú', 'fish', 'The fish swims in a pond.', '小鱼在池塘里游。', 'x', 'iǎo', '小'],
  ['鸭子', 'yā zi', 'duck', 'The duck splashes in the water.', '鸭子在水里扑腾。', 'y', 'ā', '鸭'],
].map(([zh, pinyin, en, sentence, meaning, initial, final, character], id) => ({
  zh,
  pinyin,
  en,
  sentence,
  meaning,
  initial,
  final,
  character,
  id,
  pic: '/static/kb2-art/words/' + id + '.webp',
}))
export const groups = [
  ['果园野餐', 'Fruit picnic', [0, 1, 2, 3]],
  ['动物朋友', 'Animal friends', [4, 5, 6, 7]],
  ['花园散步', 'In the garden', [8, 9, 10, 11]],
  ['池塘边的朋友', 'By the pond', [12, 13, 14, 15]],
]
export const vowels = [
  ['a', 'ā á ǎ à', '啊', '张大嘴巴，声音拉长。', 'Open your mouth wide.'],
  ['o', 'ō ó ǒ ò', '喔', '嘴唇拢圆，轻轻发声。', 'Round your lips.'],
  ['e', 'ē é ě è', '鹅', '嘴角放松，嘴巴微开。', 'Relax your lips and open slightly.'],
  ['i', 'ī í ǐ ì', '衣', '露出小牙，嘴角向两边。', 'Smile and show your teeth.'],
  ['u', 'ū ú ǔ ù', '屋', '嘴唇向前，像吹泡泡。', 'Round your lips as if blowing bubbles.'],
  ['ü', 'ǖ ǘ ǚ ǜ', '鱼', '先发衣，再把嘴唇拢圆。', 'Start with ī and round your lips.'],
]
export const tones = [
  ['妈', 'mā', '妈妈', 'mother'],
  ['麻', 'má', '芝麻', 'sesame'],
  ['马', 'mǎ', '小马', 'horse'],
  ['骂', 'mà', '责骂', 'scold'],
]
export const catalogs = {
  math: [
    ['balance','天平小商店','Balance shop',2],
    ['count', '点点数数', 'Touch and count', 0],
    ['compare', '哪边更多', 'Which has more?', 1],
    ['split', '分水果', 'Share the fruit', 3],
    ['pattern', '接着摆', 'Finish the pattern', 9],
    ['plus', '又来了几个', 'Adding up', 15],
    ['minus', '还剩几个', 'Taking away', 7],
    ['neighbor', '数字邻居', 'Number neighbors', 13],
  ],
  pinyin: [
    ['spellPairs', '拼音找朋友', 'Pinyin pairs', 6],
    ['vowels', '六个单韵母', 'Six vowels', 10],
    ['initials', '声母发音', 'Initial sounds', 12],
    ['tone', '四声小山坡', 'Four tones', 4],
    ['spell', '看图拼读', 'Blend sounds', 6],
    ['match', '听音找图', 'Listen and match', 8],
  ],
  english: [
    ['fruit', '果园野餐', 'Fruit picnic', 2],
    ['animals', '动物朋友', 'Animal friends', 5],
    ['garden', '花园散步', 'In the garden', 11],
    ['pond', '池塘边的朋友', 'By the pond', 14],
    ['listen', '听词找图', 'Listen and find', 4],
    ['pairs', '图词配对', 'Picture pairs', 4],
    ['sentence', '生活小句子', 'Little sentences', 7],
  ],
}
export const slides = [
  ['sequence', '故事排序', 'Story order', 4],
  ['sun', '太阳系运行', 'Planet orbits', 'orbit'],
  ['gear', '齿轮转动', 'Turning gears', 'gears'],
  ['split', '数的分解', 'Number bonds', 'math/split'],
  ['neighbor', '相邻数', 'Number neighbors', 'math/neighbor'],
  ['compare', '比较大小', 'Compare amounts', 'math/compare'],
  ['pattern', '找规律', 'Patterns', 'math/pattern'],
  ['initials', '声母发音部位', 'Initial sounds', 'pinyin/initials'],
  ['spell', '拼读过程', 'Blending', 'pinyin/spell'],
  ['colors', '颜色点读', 'Colors', 'colors'],
  ['animals', '动物点读', 'Animals', 'english/animals'],
]
export const subjects = [
  ['math', '数学', 'Math', 0],
  ['pinyin', '拼音', 'Pinyin', 12],
  ['english', '英语', 'English', 4],
]
export const initials = [
  ['b', '玻', '杯子', '双唇闭合再放开，气流轻。', 'Close and release your lips gently.'],
  ['p', '坡', '苹果', '双唇放开，吹出一口气。', 'Release a puff of air between your lips.'],
  ['m', '摸', '小猫', '双唇合拢，鼻子轻轻哼。', 'Close your lips and hum through your nose.'],
  ['f', '佛', '风筝', '上牙轻碰下唇，让气通过。', 'Touch your lower lip with your upper teeth.'],
  ['d', '得', '大树', '舌尖抵上牙背，轻轻放开。', 'Touch behind your upper teeth and release gently.'],
  ['t', '特', '兔子', '舌尖放开时送一股气。', 'Release a puff of air behind your upper teeth.'],
  ['n', '呢', '小鸟', '舌尖抵上牙背，气从鼻子走。', 'Hold your tongue behind your upper teeth and hum.'],
  ['l', '勒', '蓝天', '舌尖抵上牙背，气从两边走。', 'Let air flow past the sides of your tongue.'],
  ['g', '哥', '哥哥', '舌根抬起，轻轻放开。', 'Raise and gently release the back of your tongue.'],
  ['k', '科', '开心', '舌根放开时送气。', 'Release air from the back of your mouth.'],
  ['h', '喝', '花朵', '舌根靠近软腭，让气流通过。', 'Breathe out over the back of your tongue.'],
  ['j', '鸡', '积木', '舌面前部抬起，轻轻放开。', 'Raise the front of your tongue, then release it.'],
  ['q', '七', '气球', '舌面放开，送一股气。', 'Release with a little puff of air.'],
  ['x', '西', '小鱼', '嘴角微笑，气从舌面流过。', 'Smile and let air flow over your tongue.'],
  ['zh', '知', '竹子', '舌尖翘起，轻轻放开。', 'Curl your tongue tip up and release.'],
  ['ch', '吃', '小车', '舌尖翘起，送一股气。', 'Curl your tongue tip and puff out air.'],
  ['sh', '诗', '树叶', '舌尖微翘，轻轻送气。', 'Curl the tip slightly and breathe out.'],
  ['r', '日', '日落', '舌尖微翘，声带振动。', 'Curl the tip slightly and use your voice.'],
  ['z', '资', '早安', '舌尖靠上牙背，轻轻放开。', 'Keep the tip near your upper teeth and release.'],
  ['c', '次', '草莓', '舌尖靠上牙背，送一股气。', 'Release a puff of air near your upper teeth.'],
  ['s', '丝', '森林', '舌尖放平，气流轻轻通过。', 'Keep your tongue flat and hiss gently.'],
  ['y', '一', '鸭子', '听一听，衣服的衣。', 'Listen to the beginning of yī.'],
  ['w', '屋', '乌云', '嘴唇拢圆，听一听屋。', 'Round your lips and listen to wū.'],
]
export function roundFor(mode, index, older) {
  const capacity = older ? 10 : 5
  const a = 1 + ((index * 5 + 1) % (capacity - 1)),
    b = 1 + (index % (capacity - a))
  if (mode === 'count') return { a, b, answer: 1 + ((index * 3 + 2) % capacity) }
  if (mode === 'neighbor') return { a, b, answer: a + 1 }
  if (mode === 'compare')
    return { a: index % 2 ? a + b : a, b: index % 2 ? a : a + b, answer: index % 2 ? 0 : 1 }
  if (mode === 'minus') return { a: a + b, b, answer: a }
  if (mode === 'split') return { a: a + b, b, answer: a }
  if (mode === 'plus') return { a, b, answer: a + b }
  const pattern = older ? [0, 0, 1] : [0, 1]
  const row = Array.from({ length: 4 + (index % 3) }, (_, i) => pattern[i % pattern.length])
  return { a, b, row, answer: pattern[row.length % pattern.length] }
}
export function choices(answer, turn, limit = 10) {
  const first = Math.max(0, Math.min(limit - 2, answer - 1))
  const values = [first, first + 1, first + 2]
  return values.map((_, i) => values[(i + turn) % 3])
}
