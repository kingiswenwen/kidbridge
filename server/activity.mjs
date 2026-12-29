import { clean, chinese, ServiceError } from './provider.mjs'
import { unsupportedPinyin } from './pinyinLesson.mjs'
import { pictures, division } from './taskBrief.mjs'
function phrase(value, n) {
  return typeof value === 'string' && /\p{Script=Han}/u.test(value) ? chinese(value, n) : clean(value, n)
}
function invalid() {
  throw new ServiceError(400, '请换个主题重新生成')
}
function labels(values, n, max = 50) {
  if (!Array.isArray(values) || !n.includes(values.length)) invalid()
  const out = values.map((v) => phrase(v, max))
  if (new Set(out.map((v) => v.toLowerCase().replace(/[\s\p{P}]/gu, ''))).size !== out.length) invalid()
  return out
}
export function validateTask(item, ageGroup = '3-4', adaptive = false, guided = false) {
  const kind = item?.kind ?? 'choice'
  const base = { kind, hint: phrase(item?.hint, 130), feedback: phrase(item?.feedback, 130) }
  const max = ageGroup === '5-6' ? 10 : 5
  if (adaptive && kind === 'experiment') return experiment(item, base, max, guided)
  if (kind === 'compare') {
    const { object, a, b, direction } = item
    if (
      !pictures.includes(object) ||
      ![a, b].every((n) => Number.isInteger(n) && n >= 1 && n <= max) ||
      a === b ||
      !['more', 'fewer'].includes(direction)
    )
      invalid()
    return { ...base, object, a, b, direction }
  }
  if (kind === 'count' || kind === 'build') {
    if (
      !pictures.includes(item.object) ||
      !Number.isInteger(item.amount) ||
      item.amount < 2 ||
      item.amount > (kind === 'build' && max === 10 ? 9 : 5)
    )
      invalid()
    return { ...base, amount: item.amount, object: item.object }
  }
  const options = labels(item.options, kind === 'choice' ? [2, 3] : [3])
  if (kind === 'order') return { ...base, options }
  if (kind === 'pair') return { ...base, options, matches: labels(item.matches, [3]) }
  if (kind !== 'choice' || !Number.isInteger(item.answer) || item.answer < 0 || item.answer >= options.length)
    invalid()
  if (guided) {
    if (!Array.isArray(item.clues) || item.clues.length !== options.length || item.clues[item.answer] !== '')
      invalid()
    const clues = labels(
      item.clues.filter((_, i) => i !== item.answer),
      [1, 2],
      115,
    )
    clues.splice(item.answer, 0, '')
    return { ...base, options, answer: item.answer, clues }
  }
  return { ...base, options, answer: item.answer }
}
export function lessonMeta(data) {
  return {
    title: data.title ? phrase(data.title, 64) : undefined,
    illustration: pictures.includes(data.illustration) ? data.illustration : 'star',
  }
}

function experiment(item, base, max, guided) {
  const { lab, target, object } = item
  if (lab === 'share') {
    const shares = item.shares ?? 2
    if (
      !['apple', 'banana', 'orange', 'strawberry', 'leaf', 'flower'].includes(object) ||
      ![2, 3, 4].includes(shares) ||
      !Number.isInteger(target) ||
      target < shares ||
      target > max
    )
      invalid()
    return { ...base, lab, target, object, shares }
  }
  const allowed = {
    moon: ['full', 'half', 'crescent'],
    paint: ['green', 'orange', 'purple'],
    seed: ['left', 'right'],
    ...(guided && { shadow: ['big', 'small'] }),
  }
  if (typeof lab !== 'string' || !Object.hasOwn(allowed, lab) || !allowed[lab].includes(target)) invalid()
  if (guided && lab === 'shadow' && item.oneAway === true) return { ...base, lab, target, oneAway: true }
  if (guided && item.fixedBlue === true) {
    if (lab !== 'paint' || !['green', 'purple'].includes(target)) invalid()
    return { ...base, lab, target, fixedBlue: true }
  }
  return { ...base, lab, target }
}

export function validateCoach(coach, tasks, ageGroup, en, guided = false) {
  const line = (v, n = 135) => {
    const s = phrase(v, n)
    if (en ? !/[a-z]/i.test(s) : !/\p{Script=Han}/u.test(s)) invalid()
    return s
  }
  if (!Array.isArray(coach?.ideas) || coach.ideas.length !== 2 || !coach.support?.task) invalid()
  const ideas = coach.ideas.map((i) => ({
    label: line(i?.label, 40),
    reply: line(i?.reply),
    ...(guided && { revisit: line(i?.revisit, 120) }),
  }))
  if (guided)
    labels(
      ideas.map((i) => i.revisit),
      [2],
      120,
    )
  for (const key of ['label', 'reply'])
    labels(
      ideas.map((i) => i[key]),
      [2],
      key === 'reply' ? 135 : 40,
    )
  const task = validateTask(coach.support.task, ageGroup, true, guided)
  const content = (t) => {
    const { hint, feedback, clues, ...rest } = t
    return JSON.stringify(rest)
  }
  if (tasks.some((t) => content(t) === content(task))) invalid()
  const question = line(coach.question)
  const next = line(coach.next, 110)
  let paths
  if (guided) {
    const { practice, challenge } = coach.paths || {}
    const guidedPath = (p, q) => ({ intro: line(p?.intro, 95), question: q, goal: line(p?.goal, 110) })
    paths = {
      practice: guidedPath(practice, line(practice?.question, 110)),
      challenge: guidedPath(challenge, next),
    }
    for (const key of ['intro', 'question', 'goal'])
      labels([paths.practice[key], paths.challenge[key]], [2], 110)
  }
  return {
    question,
    ...(paths && { paths }),
    ideas,
    support: { line: line(coach.support.line), task },
    home: line(coach.home, 180),
    next,
  }
}

// Reject explicit contradictions before a parent is asked to review a new
// lesson. These checks cover the machine-readable mechanics, not factual review.
const numberWords =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
    ' ',
  )
const numberWord = new RegExp('\\b(' + numberWords.join('|') + ')\\b', 'g')
const units = '颗根片个只朵位枚张人本块辆条棵件把份杯盒盘篮支头'
const classifier = new RegExp('^[' + units + ']')
const zhNumber = new RegExp('[零一二三四五六七八九十两]+(?=\\s*(?:[' + units + ']|$))', 'gu')
const askCount = new RegExp('多少|几[' + units + ']|\\bhow many\\b', 'i')
function quantities(text) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(numberWord, (word) => String(numberWords.indexOf(word)))
    .replace(zhNumber, (word) => {
      const zh = '零一二三四五六七八九十'
      const value = word.replace('两', '二')
      if (value.length < 2) return String(zh.indexOf(value))
      if (/^十[一二三四五六七八九]$/.test(value)) return String(10 + zh.indexOf(value[1]))
      return value === '二十' ? '20' : word
    })
}
function spokenNumbers(line) {
  return (quantities(line).match(/\d+/g) || []).map(Number)
}

// A choice does not display a comparison board. Only the question itself is
// evidence: an earlier scene, answer options, clues and feedback are not.
function checkQuantityQuestion(line, options, answer) {
  if (/after (?:the )?first share\b|第一份分完后/i.test(line)) invalid()
  if (askCount.test(line)) {
    const total = /一共|总共|合起来|总数|加起来|\b(?:altogether|in all|total)\b/i.test(line)
    const given = spokenNumbers(line)
    if (
      answer !== undefined &&
      !given.length &&
      /这里|图中|图里|还剩|有多少[颗块枚只个]|有几[颗块枚只个]|\b(?:are there|do you see|are left|in the picture)\b/i.test(
        line,
      )
    )
      invalid()
    const guesses = options.map((label) => {
      const values = spokenNumbers(label.trim())
      if (
        values.length !== 1 ||
        (total &&
          /[红黄蓝绿紫橙](?:色|积木)|\b(?:red|yellow|blue|green|purple|orange) blocks?\b/i.test(label))
      )
        invalid()
      return values[0]
    })
    if (new Set(guesses).size !== guesses.length) invalid()
    if (total) {
      if (given.length === 2) {
        // Only combine two simple groups. A per-person amount or a change in
        // inventory requires an explicit sharing or arithmetic board.
        if (/每|拿走|用掉|还剩|\b(?:per|each|left|remove|take away)\b/i.test(line)) invalid()
        const sum = given[0] + given[1]
        if (answer === undefined ? !guesses.includes(sum) : guesses[answer] !== sum) invalid()
      } else if (answer !== undefined) invalid()
    }
    return
  }
  if (answer === undefined) return
  const more =
    /更多|多一?些|最多|多[，,]?还是|数量更?大|(?:哪|谁|比)[^。？！?]{0,12}(?<!样)多(?:[呀呢啊些吗?？]|$)|\b(?:more|most|greater number)\b/i.test(
      line,
    )
  const fewer =
    /更少|少一?些|最少|少[，,]?还是|数量更?小|(?:哪|谁|比)[^。？！?]{0,12}少(?:[呀呢啊些吗?？]|$)|\b(?:less|fewer|fewest|smaller number)\b/i.test(
      line,
    )
  if (!more && !fewer) return
  // A change in light or water is an observation, not an inventory.
  if (
    /(?:亮面|光线|阳光|水分)(?:更|比较)?[多少]|更[多少]的?(?:亮面|光线|阳光|水分)|\b(?:more|less) (?:of (?:the )?(?:lit|moon|light)|water|light|sunlight|visible|lit)\b/i.test(
      line,
    )
  )
    return
  if (more === fewer || options.length !== 2) invalid()
  const stem = quantities(line.replace(/\bwhich one\b/gi, 'which'))
  const counts = [...stem.matchAll(/\d+/g)]
  if (
    counts.length !== 2 ||
    Number(counts[0][0]) === Number(counts[1][0]) ||
    counts.some(([n]) => Number(n) > 20) ||
    /[.\-]\d|没有|比(?!较)|至少|至多|\b(?:not|than)\b/.test(stem)
  )
    invalid()
  const labels = options.map((s) => s.normalize('NFKC').toLowerCase().trim().replace(/^the /, ''))
  const items = counts.map((count) => {
    const rest = stem
      .slice(count.index + count[0].length)
      .trimStart()
      .replace(classifier, '')
      .trimStart()
    return labels.findIndex(
      (label) =>
        rest.startsWith(label) &&
        /^(?:$|\s*(?:[,.?、]|和|与|还有|以及|或|and\b|or\b))/.test(rest.slice(label.length)),
    )
  })
  if (items.includes(-1) || items[0] === items[1]) invalid()
  const [first, second] = counts.map(([n]) => Number(n))
  const firstWins = more ? first > second : first < second
  if (items[firstWins ? 0 : 1] !== answer) invalid()
}
function checkInstruction(line, task) {
  if (task.kind === 'build' && !spokenNumbers(line).includes(task.amount)) invalid()
  if (task.lab === 'share') {
    const { each, remainder } = division(task.target, task.shares)
    // A claim about the split is different from stating the total and the group size.
    for (const claim of [line, task.feedback, task.hint]) {
      const text = claim
        .normalize('NFKC')
        .toLowerCase()
        .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (w) =>
          String(spokenNumbers(w)[0]),
        )
        .replace(/[零一二三四五六七八九十两]/g, (w) => String(spokenNumbers(w + '个')[0]))
      for (const m of text.matchAll(
        /(?:每人|每位朋友|每盘|each (?:gets?|has))\s*(?:分到|拿到|有)?\s*(\d+)|(\d+)\s*(?:each|per (?:plate|person|friend))/g,
      ))
        if (Number(m[1] ?? m[2]) !== each) invalid()
      for (const m of text.matchAll(/(?:剩下?|余|remainder)\s*(\d+)|(\d+)\s*(?:left(?: over)?|remaining)/g))
        if (Number(m[1] ?? m[2]) !== remainder) invalid()
      for (const [list] of text.matchAll(/\d+(?:\s*[,、·-]\s*\d+)+/g)) {
        const values = list.match(/\d+/g).map(Number)
        if (values.length === task.shares && values.some((n) => n !== each)) invalid()
      }
    }
    const values = spokenNumbers(line)
    const total = values.indexOf(task.target)
    if (total < 0) invalid()
    values.splice(total, 1)
    if (!values.includes(task.shares)) invalid()
    const recipient = line.match(
      /(\d+|[一二三四五六七八九十两]+)\s*(?:个|位|只)?\s*(?:人|小朋友|同学|朋友|伙伴|盘子|小兔)|\b(\d+|two|three|four|five|six|seven|eight|nine|ten)\s+(?:friends|children|people|plates|rabbits)\b/i,
    )
    if (recipient && spokenNumbers((recipient[1] || recipient[2]) + '个')[0] !== task.shares) invalid()
  }
  if (task.kind === 'compare') {
    const fewer = /更少|少一些|比较少|哪(?:个|一|边|组|堆|篮|盘|里){1,4}少|\b(?:fewer|less|fewest)\b/i.test(
      line,
    )
    const more = /更多|多一些|比较多|哪(?:个|一|边|组|堆|篮|盘|里){1,4}多|\b(?:more|most)\b/i.test(line)
    if (fewer !== more && fewer !== (task.direction === 'fewer')) invalid()
  }
  if (task.lab === 'shadow') {
    const big = /最大|变大|更大|\b(biggest|larger|largest|bigger)\b/i.test(line)
    const small = /最小|变小|更小|\b(smaller|smallest|tiniest)\b/i.test(line)
    if (big !== small && big !== (task.target === 'big')) invalid()
  }
  if (task.lab === 'paint' || task.lab === 'moon') {
    const names =
      task.lab === 'paint'
        ? { green: /绿|\bgreen\b/i, orange: /橙|\borange\b/i, purple: /紫|\bpurple\b/i }
        : {
            full: /满月|圆月|\bfull(?: moon)?\b/i,
            half: /半月|一半亮|\bhalf[- ](?:lit|moon)/i,
            crescent: /弯月|月牙|\bcrescent\b/i,
          }
    const mentioned = Object.keys(names).filter((target) => names[target].test(line))
    if (mentioned.length === 1 && mentioned[0] !== task.target) invalid()
  }
}
export function validateTeaching(lines, tasks, coach, en) {
  if (unsupportedPinyin(lines, tasks, coach)) invalid()
  const all = [...tasks, coach.support.task]
  const speech = [
    ...lines,
    coach.question,
    coach.home,
    coach.next,
    coach.support.line,
    ...coach.ideas.flatMap((i) => [i.label, i.reply, ...(i.revisit ? [i.revisit] : [])]),
    ...all.flatMap((t) => [t.hint, t.feedback, ...(t.clues || []).filter(Boolean)]),
    ...Object.values(coach.paths || {}).flatMap((p) => [p.intro, p.question, p.goal]),
  ]
  for (const line of speech) {
    if (en ? !/[a-z]/i.test(line) : !/\p{Script=Han}/u.test(line)) invalid()
    if (
      /(?:我|团团)(?:已经|刚刚?|能|可以)?(?:听到|听见|看到|看见)(?:了)?你(?:说|读|唱|的声音|的脸)|\bi\s+(?:(?:can|just)\s+)?(?:hear|heard|saw|see) (?:your (?:voice|face)|you (?:say|speak|sing|read))\b/i.test(
        line,
      )
    )
      invalid()
  }
  checkQuantityQuestion(
    coach.question,
    coach.ideas.map(({ label }) => label),
  )
  for (const [line, task] of [
    [lines[1], tasks[0]],
    [lines[2], tasks[1]],
    [coach.support.line, coach.support.task],
  ]) {
    if (task.kind === 'choice' && !task.workshop) checkQuantityQuestion(line, task.options, task.answer)
    checkInstruction(line, task)
  }
}
