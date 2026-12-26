// The published sample prompts have opt-in recordings. Never build URLs from user input.
const key = (s) => s.replace(/[\s。，、！？]/gu, '')
const lines = new Map([
  [key('你好呀，我是团团！你先猜一猜，我们再一起动手找答案。'), 'discover/hello'],
  [key('栗栗上次画的月亮像圆饼，过了些天，月亮变成了小镰刀。月亮真的变小了吗？'), 'discover/moon-intro'],
  [key('它被咬掉了。'), 'discover/bite'],
  [key('有一块没亮。'), 'discover/dark'],
  [key('那就找找牙印吧！盯着月亮最外面那圈边。'), 'discover/teeth'],
  [key('我们来追一追亮光，看亮和暗的分界线会往哪儿走。'), 'discover/watch'],
  [key('拨动月历，找一轮圆圆的满月。'), 'discover/full'],
  [key('拨动月历，找到看起来只有一半亮的月亮。'), 'discover/half'],
  [key('试着把整个圆都点亮。'), 'discover/light'],
  [key('亮面的形状还不一样，往旁边再拨一格。'), 'discover/step'],
  [key('还没想好也没关系，我们一起试试看。'), 'discover/wait'],
  [key('灯照着一个球。你走到另一边，哪里变了？'), 'discover/ball'],
  [key('球变小了。'), 'discover/shrink'],
  [key('看见的亮面变了。'), 'discover/shine'],
  [key('记住刚才那条没动的圆边。'), 'discover/round'],
  [key('栗栗忘了，月亮变弯的时候，暗的那块去哪儿了？'), 'discover/retell'],
  [key('回到夜空里，这次找找细细的弯月。'), 'discover/thin'],
  [key('小象想画绿叶，可是没有绿色的颜料。先试试哪一种？'), 'discover/paint-intro'],
  [
    key('团团有两颗一样的豆子，准备让它们在同一个暖和的地方睡觉。只让一颗豆子喝水，谁会先长根？'),
    'discover/seed-intro',
  ],
  [
    key('团团和小猫都有一个盘子。它们想分得一样多。不切开，能分得一样多又一个不剩吗？'),
    'discover/share-intro',
  ],
  [key('月亮绕着地球转，我们看到的亮面就有多有少。'), 'books/luna/zh-7'],
  [key('台灯像太阳，照亮小球的一半。月亮也是这样。'), 'books/luna/zh-6'],
])
export function teacherClip(text) {
  const path = lines.get(key(text))
  return path ? '/static/kb-voice/' + path + '.mp3' : null
}
