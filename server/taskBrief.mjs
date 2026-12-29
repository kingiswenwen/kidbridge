export const pictures = [
  'apple',
  'banana',
  'orange',
  'strawberry',
  'cat',
  'panda',
  'rabbit',
  'bird',
  'tree',
  'leaf',
  'flower',
  'sun',
  'horse',
  'car',
  'fish',
  'duck',
  'book',
  'pencil',
  'backpack',
  'chair',
  'cloud',
  'moon',
  'umbrella',
  'bread',
  'milk',
  'cake',
  'dog',
  'pig',
  'cow',
  'sheep',
  'egg',
  'star',
  'planet',
  'rocket',
  'heart',
  'paw',
]
export const taskBrief = [
  'Use the same topic throughout. Give a short title and choose one illustration from ' +
    pictures.join(', ') +
    '. Return title, illustration, lines and tasks.',
  'tasks is an array of two games, one for each middle line. Choose DIFFERENT kinds that serve the learning goal. Every game has kind, hint and feedback (short explanation). Do not reveal solutions or positions in prompts or hints. Use these formats:',
  'choice: options contains 2 or 3 short possible answers, answer is a zero-based index. Exactly one correct.',
  'order: options contains 3 steps in their true chronological order. Ask the learner to arrange them. The player shuffles them.',
  'pair: options lists 3 labels, matches lists 3 short unique partners in the corresponding order. Ask the learner to match pairs. Choose only unambiguous associations.',
  'count: object is an illustration ID from the list. amount is the integer number of identical objects to display from 2 to 5. Ask to count that object, without saying the number. Use only for numerical goals.',
  'build: a hands-on math task. object is an illustration ID, amount is the integer target from 2 to 5 (6 to 9 also allowed at ages 5–6). Ask the child to put that many of this object in an empty basket. State the target in the instruction. Do not tell them what button to press.',
  'compare: ask which basket has more, or fewer, without revealing the answer. direction must be more or fewer. object is a single illustration ID. a and b must be different integers from 1 to 5 (up to 10 at ages 5–6). Baskets are shuffled. For both build and compare, use only when relevant to the learning goal.',
  'Never claim to see or hear a child, never ask for personal data. Use the exact items supported by the interface. For young children keep the prompt to one action. Connect feedback to the concept, not the position of a button.',
  'Keep labels under 24 characters, hint and feedback under 80. Do not include markup or URLs.',
].join('\n')

// The parent sees every route before a handoff. Never stream raw output into the child's lesson.
export const coachingBrief = [
  'Plan a conversation, an experiment and a chance to teach a grown-up. Use the parent question and goal to choose a specific observation, not generic encouragement.',
  'In addition to title, illustration, lines and tasks, return a coach object with these exact keys:',
  'question: one short concrete prediction question about the opening story. Let the child have an idea before demonstrating. Do not give away the answer in lines[0].',
  'ideas: exactly two objects {label,reply}. Each label is a distinct plausible child guess (under 24 characters). Each reply responds specifically to that guess and suggests what to look for in the first activity. No judgment or praise, do not assert a misconception as fact. Use words in both labels rather than bare digits. Keep each reply under 90 characters.',
  'support: {line,task}. If help was needed on the first task, try a simpler representation of the SAME idea instead of the second task. Use one concrete instruction, one new task in the supported formats, lighter vocabulary, smaller numbers or a two-way contrast. Do not repeat the first or second exercise.',
  'Keep tasks[1] and lines[2] as a real transfer to a new situation for an independent learner. lines[3] invites a child to explain the idea to the bunny. It must work after either route.',
  'home: a short, specific parent-child activity away from the screen, requiring no purchases, heat, sharp tools, small loose objects, electrical equipment or outdoor hazards. Ask the adult to do it together.',
  'next: one new question that follows naturally from this discovery and extends the concept.',
  'For build and share, state the exact amount with digits in the spoken line, including the number of friends in share. For compare, check that more/fewer matches the direction field. Use the same rules for the support line. Recheck every hint and feedback against the goal.',
  'All child speech, prompts, home and next in the selected language. One short sentence per field. Never include personal details, audio, scores or external references.',
  'For relevant topics you may use a hands-on experiment instead of one game. Use {kind:"experiment",lab,target,hint,feedback}, with EXACTLY these lab and target combinations. Align the spoken prompt with the target.',
  'moon: target full (find the full moon), half (find half the visible disk lit) or crescent (find a thin crescent). The Moon is always a sphere. Sunlight illuminates one half and the part seen from Earth varies. No eclipse.',
  'paint: target green, orange or purple. Mix two different paints. Do not name the recipe in the instruction. seed: target left or right. Dampen only the specified towel and watch roots appear. Adequate warmth and air are assumed.',
  'share: target an integer 2–5, or up to 10 for ages 5–6 or when a parent explicitly requests this total. Also include object, one of apple, banana, orange, strawberry, leaf or flower. Add shares (2, 3 or 4 friends, no greater than target). Use integer division. Every plate must contain floor(target divided by shares). The remainder stays outside. Never suggest a partial round or unequal finish in any hint, option, demonstration or branch. State total items, number of friends and rule, never the answer. Respect the parent’s quantities. If unsupported, use a different kind of task.',
].join('\n')

export const guidedBrief = [
  'For each idea add revisit, a short, concrete question to ask AFTER either route. Tie it to that specific guess and a visible observation. Keep it open, never praise a wrong prediction or assume the child changed their mind. The two revisit questions must differ.',
  'Also include coach.paths with exactly two teaching routes. Return {"practice":{"intro":"…","question":"…","goal":"…"},"challenge":{"intro":"…","goal":"…"}}.',
  'practice.intro invites a smaller observation immediately BEFORE coach.support.line. challenge.intro connects game one to lines[2]. Never assume the first game was completed. Avoid generic praise. Keep each intro under 65 characters.',
  'practice.question is a concrete new question to revisit the hard idea with a different everyday example. challenge uses coach.next for an extension. These two questions must differ. Each goal is one observable follow-up goal specific to its question, under 85 characters. It must not describe a child or the prior session.',
  'For EVERY choice task, including the support task, add clues, an array of strings in the SAME order as options. Put an empty string at the correct answer index. For every incorrect option give a brief, distinct clue about that misconception, never the answer or the position of a button. Avoid reading the options in display order.',
  'For a paint experiment whose target is green or purple only, a simpler support task may include fixedBlue:true. Blue will stay in the tray. The learner then chooses a second paint.',
  'For light and shadow questions the experiment lab "shadow" is available. A red toy car moves between a fixed lamp and screen. target "big" means the largest shadow by the lamp. "small" means the smallest shadow by the screen. The car stays the same size. Ask for an extreme, without telling which direction to move. A simpler support task can include oneAway:true to start one step from the target.',
  'Use only the selected lesson language for all spoken text and goals. Do not mention recordings, names, grades, scores, personal traits or private child data. Do not claim to observe or listen to a child.',
].join('\n')

// Shared by the service and the player. The model supplies the context, but
// all quantities, the answer key and the explanation come from integer division.
export const shareLimit = 20
export const items = {
  star: ['颗星星', 'stars'],
  egg: ['枚鸡蛋', 'eggs'],
  cake: ['个蛋糕', 'cakes'],
  cookie: ['块饼干', 'cookies'],
  rocket: ['枚火箭', 'rockets'],
  dinosaur: ['只恐龙', 'dinosaurs'],
  apple: ['个苹果', 'apples'],
  banana: ['根香蕉', 'bananas'],
  orange: ['个橙子', 'oranges'],
  strawberry: ['颗草莓', 'strawberries'],
  leaf: ['片树叶', 'leaves'],
  flower: ['朵花', 'flowers'],
}
// Only controlled story motifs travel from a profile to a lesson. A
// concrete parent question takes precedence over a preference.
export const motifs = {
  train: ['火车', 'train', '🚂'],
  rocket: ['火箭', 'rocket', '🚀'],
  dinosaur: ['恐龙', 'dinosaur', '🦕'],
  ocean: ['海洋', 'ocean', '🐠'],
  forest: ['森林', 'forest', '🌳'],
}
export function motifOf(text = '') {
  if (typeof text !== 'string') return
  if (/火车|列车|高铁|🚂|\b(?:trains?|locomotives?)\b/i.test(text)) return 'train'
  return Object.keys(motifs).find(
    (k) => k !== 'train' && (text.includes(motifs[k][0]) || text.toLowerCase().includes(k)),
  )
}
export function sharingMotif(input) {
  return motifOf(input.topic) || motifOf(input.goal)
}
export const sharePicture = (id) => ({ cookie: 'cake', dinosaur: 'paw' })[id] || id
export function validShare(spec) {
  return (
    !!spec &&
    Object.hasOwn(items, spec.object) &&
    [2, 3, 4].includes(spec.shares) &&
    Number.isInteger(spec.target) &&
    spec.target >= spec.shares &&
    spec.target <= shareLimit
  )
}
export function familyBoard(input) {
  const spec = explicitShare(input.topic) || explicitShare(input.goal)
  if (spec) return spec
  // When no inventory was supplied, show the same proposed board in the
  // confirmation sheet and use it on the server after guardian approval.
  const topic = typeof input.topic === 'string' ? input.topic : ''
  const scene = sharingMotif(input)
  if (!scene || !/均分|平均分|分给|怎么分|平分|\b(?:share|sharing|divide|split|equal shares)\b/i.test(topic))
    return
  const numbers = topic
    .normalize('NFKC')
    .replace(/\d+\s*(?:岁|years? old)/gi, '')
    .match(/\d+|[二三四五六七八九十]|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi)
  if (numbers) return
  const young = input.ageGroup === '3-4'
  return {
    target: young ? 5 : 8,
    shares: young ? 2 : 3,
    object: scene === 'rocket' ? 'star' : scene === 'dinosaur' ? 'leaf' : 'apple',
  }
}
export function division(total, people) {
  if (!Number.isInteger(total) || ![2, 3, 4].includes(people) || total < people || total > shareLimit)
    throw RangeError('Invalid whole-item sharing problem')
  const each = Math.floor(total / people)
  const remainder = total % people
  return { each, remainder, plates: Array(people).fill(each) }
}

export function explicitShare(text) {
  if (typeof text !== 'string') return
  const q = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\b(among|between|for)\s+(\d+|two|three|four)\s*([?.!]|$)/g, '$1 $2 friends$3')
  if (
    !/分给|平均分|平分|分成|怎么分|人分|均分|\b(?:shar(?:e|ed|ing)|divid(?:e|ing|ed)|split|equally|among|between)\b/.test(
      q,
    )
  )
    return
  if (
    /\d[.,/]\d|[-−]\s*\d|负\d|(?:和|加上|还有|与|、)\s*(?:苹果|橙子|花朵|树叶|香蕉|草莓)|\b(?:and|plus)\s+(?:apples?|oranges?|bananas?|flowers?|leaves|strawberries)\b/.test(
      q,
    )
  )
    return
  const digits =
    'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
      ' ',
    )
  const number = (s) =>
    /^\d+$/.test(s)
      ? Number(s)
      : s.length === 1
        ? '零一二三四五六七八九十'.indexOf(s.replace('两', '二'))
        : s === '二十'
          ? 20
          : /^十[一二三四五六七八九]$/.test(s)
            ? 10 + '零一二三四五六七八九'.indexOf(s[1])
            : digits.indexOf(s)
  const matches = [
    ...q.matchAll(
      /(\d+|[一二两三四五六七八九十]+|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b)\s*(?:个|颗|根|片|朵|位|只|枚|块|艘|架|名)?\s*(星星|鸡蛋|蛋糕|饼干|火箭|恐龙蛋|恐龙|stars?|eggs?|cakes?|cookies?|rockets?|dinosaurs?|香蕉|苹果|草莓|橙子|树叶|叶子|花朵?|bananas?|apples?|strawberr(?:y|ies)|oranges?|lea(?:f|ves)|flowers?|人|朋友|小朋友|孩子|盘子|小伙伴|同学|小兔子?|小动物|小恐龙|宇航员|people|friends|kids|children|plates|students|rabbits|astronauts|players|brothers|sisters|siblings|classmates)/g,
    ),
  ]
  if (matches.length !== 2) return
  const pair = matches.map(([, n, name]) => ({
    n: number(n),
    object: Object.keys(items).find(
      (key) =>
        items[key][0].slice(1) === name ||
        items[key][1] === name ||
        key === name ||
        (name === '叶子' && key === 'leaf') ||
        (name === '花朵' && key === 'flower') ||
        (name === '恐龙蛋' && key === 'egg'),
    ),
  }))
  // In "8 apples among 3 dinosaurs", dinosaurs are the recipients.
  if (pair.every((p) => p.object)) {
    const groups = matches
      .map((m, i) =>
        /^(?:恐龙|火箭|dinosaurs?|rockets?)$/.test(m[2]) &&
        /(?:分给|给|among|between|for|to)\s*$/i.test(q.slice(0, m.index))
          ? i
          : -1,
      )
      .filter((i) => i >= 0)
    if (groups.length === 1) pair[groups[0]].object = undefined
    else if (
      ['dinosaur', 'rocket'].includes(pair[0].object) &&
      /share|平分|均分/.test(q.slice(matches[0].index, matches[1].index))
    )
      pair[0].object = undefined
  }
  const fruit = pair.filter((p) => p.object),
    people = pair.filter((p) => !p.object)
  if (fruit.length === 1 && people.length === 1)
    return { target: fruit[0].n, shares: people[0].n, object: fruit[0].object }
}

export function sharingCopy({ target, shares = 2, object }, en) {
  const { each, remainder } = division(target, shares)
  const amount = target + (en ? ' ' + items[object][1] : items[object][0])
  return {
    each,
    remainder,
    amount,
    line: en
      ? `Share ${amount} equally among ${shares} friends. Leave extras aside.`
      : `把${amount}平均分给${shares}位朋友，分不完的留下。`,
    hint: en
      ? 'Give one to everyone per round. Stop before a round you cannot finish.'
      : '轮流给每个盘子放一个。不够再分完整的一轮，就把剩下的放在盘外。',
    feedback: en
      ? `${each} each, ${remainder} left over. Check: ${shares} × ${each} + ${remainder} = ${target}.`
      : `每人${each}${items[object][0][0]}，剩${remainder}${items[object][0][0]}。验算：${shares} × ${each} + ${remainder} = ${target}。`,
  }
}

// Keep fictional places and characters separate from arithmetic. Only the
// validated board supplies quantities, including on a saved lesson replay.
export function sharingScene(text, en, scene) {
  // Model-proposed names must occur verbatim in the brief. Never import a
  // sentence or quantities from the model into a corrected math prompt.
  const literal = (name) => {
    if (typeof name !== 'string' || !text.includes(name)) return ''
    if (en)
      return /^[A-Za-z]+(?: [A-Za-z]+){0,3}$/.test(name) &&
        name.length <= 30 &&
        !/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|give|each|left|share|split|divide)\b/i.test(
          name,
        )
        ? name
        : ''
    return /^[\p{Script=Han}]{2,12}$/u.test(name) && !/[零一二两三四五六七八九十每分剩给拿均]/.test(name)
      ? name
      : ''
  }
  const named = (choices) => choices.find(([pattern]) => pattern.test(text))?.[en ? 2 : 1] || ''
  const place =
    literal(scene?.place) ||
    named([
      [
        /森林(?:里的|的|里)?水果(?:店|铺|摊|超市)|forest fruit (?:shop|store|stand)/i,
        '森林水果店',
        'the forest fruit shop',
      ],
      [/水果(?:店|铺|摊)|fruit (?:shop|store|stand)/i, '水果店', 'the fruit shop'],
      [/森林|forest/i, '森林', 'the forest'],
      [/果园|orchard/i, '果园', 'the orchard'],
      [/幼儿园|kindergarten/i, '幼儿园', 'kindergarten'],
      [/野餐|picnic/i, '野餐会', 'the picnic'],
      [/农场|farm/i, '农场', 'the farm'],
      [/花园|garden/i, '花园', 'the garden'],
    ])
  const hero =
    literal(scene?.hero) ||
    named([
      [/小白兔|white rabbit/i, '小白兔', 'Little White Rabbit'],
      [/小兔子|小兔|bunny|rabbit/i, '小兔子', 'Bunny'],
      [/小松鼠|squirrel/i, '小松鼠', 'Squirrel'],
      [/小熊|bear/i, '小熊', 'Bear'],
      [/小猫|kitten/i, '小猫', 'Kitten'],
      [/小刺猬|hedgehog/i, '小刺猬', 'Hedgehog'],
      [/团团|tuantuan/i, '团团', 'Tuantuan'],
    ])
  return { place, hero }
}
export function newShareTotal(target, shares, older) {
  const max = target > 10 ? shareLimit : older || target > 5 ? 10 : 5
  const remainder = target % shares
  if (!remainder) return target < max ? target + 1 : target - 1
  const next = target + shares - remainder
  return next <= max ? next : target - remainder
}

// One complete round plus a visible remainder. Keep the original friends
// and remainder when that fits within five items. Three for two is the
// smallest whole-item example with a nonzero remainder.
export function sharingPractice(first, transfer, en) {
  const { target, shares = 2, object } = first
  const left = target % shares || 1
  const keepGroup = shares + left <= 5 && shares + left < target
  const board = {
    kind: 'experiment',
    lab: 'share',
    object,
    shares: keepGroup ? shares : 2,
    target: keepGroup ? shares + left : 3,
  }
  // A minimal board can coincide with the original or its transfer.
  // In that case change the material instead of repeating the same board.
  if (
    [first, transfer].some(
      (t) => t && t.target === board.target && (t.shares ?? 2) === board.shares && t.object === object,
    )
  )
    board.object = object === 'apple' ? 'banana' : 'apple'
  const { line, feedback } = sharingCopy(board, en)
  const hint = en
    ? 'Give each friend one. Are there enough left for everyone to have another?'
    : '先给每位朋友一个。看看剩下的够不够每人再拿一个。'
  return { line, task: { ...board, hint, feedback } }
}
// Apply only to validated, structured model output, never to a failed request.
// Avoid propagating model guesses as arithmetic facts through a different path.
export function verifiedSharing(lesson, spec, en, input = lesson) {
  const t = (zh, english) => (en ? english : zh)
  const { target, object, shares = 2 } = spec
  const main = sharingCopy(spec, en)
  const task = (n, k) => {
    const { hint, feedback } = sharingCopy({ target: n, shares: k, object }, en)
    return { kind: 'experiment', lab: 'share', object, target: n, shares: k, hint, feedback }
  }
  const next = t('如果多一件，能不能再分一整轮？', 'With one more item, could everyone get another one?')
  const challenge = task(
    input.transferTotal ?? newShareTotal(target, shares, input.older ?? input.ageGroup === '5-6'),
    shares,
  )
  const { place, hero } = sharingScene(
    [input.topic, input.custom, input.goal].filter(Boolean).join(' '),
    en,
    lesson.scene,
  )
  const location = place ? t('在' + place + '，', 'At ' + place + ', ') : ''
  const who = hero || t('团团', 'Tuantuan')
  const opening =
    place || hero
      ? t(
          location + who + '准备了' + main.amount + '，来了' + shares + '位朋友。',
          location + who + ' has ' + main.amount + ' for ' + shares + ' friends.',
        )
      : t(`桌上有${main.amount}，来了${shares}位朋友。`, `There are ${main.amount} for ${shares} friends.`)
  const second = sharingCopy(challenge, en)
  const open = (line) =>
    typeof line === 'string' &&
    !/[\d零一二三四五六七八九十两分剩给拿均多半少]|\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|share|give|left|each|extra|rest|more|fewer|all|half|unequal|different|keep|another|none)\b/i.test(
      line,
    )
  const result = {
    ...lesson,
    scene: { place, hero },
    illustration: object,
    title:
      place || hero
        ? t(
            (place ? place + '的' : '') + who + '怎么分' + main.amount + '？',
            who + ' shares ' + main.amount + (place ? ' at ' + place : ''),
          )
        : t(`${main.amount}怎么平均分？`, `How can we share ${main.amount} equally?`),
    lines: [
      opening,
      main.line,
      second.line,
      t(
        '怎么知道一样多？盘外的够再分一轮吗？',
        'How do you know it is fair? Can you make another full round?',
      ),
    ],
    tasks: [task(target, shares), challenge],
  }
  if (lesson.coach) {
    // Retain the model's open-ended reflection if it contains no allocation advice.
    if (open(lesson.lines[3]) && /[?？]$/.test(lesson.lines[3])) result.lines[3] = lesson.lines[3]
    if (hero || place)
      result.lines[3] = t(
        '告诉' + who + '，两次分完后剩下的一样多吗？',
        'Tell ' + who + ' how the leftovers changed.',
      )
    result.coach = {
      question: t('每人一样多，还会剩下吗？', 'Will any be left if everyone gets the same number?'),
      ideas: [
        {
          label: t('可能有剩余', 'There might be extras'),
          reply: t('完整地分一轮，看看盘外还剩多少。', 'Try one full round and look at what is left.'),
          revisit: t('盘外的够所有人再拿一个吗？', 'Are there enough extras for everyone?'),
        },
        {
          label: t('也许刚好分完', 'It might work out exactly'),
          reply: t('每轮都要照顾到每位朋友。', 'Check every friend in each round.'),
          revisit: t('怎样确认最后一轮分完了？', 'How can we check the last round was complete?'),
        },
      ],
      support: sharingPractice(spec, challenge, en),
      home: open(lesson.coach.home)
        ? lesson.coach.home
        : t(
            '跟大人一起分袜子。每人一样多，多出的放在旁边。',
            'Share socks with a grown-up. Make equal piles and set extras aside.',
          ),
      next,
      paths: {
        practice: {
          intro: t('先分一轮，再看看盘外剩下多少。', 'Try one round, then count what is left.'),
          question: t('盘外的够每个人再拿一个吗？', 'Can every friend get one more?'),
          goal: t('分得一样多，再数剩余', 'Share equally and count the leftovers'),
        },
        challenge: {
          intro: t(who + '换了总数。先猜会不会剩，再动手分。', who + ' changed the total. Will any be left?'),
          question: next,
          goal: t('判断够不够分完整的一轮', 'Decide whether a full round is possible'),
        },
      },
    }
  }
  return result
}

// Shared wire format. The model origin is set only after server validation.
export const edition = 'topic-20261227'
export const palettes = ['meadow', 'night', 'sunrise', 'lagoon', 'berry']
export const layouts = ['window', 'orbit', 'hills']
export const designBrief = [
  'Design a new lesson for this particular topic. Never copy unrelated examples or use a stock introduction.',
  'Also return topicAnchor, a literal short meaningful word or phrase copied from the input topic, and concept, its name in the lesson language.',
  'Put concept verbatim in the title and in at least one spoken line. Use specific topic objects in the predictions and games.',
  'Design a cover: return cover as {focus,accent,palette,layout}. Select two different picture IDs from the illustration vocabulary. Focus depicts the topic; accent is a relevant supporting object.',
  'Use moon for lunar topics, tree or leaf for germination, fish for underwater topics, and leaf or sun for blue and yellow paint. Match the cover to the topic rather than showing a generic guide.',
  'For the same input and lesson language, use topicAnchor itself in the title or opening. Include a key subject word in the activities as well.',
  'palette is one of ' +
    palettes.join(', ') +
    '. layout is one of ' +
    layouts.join(', ') +
    '. The app renders the title and selected artwork. No URLs, HTML or external resources.',
  'When a numeric sharing activity is requested, use the specified item for focus. Otherwise do not choose a sharing game unless the topic is about sharing.',
].join(' ')
export function validCover(cover) {
  return (
    !!cover &&
    (pictures.includes(cover.focus) || cover.focus === 'train') &&
    pictures.includes(cover.accent) &&
    cover.focus !== cover.accent &&
    palettes.includes(cover.palette) &&
    layouts.includes(cover.layout)
  )
}
const norm = (s) => (typeof s === 'string' ? s.normalize('NFKC').toLowerCase().trim() : '')
const themes = [
  [
    /种子|发芽|种树|\b(?:sprout\w*|seeds?|germinat\w*)\b/i,
    /种子|发芽|豆|幼苗|芽|seeds?|bean|sprout|seedling|germinat/i,
  ],
  [/月亮|月相|\b(?:moon|lunar)\b/i, /月亮|月相|月球|月牙|弯月|moon|lunar/i],
  [
    /混色|调色|颜料|混在一起.*色|\b(?:paints?|mix\w*.*colou?rs?|blue.*yellow)\b/i,
    /颜料|色|蓝|黄|绿|paint|colou?r|blue|yellow|green|mix/i,
  ],
  [/影子|影长|shadow/i, /影|shadow/i],
  [/恐龙|dinosaur/i, /恐龙|龙|dinosaur|dino\b/i],
  [/香蕉|banana/i, /香蕉|banana/i],
  [/海底|海洋|ocean|underwater/i, /海|鱼|ocean|underwater|fish|sea/i],
]
export function acceptsDesign(input, data) {
  if (
    !Array.isArray(data?.tasks) ||
    !Array.isArray(data?.coach?.ideas) ||
    !validCover(data?.cover) ||
    !norm(data.title) ||
    !Array.isArray(data.lines)
  )
    return false
  const anchor = norm(data.topicAnchor),
    concept = norm(data.concept)
  if (
    !/[a-z0-9\p{Script=Han}]/iu.test(anchor) ||
    !/[a-z0-9\p{Script=Han}]/iu.test(concept) ||
    !norm(input.topic).includes(anchor) ||
    !norm(data.title).includes(concept)
  )
    return false
  if (!data.lines.some((line) => norm(line).includes(concept))) return false
  const art = [
    [/月亮|月相|\b(?:lunar|moon)\b/i, ['moon']],
    [/发芽|种子|\bseeds?\b|germinat/i, ['tree', 'leaf', 'flower']],
    [/蓝.*黄|黄.*蓝|blue.*yellow|yellow.*blue/i, ['leaf', 'sun']],
    [/海洋|海底|underwater|ocean/i, ['fish']],
  ].find(([re]) => re.test(input.topic))
  if (art && !art[1].includes(data.cover.focus) && !art[1].includes(data.cover.accent)) return false
  const rule = themes.find(([key]) => key.test(input.topic))
  const interaction = [
    data.coach?.question,
    ...(data.coach?.ideas || []).map((i) => i?.label),
    ...data.lines.slice(1, 3),
    ...data.tasks.flatMap((t) => [t?.hint, t?.feedback, ...(Array.isArray(t?.options) ? t.options : [])]),
  ].join(' ')
  const sameLanguage = /\p{Script=Han}/u.test(anchor) !== input.en
  if (sameLanguage && !norm(data.title + ' ' + data.lines.join(' ')).includes(anchor)) return false
  if (rule && (!rule[1].test(data.title + ' ' + data.lines[0]) || !rule[1].test(interaction))) return false
  return data.lines.length === 4 && new Set(data.lines.map(norm)).size === 4
}

// A fixed interactive board carries the mathematical claims. The API supplies
// the fictional setting and reflection, never a clock position or answer key.
// Parse only a small, closed arithmetic language. No evaluation of user code.
// Malformed, chained, negative and out-of-range problems never become open
// model-authored multiple choice lessons.
const numbers = '零 一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十'.split(
  ' ',
)
const englishNumbers =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
    ' ',
  )
function numeric(s) {
  if (/^\d+$/.test(s)) return Number(s)
  const zh = numbers.indexOf(s.replace('两', '二'))
  return zh < 0 ? englishNumbers.indexOf(s.toLowerCase()) : zh
}
export function statedAge(topic = '') {
  const raw = topic
    .normalize('NFKC')
    .match(
      /(?:^|[^\d])(\d{1,2}|[三四五六七八九]|three|four|five|six|seven|eight|nine)\s*(?:周?岁|[- ]?years?[- ]old|yo\b)|(?:age[d]?\s+)(\d{1,2})\b/i,
    )
  return raw ? numeric(raw[1] || raw[2]) : null
}
// A count and a removal are operands even when a story separates them.
// Only accept a single operation. Never infer a missing operand from a
// proposed answer, an age, a teaching method or a second removal.
const quantity = '(?:\\d+|[零一二三四五六七八九十两]+|\\b(?:' + englishNumbers.join('|') + ')\\b)'
const removal =
  /拿走|拿掉|取走|取出|去掉|移走|送走|送出|用掉|吃掉|吃了|卖掉|飞走|跑走|走掉|搬走|丢了|少了|减去|减掉|减少|减(?!法)|\b(?:tak(?:e|es|ing)|took|taken) away\b|\b(?:remove[ds]?|subtract(?:ed|s)?)\b/gi
function subtractionStory(text) {
  const q = text
    .replace(
      /十格框|破十|凑十|一共|一起|拿走一步|一步|一个一个|逐一|一下|一开始|一些|数一数|试一试|\bten[- ]frames?\b/gi,
      ' ',
    )
    .replace(/(?:[三四五六七]|[a-z]+)\s*(?:周?岁|[- ]year[- ]old)/gi, ' ')
  const actions = [...q.matchAll(removal)]
  const remainder = /还剩|剩下多少|还余|剩几|how many (?:are )?left/i.test(q)
  if (!actions.length && !remainder) return null
  const amounts = [...q.matchAll(new RegExp(quantity, 'gi'))]
  if (
    !actions.length &&
    (!amounts.length || /分给|平分|均分|分成|人分|位朋友分|\b(?:share|divide|split)\b/i.test(q))
  )
    return null
  if (!amounts.length && !remainder) return null
  const unsupported = { type: 'unsupported' }
  if (actions.length !== 1 || /负|[+×÷*/-]\s*\d|\d[.,]\d|加上|又来|又添/.test(q)) return unsupported
  const action = actions[0]
  const start = amounts.filter((n) => n.index < action.index)
  const after = q.slice(action.index + action[0].length).replace(/^\s*了?\s*/, '')
  const taken = after.match(new RegExp('^' + quantity, 'i'))
  if (start.length !== 1 || !taken) return unsupported
  const rest = after.slice(taken[0].length)
  if (/^\s*[+\-×÷*/]|(?:再|又|加|添|送来|回来|and then)\s*[\d零一二三四五六七八九十两]/i.test(rest))
    return unsupported
  return { type: 'subtraction', a: numeric(start[0][0]), b: numeric(taken[0]) }
}
export function arithmeticFor(topic, domestic = true) {
  if (typeof topic !== 'string') return null
  const q = topic
    .normalize('NFKC')
    .replace(domestic ? /[−﹣–—‐‑‒]/g : /[−﹣–—]/g, '-')
    .replace(/\b(\d+)\s*-\s*(\d+)\s*(岁|years? old)/gi, '$1至$2$3')
    .replace(/(\d+)\s*(?:周?岁|[- ]?years?[- ]old)/gi, '')
  const re = new RegExp(
    '(' + quantity + ')\\s*(减去|减掉|减|加上|加|[+\\-]|plus|minus)\\s*(' + quantity + ')',
    'ig',
  )
  const hits = [...q.matchAll(re)]
  if (!hits.length) return domestic ? subtractionStory(q) : null
  const [match, left, op, right] = hits[0]
  const start = hits[0].index
  if (
    hits.length > 1 ||
    (domestic && /(?:再|又|然后)\s*(?:加|减|拿走|取走)/.test(q.slice(start + match.length))) ||
    /[\d.\-+]\s*$/.test(q.slice(0, start)) ||
    /^\s*(?:[+\-×÷*/]|[.,]\d|加|减)/.test(q.slice(start + match.length))
  )
    return { type: 'unsupported' }
  const a = numeric(left),
    b = numeric(right)
  if (a < 0 || b < 0) return { type: 'unsupported' }
  const minus = /减|minus|-/i.test(op)
  if (domestic && start) {
    // A repeated equation must describe the story, not replace its operands.
    const before = q.slice(0, start)
    const story = before.match(removal) && subtractionStory(before)
    if (story && (!minus || story.a !== a || story.b !== b)) return { type: 'unsupported' }
  }
  if (minus) return { type: 'subtraction', a, b }
  return { type: 'addition', a: Math.max(a, b), b: Math.min(a, b) }
}
export function arithmeticIntent(topic = '', domestic = true) {
  return (
    !!arithmeticFor(topic, domestic) ||
    /减法|加法|减去|减掉|退位减|凑十|破十|算式|\b(?:sum of|subtract\w*|addition|minus|plus)\b|\d\s*[+−×÷*/]\s*\d/i.test(
      topic,
    )
  )
}
export function arithmeticResult(b) {
  if (!validWorkshop(b) || b.type === 'clock') throw RangeError('Invalid arithmetic')
  return b.type === 'subtraction' ? b.a - b.b : b.a + b.b
}
export function nextWorkshop(spec) {
  if (!validWorkshop(spec)) throw RangeError('Invalid board')
  if (spec.type === 'clock') return { ...spec, h: ((spec.h + 1) % 12) + 1 }
  const { a, b, type } = spec
  if (type === 'subtraction')
    return a < 20 ? { type, a: a + 1, b } : a > b ? { type, a: a - 1, b } : { type, a, b: b - 1 }
  return a + b < 20 ? { type, a: a + 1, b } : a > b ? { type, a: a - 1, b } : { type, a, b: b - 1 }
}
export function workshopTopic(spec, en) {
  if (spec.type === 'clock')
    return (en ? 'Set the clock to ' : '把钟拨到 ') + spec.h + ':' + String(spec.m).padStart(2, '0')
  const formula = spec.a + (spec.type === 'addition' ? ' + ' : ' − ') + spec.b
  return en ? 'How can we solve ' + formula + '?' : formula + ' 怎样算？'
}
export function lessonWorkshop(input, domestic = true) {
  return (
    arithmeticFor(input.topic, domestic) ||
    arithmeticFor(input.goal, domestic) ||
    workshopFor(input.topic, domestic)
  )
}
export function checkedArithmetic(input, domestic = true) {
  const spec = lessonWorkshop(input, domestic)
  if (spec && !validWorkshop(spec)) return false
  if (domestic && spec) {
    const goal = arithmeticFor(input.goal)
    if (goal && (spec.type !== goal.type || spec.a !== goal.a || spec.b !== goal.b)) return false
  }
  if (
    (arithmeticIntent(input.topic, domestic) || arithmeticIntent(input.goal, domestic)) &&
    (!spec || spec.type === 'clock')
  )
    return false
  return true
}

export function workshopFor(topic, domestic = true) {
  if (typeof topic !== 'string') return null
  const formula = arithmeticFor(topic, domestic)
  if (formula) return formula
  const q = topic.normalize('NFKC')
  const parts = q.match(/(?:^|[^\d])(1[0-2]|0?[1-9])\s*(?::|点|时)\s*(半|[0-5]\d)(?!\d)/)
  if (parts || /时针|分针|钟面|钟表|认钟|认时间|\b(?:clock|hour hands?|minute hands?)\b/i.test(q)) {
    const exact = q.match(/(?:^|[^\d])(1[0-2]|0?[1-9])\s*(?:点整|o.clock)/i)
    if (!parts && /\d\s*:\s*\d/.test(q)) return null
    const h = parts ? +parts[1] : exact ? +exact[1] : 3,
      m = parts ? (parts[2] === '半' ? 30 : +parts[2]) : exact ? 0 : 30
    return { type: 'clock', h, m }
  }
  if (/减法|退位减|破十|\bsubtraction\b/i.test(q) && !/[0-9]/.test(q.replace(/\d+岁/g, '')))
    return { type: 'subtraction', a: 13, b: 5 }
  if (/接着数|往后数|从大数|加法|\bcount(?:ing)? on\b/i.test(q)) {
    const numbers = q.match(/(\d+)\s*(?:\+|加上?|plus)\s*(\d+)/i)
    const a = numbers ? +numbers[1] : 5,
      b = numbers ? +numbers[2] : 2
    if (a < 1 || b < 1 || a + b > 20) return null
    return { type: 'addition', a: Math.max(a, b), b: Math.min(a, b) }
  }
  return null
}
export function clockAngles(h, m) {
  return { short: (h % 12) * 30 + m / 2, long: m * 6 }
}
export function validWorkshop(b) {
  if (!b) return false
  if (b.type === 'clock')
    return Number.isInteger(b.h) && b.h >= 1 && b.h <= 12 && Number.isInteger(b.m) && b.m >= 0 && b.m < 60
  if (b.type === 'subtraction')
    return Number.isInteger(b.a) && Number.isInteger(b.b) && b.a >= 1 && b.a <= 20 && b.b >= 0 && b.b <= b.a
  return (
    b.type === 'addition' &&
    Number.isInteger(b.a) &&
    Number.isInteger(b.b) &&
    b.a >= b.b &&
    b.b >= 0 &&
    b.a >= 1 &&
    b.a + b.b <= 20
  )
}
export function workshopLesson(spec, en, story) {
  if (!validWorkshop(spec)) throw RangeError('Invalid board')
  const t = (zh, eng) => (en ? eng : zh)
  const clock = spec.type === 'clock'
  const minus = spec.type === 'subtraction'
  const nextHour = (h) => (h % 12) + 1
  const activity = (workshop) => {
    const { h, m, a, b } = workshop
    const time = h + ':' + String(m).padStart(2, '0')
    const line = clock
      ? t('把钟拨到 ' + time + '。', 'Set the clock to ' + time + '.')
      : minus
        ? t(
            a + ' − ' + b + '，从 ' + a + ' 开始，向左退 ' + b + ' 步。',
            a + ' − ' + b + '. Start at ' + a + ' and move left ' + b + ' steps.',
          )
        : t(
            '从 ' + a + ' 出发，加 ' + b + '，会到哪里？',
            'Start at ' + a + ' and add ' + b + '. Where will you land?',
          )
    const answer = clock ? time : String(arithmeticResult(workshop))
    const position =
      m === 0
        ? t('正指 ' + h, 'points to ' + h)
        : t(
            '在 ' + h + ' 和 ' + nextHour(h) + ' 之间' + (m === 30 ? '的正中间' : ''),
            'is ' + (m === 30 ? 'halfway ' : '') + 'between ' + h + ' and ' + nextHour(h),
          )
    const minute =
      m % 5 === 0
        ? t('指向 ' + (m / 5 || 12), 'points to ' + (m / 5 || 12))
        : t('指在第 ' + m + ' 分钟的刻度', 'is on minute mark ' + m)
    const feedback = clock
      ? t(
          time + '，长分针' + minute + '，短时针' + position + '。',
          time + '. The long minute hand ' + minute + '. The short hour hand ' + position + '.',
        )
      : minus
        ? t(
            '从 ' +
              a +
              ' 拿走 ' +
              b +
              ' 个，还剩 ' +
              answer +
              ' 个。' +
              a +
              ' − ' +
              b +
              ' = ' +
              answer +
              '。',
            'Take ' + b + ' from ' + a + '. ' + answer + ' remain. ' + a + ' − ' + b + ' = ' + answer + '.',
          )
        : t(
            '从 ' + a + ' 往后数 ' + b + ' 步，' + a + ' + ' + b + ' = ' + (a + b) + '。',
            'Count on ' + b + ' steps from ' + a + '. ' + a + ' + ' + b + ' = ' + (a + b) + '.',
          )
    const hint = clock
      ? t(
          '先看短时针刚过哪个数，再看长分针走了几小格。',
          'Read the short hand first. Count the small marks for the long hand.',
        )
      : minus
        ? t(
            '起点不算一步。每往左一格，就拿走一个。',
            'Start without counting the first spot. Move left once for each item taken away.',
          )
        : t(
            '起点不算一步。每往右跳一格，就加一。',
            'Do not count the starting spot. Each jump right adds one.',
          )
    const alternative = clock
      ? nextHour(h) + ':' + String(m).padStart(2, '0')
      : String(+answer === 0 ? 1 : +answer - 1)
    return {
      line,
      task: { kind: 'choice', workshop, options: [answer, alternative], answer: 0, hint, feedback },
    }
  }
  const first = activity(spec)
  const independent = activity(nextWorkshop(spec))
  const support = activity(
    clock
      ? { type: 'clock', h: spec.h, m: spec.m ? 0 : 30 }
      : minus
        ? {
            type: spec.type,
            a: spec.a,
            b: spec.b === 1 ? 0 : Math.min(spec.b || 1, spec.a > 10 && spec.a < 20 ? spec.a - 10 : 1),
          }
        : { type: spec.type, a: Math.min(18, spec.a), b: spec.b === 1 ? 0 : 1 },
  )
  const next = t(
    ...(clock
      ? ['再过半小时，两根针怎么走？', 'Where will the hands be half an hour later?']
      : minus
        ? ['再拿走一个，剩下的会变多还是变少？', 'What changes when we take another away?']
        : ['再多加一个，要多跳几步？', 'How many more jumps if we add one more?']),
  )
  const goal = clock
    ? t('分清时针与分针', 'Read both clock hands')
    : minus
      ? t('从原数倒着数，跨过十', 'Count back across ten')
      : t('从较大的数接着数', 'Count on from the larger number')
  const ideas = clock
    ? [
        [
          t('先找短针', 'Short hand first'),
          t('看看它刚走过哪个数字。', 'Look at the last number it passed.'),
        ],
        [t('先找长针', 'Long hand first'), t('看看它离最上面有几小格。', 'Count the ticks from the top.')],
      ]
    : minus
      ? [
          [t('先退到十', 'Move toward ten'), t('看看哪一步会遇到十。', 'See if you pass ten.')],
          [t('逐个拿走', 'Take away items'), t('每退一步，拿走一个。', 'Take one away with each step.')],
        ]
      : [
          [
            t('从头数', 'Count from the start'),
            t('看看起点已经有多少。', 'Look at the amount already there.'),
          ],
          [t('接着数', 'Count on'), t('每跳一次，听听数变了多少。', 'Notice what changes after each jump.')],
        ]
  const practice = t(
    ...(clock
      ? ['短针怎样跟着长针移动？', 'How does the short hand move with the long hand?']
      : ['哪一格才算第一步？', 'Which spot counts as the first step?']),
  )
  return {
    origin: 'model',
    edition,
    title: story.title,
    cover: story.cover,
    illustration: story.cover.focus,
    lines: [story.opening, first.line, independent.line, story.reflection],
    tasks: [first.task, independent.task],
    coach: {
      question: clock
        ? t('你会先看哪根针？', 'Which hand would you look at first?')
        : minus
          ? t('想怎样把东西拿走？', 'How will you take them away?')
          : t('你打算怎么数？', 'How will you count?'),
      ideas: ideas.map(([label, reply], i) => ({ label, reply, revisit: i ? next : practice })),
      support,
      home: story.home,
      next,
      paths: {
        practice: {
          intro: t('慢一点，只看一步。', 'Slow down and watch one move.'),
          question: practice,
          goal,
        },
        challenge: {
          intro: t('换个例子，自己动手试。', 'Try a new example on your own.'),
          question: next,
          goal: t('换个例子说出理由', 'Explain a new example'),
        },
      },
    },
  }
}

export function compatibleAge(topic, group) {
  const age = statedAge(topic)
  return (
    age == null || (group === '7' ? age === 7 : group === '3-4' ? [3, 4].includes(age) : [5, 6].includes(age))
  )
}
export function containsCalculation(value, domestic = true) {
  if (typeof value === 'string') return !!arithmeticFor(value, domestic)
  return (
    value && typeof value === 'object' && Object.values(value).some((v) => containsCalculation(v, domestic))
  )
}
export function checkedMathLesson(b, domestic = true) {
  const spec = lessonWorkshop({ topic: b.topic, goal: b.custom }, domestic)
  if (!spec || spec.type === 'clock')
    return (
      !arithmeticIntent(b.topic, domestic) &&
      !arithmeticIntent(b.custom, domestic) &&
      !containsCalculation([b.title, b.lines, b.coach, b.tasks], domestic)
    )
  if (!validWorkshop(spec) || !b.tasks?.[0]?.workshop || !b.coach?.support) return false
  if (
    [b.title, b.lines?.[0], b.lines?.[3], b.coach.home].some(
      (s) =>
        typeof s !== 'string' ||
        /\d/.test(s) ||
        containsCalculation(s, false) ||
        (domestic &&
          /[零二两三四五六七八九十]\s*(?:个|枚|只|颗|块|根|张|件|朵|片|条)|(?:还剩|剩下|拿走|取走)了?\s*[零二两三四五六七八九十]/.test(
            s,
          )),
    )
  )
    return false
  const expected = workshopLesson(spec, b.en, {
    title: b.title,
    opening: b.lines[0],
    reflection: b.lines[3],
    home: b.coach.home,
    cover: b.cover,
  })
  return ['tasks', 'lines', 'coach'].every((key) => JSON.stringify(expected[key]) === JSON.stringify(b[key]))
}
