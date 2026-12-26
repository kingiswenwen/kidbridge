// Dialogue for the public lessons only. Owner lessons carry their own reviewed
// introductions, distractor clues and follow-up goals in the response.
export function publicPaths(kind, lesson, t, older, portion) {
  const pair = (intro, question, goal) => ({ intro, question, goal })
  let practice, challenge, misconception
  const questions = {
    moon: [
      t(
        '如果真被咬了一口，外圈会在哪里缺一块？',
        'If there were a bite, where would the outside edge be missing?',
      ),
      t('指一指暗的地方。亮面变了，外圈呢？', 'Point to the dark part. What happened to the round edge?'),
    ],
    paint: [
      t('找出黄色。另一滴是什么颜色？', 'Find the yellow. What was the other drop?'),
      t('红色换掉以后，哪两滴变成了绿色？', 'When red came out, which two drops made green?'),
    ],
    seed: [
      t('哪一边冒了根？那边的纸巾摸起来怎样？', 'Which bean grew a root? What was its towel like?'),
      t(
        '两颗一样暖，哪一颗先长根？它多了什么？',
        'Both were warm. Which grew a root first? What did it have?',
      ),
    ],
    share: [
      t(
        '先看看盘子外面。剩下的够再分一轮吗？',
        'Look outside the plates. Is there enough for another round?',
      ),
      t('每人都拿到一样多时，还剩几个？', 'When the plates match, how many are left?'),
    ],
    shadow: [
      t('指指更大的车影。那时小车停在哪里？', 'Point to the bigger shadow. Where did you park the car?'),
      t(
        '看两边的车轮。小车靠近灯时，哪边的影子更大？',
        'Compare the wheels. How big is the shadow near the lamp?',
      ),
    ],
  }
  lesson.coach.ideas = lesson.coach.ideas.map((idea, i) => ({ ...idea, revisit: questions[kind][i] }))
  if (kind === 'moon') {
    practice = pair(
      t('先盯住圆边，慢慢拨。', 'Watch the round edge as you slide.'),
      t('月牙暗暗的那一边还在吗？', 'Is the dark side of a crescent still there?'),
      t('沿圆边找出月亮没亮的部分', 'Trace the rim to find the unlit part of the Moon'),
    )
    challenge = pair(
      t('把月亮换成一颗球。', 'Let’s use a ball as our Moon.'),
      lesson.coach.next,
      t('在白天和夜晚的天空里找月亮', 'Spot the Moon in daylight and at night'),
    )
    misconception = t(
      '球还握在手里。换个地方看一看，摸到的大小变了吗？',
      'Hold the ball. Does it feel any smaller when you move?',
    )
  } else if (kind === 'paint') {
    practice = pair(
      t('只换一滴，看看叶子的颜色。', 'Change just one drop. Watch the leaf color.'),
      t('有了蓝色，怎么给小芽画绿叶？', 'Starting with blue, how could we paint green leaves?'),
      t('选择一种颜料和蓝色混合，观察能否调出绿色', 'Find the paint that turns blue into green'),
    )
    challenge = pair(
      older
        ? t('同一滴蓝，换个伙伴。', 'Keep the blue and change its partner.')
        : t('从两对颜料里找线索。', 'Look at the two pairs of paints.'),
      lesson.coach.next,
      t('试着调出像橙子一样的颜色', 'Mix a color that looks like an orange'),
    )
    misconception = t(
      '红和黄调出了橙色。叶子需要哪一种凉凉的颜色？',
      'Red and yellow made orange. Which cooler color could help?',
    )
  } else if (kind === 'seed') {
    practice = pair(
      t('这次只看哪一颗喝到了水。', 'Look for the bean that got water.'),
      t('换一边浇水，哪颗会先长根？', 'If we switch the water to the other side, which bean will sprout?'),
      t('只改变纸巾的干湿，观察豆子的变化', 'Change only the moisture and watch the beans'),
    )
    challenge = pair(
      t('再想想没有水的豆子。', 'Think about the dry bean again.'),
      lesson.coach.next,
      t('比较两天里根尖生长的方向', 'Compare the direction of a root tip over two days'),
    )
    misconception = t(
      '看看刚才那颗没喝水的豆子，它有小根吗？',
      'Remember the dry bean. Could you see a root on it?',
    )
  } else if (kind === 'share') {
    const original = lesson.tasks[0]
    const number = original.target === 4 && original.shares === 2 ? 6 : 4
    practice = pair(
      t('每次只给一位朋友放一个。', 'Give just one to one friend at a time.'),
      t(
        portion(number, original.object, false) + '，两个人怎么分？',
        'How can two friends share ' + portion(number, original.object, true) + '?',
      ),
      t('轮流分成一样多的两份', 'Take turns and share equally between two friends'),
    )
    challenge = pair(
      older
        ? t('朋友不变，只换物品的总数。', 'Keep the same friends but change the total.')
        : t('只数一个盘子，别把剩下的算进去。', 'Count one plate. Leave the extras aside.'),
      lesson.coach.next,
      t('改变人数或总数，找出什么时候会有剩余', 'Find when the number of friends or items leaves an extra'),
    )
    misconception = t(
      '只点着一个盘子里面的物品，再数一次。',
      'Point to just one plate. Count only the items on it.',
    )
  } else if (kind === 'shadow') {
    practice = pair(
      t('只动小车，灯和幕布都不动。', 'Move only the car. Keep the lamp and screen still.'),
      t('怎样让车影变得更大？', 'How can we make the car shadow bigger?'),
      t('比较靠近灯和离开灯时的影子', 'Compare shadows near and far from the lamp'),
    )
    challenge = pair(
      t('换个方向试试，影子会怎么变？', 'Try the other way. What might change?'),
      lesson.coach.next,
      t('把改变影子大小的方法用在手影上', 'Try changing the size of a hand shadow'),
    )
    misconception = t(
      '灯和幕布一直没动。想想车影大时小车离谁更近？',
      'The lamp and screen stayed still. Where was the car when its shadow grew?',
    )
  }
  for (const task of [...lesson.tasks, lesson.coach.support.task]) {
    if (task.kind === 'choice')
      task.clues = task.options.map((_, i) => (i === task.answer ? '' : misconception))
  }
  return { practice, challenge }
}
