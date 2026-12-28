// The name "moon" in old bookmarks is Mimi's story. Keep that address intact.
import tree from './story.json' with { type: 'json' }

const shadow = [
  ['傍晚，米米推着小红车，嘟嘟嘟。', 'At dusk, Mimi pushed the little red car. Beep, beep!'],
  ['灯亮了，车后跟着一位黑黑的小客人。', 'The lamp came on. A little dark guest followed the car.'],
  [
    '小车挡住了光。靠近灯，墙上的车影变大了！',
    'The car blocked the light. Near the lamp, its shadow on the wall grew big!',
  ],
  [
    '灯和墙都没动，小车开向墙边，影子又变小了。',
    'The lamp stayed still. As the car rolled toward the wall, its shadow grew smaller.',
  ],
  ['团团来敲门。“能带我一起玩吗？”', 'Tuantuan stopped by. “Can I join in?”'],
  ['两只小爪挥一挥，墙上的小爪也挥一挥。', 'Two paws waved. Two shadows waved back.'],
  [
    '墙上出现了小猫和小兔的影子。猜猜哪一个有长耳朵？',
    'A kitten and a bunny appeared on the wall. Which shadow has long ears?',
  ],
  ['灯关了。“晚安，小影子。明天见。”', 'The light went out. “Good night, little shadow. See you tomorrow.”'],
]
const phases = [
  [
    '小刺猬栗栗指着天空：“一小片月亮，像弯弯的香蕉！”',
    '“A little slice of Moon, like a banana!” Pip pointed up.',
  ],
  ['栗栗把弯月画进本子，留了好多空白。', 'Pip sketched a crescent and left plenty of room.'],
  [
    '过了几晚，月亮亮着的地方像半块饼干。',
    'A few evenings later, the bright part looked like half a cookie.',
  ],
  [
    '又过了一星期，月亮圆圆的。谁偷偷喂饱了它？',
    'About a week later, the Moon looked full. Who had been feeding it?',
  ],
  ['猫头鹰笑了：“月亮一直是个球呀！”', 'Owl chuckled. “The Moon is always a ball!”'],
  [
    '“台灯像太阳，照亮小球的一半。月亮也是这样。”',
    '“The lamp lights up half the ball, just as the Sun lights half the Moon.”',
  ],
  [
    '“月亮绕着地球转，我们看到的亮面就有多有少。”',
    '“As the Moon moves around Earth, we see more or less of its sunny side.”',
  ],
  ['“明晚，我还来画你！”', '“I’ll draw you again tomorrow night!”'],
]
const mix = [
  ['小象朵朵想给窗边的小芽画张像。', 'Dot the elephant wanted to paint the little sprout by the window.'],
  ['可碟子里只有黄颜料和蓝颜料。绿色躲在哪儿？', 'Only yellow and blue paint! Where was green hiding?'],
  ['朵朵先画了个太阳。圆圆的，暖洋洋。', 'Dot painted a round yellow sun. It looked so warm.'],
  ['再画一汪蓝水，给小芽照镜子。', 'Then came a blue puddle, a mirror for the sprout.'],
  ['画笔从黄色滑进蓝色。咦，绿色跑出来了！', 'The brush slipped from yellow into blue. Out popped green!'],
  ['刷，刷！两片小叶子伸了个懒腰。', 'Swish, swish! Two little green leaves stretched out.'],
  [
    '小狐狸带来了红颜料。瞧，画里的草地上开满了花！',
    'Fox brought red paint. Look at all the flowers in the meadow!',
  ],
  [
    '“原来你躲在两种颜色中间呀！”朵朵对小绿叶说。',
    '“So you were hiding between two colors!” Dot whispered to the leaves.',
  ],
]
function edition(id, title, english, lab, age, about, pairs) {
  const base = '/static/kb2-art/' + (id === 'tree' ? '' : id + '/')
  return {
    id,
    title,
    english,
    lab,
    age,
    maxAge: 7,
    about,
    cover: base + (id === 'mix' ? '2' : id === 'luna' ? '1' : '0') + '.webp',
    pages: pairs.map(([zh, en], i) => ({ zh, en, imageUrl: base + (i + 1) + '.webp' })),
  }
}
// The six-page domestic pilot was approved for the public shelf. Only the
// reviewed strings and exported illustrations belong here, never a private ID.
const boots = [
  ['雨停了，咚咚在门垫上找到一只黄雨靴。', 'The rain stopped. Dongdong found one yellow boot on the mat.'],
  [
    '“另一只呢？”小蜗牛慢慢爬向门边的蓝伞。',
    '“Where’s the other one?” A little snail crept toward the blue umbrella by the door.',
  ],
  [
    '咚咚抬起蓝伞。哇，伞下藏着一只黄雨靴！',
    'Dongdong lifted the umbrella. A yellow boot was hiding underneath!',
  ],
  [
    '咚咚把两只黄雨靴并排放好。一只加一只，正好两只！',
    'Dongdong lined up the boots. One boot plus one boot makes two!',
  ],
  [
    '左脚一只，右脚一只。两只黄雨靴，正好一双！',
    'One for the left foot, one for the right. Two yellow boots make a pair!',
  ],
  [
    '扑通！咚咚穿着一双黄雨靴，跳进小水洼。小蜗牛也探出了头。',
    'Splash! Dongdong jumped in a puddle with both boots on. The little snail peeked out, too.',
  ],
]
export const featured = [
  {
    ...edition(
      'boots',
      '另一只雨靴呢？',
      'Where’s the Other Boot?',
      'boots',
      3,
      ['帮小熊咚咚找雨靴，数数一双有几只。', 'Help Dongdong find a missing boot. How many make a pair?'],
      boots,
    ),
    subject: 'math',
    maxAge: 6,
  },
  edition(
    'tree',
    '团团的小树',
    'Tuantuan’s Little Tree',
    'sprout',
    3,
    ['一粒种子，换来一床会响的被子。', 'A seed grows into a rustling blanket.'],
    tree.map((p) => [p.zh, p.en]),
  ),
  edition(
    'mix',
    '绿色躲在哪儿？',
    'Where Is Green Hiding?',
    'paint',
    3,
    ['跟着小象朵朵，找回叶子的颜色。', 'Find the color of leaves with Dot.'],
    mix,
  ),
  edition(
    'moon',
    '米米的影子剧场',
    'Mimi’s Shadow Show',
    'shadows',
    4,
    ['一盏灯，一辆车，影子也来玩。', 'A lamp, a toy car and a playful shadow.'],
    shadow,
  ),
  edition(
    'luna',
    '栗栗的月亮日记',
    'Pip’s Moon Diary',
    'phases',
    5,
    ['跟着小刺猬，看看月亮怎么变。', 'Draw the Moon with a curious hedgehog.'],
    phases,
  ),
]

export function booksForAge(age) {
  return age ? featured.filter((book) => book.age <= age && age <= book.maxAge) : featured
}
