import {
  comparisonPieces,
  comparisonGoal,
  countingGoal,
  countFor,
  familyAgeGroup,
} from '../../server/countLesson.mjs'
import { pinyinFor } from '../../server/pinyinLesson.mjs'
import { cleanStats } from './answerStats.js'
import { sharesMatch, validExperiment } from './experimentRules.js'
import { shareId, matchQuestion, sampleRef, portion } from './discoveries.js'
import {
  edition,
  validWorkshop,
  workshopLesson,
  arithmeticResult,
  nextWorkshop,
  workshopTopic,
  workshopFor,
  familyBoard,
  validShare,
  shareCounts,
  motifOf,
  motifs,
  spaceTopic,
} from '../../server/taskBrief.mjs'

export const profileKey = 'kb-family-learning-v1'
export const learners = [
  ['小兔', 'Bunny'],
  ['小熊', 'Bear'],
  ['小鸭', 'Duck'],
]
export const directions = {
  retry: ['先拆成小步骤，再独立验证', 'Try smaller steps, then check independently'],
  far: ['步数过多，试试逐个核对', 'Moved too far. Check each step'],
  short: ['步数不足，试试十格框', 'Too few steps. Try a ten-frame'],
  hour: ['先找短时针', 'Check the short hour hand'],
  minute: ['跟踪长分针', 'Track the long minute hand'],
  excess: ['盘外有剩余时怎样停下来', 'When to leave extras aside'],
  compare: ['每人拿到的一样多吗', 'Comparing equal shares'],
  round: ['够不够再分一轮', 'Checking for another round'],
}
// Derive legal one-step starting boards from the actual quantities in the question.
export function demoBoards(topic, age = 5) {
  const candidate = sampleRef(matchQuestion(topic))
  const spec = familyBoard({ topic, ageGroup: age && age < 5 ? '3-4' : '5-6' })
  const ref = validShare(spec)
    ? { count: spec.target, object: spec.object, shares: spec.shares, recipient: spec.recipient }
    : candidate?.kind === 'share' && candidate.count
      ? candidate
      : sampleRef('share-8-banana-3')
  const { count: target, object, shares } = ref
  const task = {
    kind: 'experiment',
    lab: 'share',
    object,
    target,
    shares,
    ...(ref.recipient === 'bird' && { recipient: 'bird' }),
  }
  const each = Math.floor(target / shares)
  const remainder = target % shares
  const rows = []
  if (remainder) rows.push(Array.from({ length: shares }, (_, i) => each + Number(i < remainder)))
  rows.push(Array(shares).fill(each - 1))
  const uneven = Array(shares).fill(each)
  uneven[0]++
  uneven[shares - 1]--
  rows.push(uneven)
  return { task, examples: rows, id: shareId(target, object, shares, ref.recipient) }
}
export function sharingIssue(task, values) {
  if (
    !validExperiment(task) ||
    task.lab !== 'share' ||
    !Array.isArray(values) ||
    values.length !== (task.shares ?? 2) ||
    values.some((n) => !Number.isInteger(n) || n < 0) ||
    values.reduce((a, b) => a + b, 0) > task.target ||
    sharesMatch(values, task.target)
  )
    return null
  if (new Set(values).size === 1) return 'round'
  return Math.min(...values) >= Math.floor(task.target / values.length) ? 'excess' : 'compare'
}
export function reportFor(task, issue, helped, outcomes, step = 'first') {
  if (task.lab !== 'share' || !validExperiment(task) || !Object.keys(outcomes).length) return null
  const done = outcomes[step] === true
  return {
    step,
    issue: issue || null,
    done,
    helped: !!helped || !!issue,
    transfer: outcomes.test === true,
    total: task.target,
    people: task.shares ?? 2,
    ...(task.recipient === 'bird' && { recipient: 'bird' }),
  }
}
export function practiceFor(report) {
  const people = report.people
  const start = report.issue === 'round' ? people * 2 : people * 2 + 1
  const n = start === report.total ? (report.issue === 'round' ? people : people + 1) : start
  // Vary the representation as well as the inventory.
  const object = { compare: 'orange', excess: 'strawberry', round: 'apple' }[report.issue] || 'banana'
  return shareId(n, object, people, report.recipient)
}
// Only explicit wrong checks in verified number and clock activities, never slider motion.
export function comparisons(spec, wrong) {
  if (!wrong || !validWorkshop(spec)) return []
  const lesson = workshopLesson(spec, false, { cover: { focus: 'star' } })
  const stages = { first: spec, practice: lesson.coach.support.task.workshop, test: lesson.tasks[1].workshop }
  return Object.entries(stages).flatMap(([step, board]) => {
    if (!Array.isArray(wrong[step])) return []
    const clock = board.type === 'clock'
    const answer = clock ? board.h * 60 + board.m : arithmeticResult(board)
    const values = [
      ...new Set(
        wrong[step].filter(
          (n) => Number.isInteger(n) && n !== answer && (clock ? n >= 60 && n < 780 : n >= 0 && n <= 20),
        ),
      ),
    ].slice(-6)
    const label = (n) => (clock ? Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0') : String(n))
    return values.length ? [{ step, values, attempts: values.map(label), correct: label(answer), board }] : []
  })
}

// A reversed choice shows a comparison error. It cannot tell us whether a
// child missed a block while counting. Keep those two sources separate.
function blockEvidence(block, stats, steps) {
  if (![2, 3, 4, 5].includes(block?.target) || !['more', 'fewer'].includes(block.direction)) return {}
  const { target, direction } = block
  const reported = ['missedCount', 'unclearComparison'].filter(
    (tag) => Array.isArray(block.reported) && block.reported.includes(tag),
  )
  const missed = steps?.length || Object.values(stats || {}).some((row) => row.firstCorrect === false)
  return { block: { target, direction, reported, observed: missed ? ['unclearComparison'] : [] } }
}

export function blockProfile(lesson, stats) {
  const task = lesson?.tasks?.[0]
  if (
    !lesson?.familyTrial ||
    task?.kind !== 'compare' ||
    (task.object !== 'block' && !comparisonPieces(task))
  )
    return {}
  const topic = (lesson.topic || '').normalize('NFKC').toLowerCase()
  const reported = []
  const missedZh =
    /漏数|漏掉|跳着数|跳过(?:数字|\d)|少数了/.test(topic) && !/不(?:再|会)?漏|没有漏/.test(topic)
  // Treat “leave one out” and “leave out one” alike. Check the object and
  // negation of each verb so “skip one question” is not a counting concern.
  const words = topic
    .replace(/\s+/g, ' ')
    .replace(/\b(?:leav(?:es?|ing)|left) (\w+(?: \w+){0,2}) out\b(?! of\b)/g, 'leave out $1')
  const verbs =
    /\b(?:(?:leav(?:es?|ing)|left) out|skip(?:s|ped|ping)?|miss(?:es|ed|ing)?|omit(?:s|ted|ting)?|(?:forget(?:s|ting)?|forgot(?:ten)?)(?: to count)?) /g
  const missedEn = [...words.matchAll(verbs)].some((match) => {
    const before = words.slice(0, match.index)
    if (/(?:\b(?:without|never|no longer|not|avoid(?:s|ed|ing)?)|n['’]t) (?:ever )?$/.test(before))
      return false
    const object = words.slice(match.index + match[0].length)
    return (
      /^(?:(?:(?:a|an|one|some|the) )?(?:numbers?|blocks?|items?)|when counting)\b/.test(object) ||
      /^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)(?=$|[.,!?;]| (?:when|while|as|and|or|in|every|each)\b)/.test(
        object,
      )
    )
  })
  if (missedZh || missedEn) reported.push('missedCount')
  const comparison = /比较|哪.{0,8}[多少]|谁[的更最]*[多少]|多少|\b(?:which group|more|fewer|compar\w*)\b/
  const difficulty =
    /靠猜|乱猜|不清|不明白|不确定|弄反|搞混|不会比|不知道哪|\b(?:guess\w*|can(?: ?not|['’]t) (?:clearly )?(?:tell|compare|explain|say)|struggl\w*|confus\w*|unsure|not sure|trouble|mixed up)\b/
  if (topic.split(/[。.!?！？,，]/).some((part) => comparison.test(part) && difficulty.test(part)))
    reported.push('unclearComparison')
  return blockEvidence({ target: Math.max(task.a, task.b), direction: task.direction, reported }, stats)
}

export function blockGoal({ target, direction }, t) {
  const fewer = direction === 'fewer'
  return t(
    `逐一点数到 ${target}，用一一对应找出数量更${fewer ? '少' : '多'}的一组。`,
    `Count to ${target} one item at a time. Match one-to-one to find the group with ${direction} items.`,
  )
}

export function cleanReport(r) {
  const ref = typeof r?.ref === 'string' && /^[a-f0-9-]{36}$/.test(r.ref) ? { ref: r.ref } : {}
  const stats = cleanStats(r?.stats)
  if (stats) ref.stats = stats
  if (ref.ref && r.skipSavedInterest === true) ref.skipSavedInterest = true
  if (typeof r?.trial === 'boolean') ref.trial = r.trial
  if (Number.isSafeInteger(r?.hints) && r.hints >= 0) ref.hints = r.hints
  if ([-1, 0, 1].includes(r?.idea)) ref.idea = r.idea
  if (r?.activity) {
    if (
      typeof r.activity !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(r.activity) ||
      !ref.ref ||
      !Array.isArray(r.steps)
    )
      return null
    const steps = ['first', 'practice', 'test']
      .filter((step) => r.steps.some((row) => row?.step === step && row.issue === 'retry'))
      .map((step) => ({ step, issue: 'retry' }))
    return {
      ...ref,
      activity: r.activity,
      ...blockEvidence(r.block, stats, steps),
      steps,
      issue: steps.length ? 'retry' : null,
      helped: r.helped === true,
      done: r.done === true,
      transfer: r.transfer === true,
      ...(['skipped', 'supported', 'independent', 'corrected'].includes(r.challenge) && {
        challenge: r.challenge,
      }),
      ...([0, 1, 2].includes(r.style) && { style: r.style }),
      ...([0, 3, 4, 5, 6, 7].includes(r.age) && { age: r.age }),
    }
  }
  if (r?.workshop) {
    if (!validWorkshop(r.workshop) || ![r.done, r.transfer, r.helped].every((v) => typeof v === 'boolean'))
      return null
    const { type, h, m, a, b, compareMinutes } = r.workshop
    const rows = comparisons(r.workshop, r.wrong)
    if (rows.length) ref.wrong = Object.fromEntries(rows.map((row) => [row.step, row.values]))
    const issue = (v) => ((type === 'clock' ? ['hour', 'minute'] : ['short', 'far']).includes(v) ? v : null)
    return {
      ...ref,
      workshop: type === 'clock' ? { type, h, m, ...(compareMinutes && { compareMinutes }) } : { type, a, b },
      issue: issue(r.issue),
      done: r.done,
      helped: r.helped,
      transfer: r.transfer,
      steps: ['first', 'practice', 'test']
        .map((k) => ({
          step: k,
          issue: issue(Array.isArray(r.steps) ? r.steps.find((row) => row?.step === k)?.issue : null),
        }))
        .filter((r) => r.issue),
      ...(['skipped', 'supported', 'independent', 'corrected'].includes(r.challenge) && {
        challenge: r.challenge,
      }),
      ...([0, 1, 2].includes(r.style) && { style: r.style }),
      ...([0, 3, 4, 5, 6, 7].includes(r.age) && { age: r.age }),
    }
  }
  if (
    !r ||
    !(r.issue === null || ['excess', 'compare', 'round'].includes(r.issue)) ||
    ![r.done, r.helped, r.transfer].every((x) => typeof x === 'boolean') ||
    !shareCounts.includes(r.people) ||
    !Number.isInteger(r.total) ||
    r.total < r.people ||
    r.total > 20
  )
    return null
  const { issue, done, helped, transfer, total, people } = r
  return {
    ...ref,
    ...(['skipped', 'supported', 'independent', 'corrected'].includes(r.challenge) && {
      challenge: r.challenge,
    }),
    ...(r.steps?.length &&
      Array.isArray(r.steps) && {
        steps: r.steps
          .filter(
            (x) =>
              ['first', 'practice', 'test'].includes(x?.step) &&
              ['excess', 'compare', 'round'].includes(x.issue),
          )
          .slice(0, 3)
          .map(({ step, issue }) => ({ step, issue })),
      }),
    ...([0, 1, 2].includes(r.style) && { style: r.style }),
    ...([0, 3, 4, 5, 6, 7].includes(r.age) && { age: r.age }),
    step: ['first', 'practice', 'test'].includes(r.step) ? r.step : 'first',
    issue,
    done,
    helped,
    transfer,
    total,
    people,
    ...(r.recipient === 'bird' && { recipient: 'bird' }),
  }
}
export function readLearning(storage) {
  const raw = JSON.parse(storage.getItem(profileKey) ?? '[]')
  if (!Array.isArray(raw) || raw.length > learners.length) throw Error('invalid profile')
  return learners.map((_, index) => {
    const list = raw[index] ?? []
    if (!Array.isArray(list) || list.some((r) => !cleanReport(r))) throw Error('invalid history')
    return list.slice(0, 5).map(cleanReport)
  })
}
export function saveLearning(storage, index, report) {
  if (!Number.isInteger(index) || !learners[index]) throw Error('invalid learner')
  const data = readLearning(storage)
  const record = cleanReport(report)
  if (report !== null && !record) throw Error('invalid entry')
  // A linked device can resume the same attempt without the original parent
  // question. Keep the previously saved categories when updating its outcome.
  if (record?.block && !record.block.reported.length) {
    const prior = data[index].find((row) => row.ref === record.ref && row.activity === record.activity)
    if (prior?.block) record.block.reported = prior.block.reported
  }
  data[index] = record
    ? [record, ...data[index].filter((row) => !record.ref || row.ref !== record.ref)].slice(0, 5)
    : []
  storage.setItem(profileKey, JSON.stringify(data))
  return data
}
export const styles = [
  ['动手摆一摆', 'Hands-on'],
  ['放进故事里', 'Story'],
  ['先猜再验证', 'Predict first'],
]
export function namesInterest(text = '') {
  return /喜欢|最爱|爱玩|热爱|感兴趣|爱好|迷上|着迷|痴迷|小猫|猫咪|小鸟|\b(?:loves?|likes?|adores?|favorite|favourite|obsessed with|interested in|is into|fond of|kittens?|cats?|birds?)\b/i.test(
    text,
  )
}
export function personalGoal(topic, en, style, report) {
  const t = (a, b) => (en ? b : a)
  const method = t(
    ...[
      ['让孩子先动手试一试，再说说自己的方法。', 'Ask your child to show each step.'],
      ['用一个短故事带入，换情境验证。', 'Tell a story, then change it.'],
      ['先猜结果，操作后再比较。', 'Predict, test, then compare.'],
    ][style],
  )
  const tool = workshopFor(topic)
  if (tool && report?.workshop?.type === tool.type && report.issue) {
    const help = {
      hour: t('先找到蓝色短针，再观察它怎样随分针移动。', 'Watch how the short hand moves as minutes pass.'),
      minute: t('拨动长分针，对照分钟刻度。', 'Count the marks as the minute hand moves.'),
      far: t('用十格框找出多走的步数，逐步撤回。', 'Use a ten-frame to undo extra steps.'),
      short: t(
        '提醒孩子起点不算一步，再用十格框找出漏掉的步数。',
        'Use a ten-frame to check for missed steps.',
      ),
    }
    return method + (en ? ' ' : '') + help[report.issue]
  }
  if (tool?.type === 'subtraction' && spaceTopic(topic))
    return (
      method +
      t(
        '用星星练习倒数，对照数轴和十格框验算。',
        ' Count back with stars. Check on a number line and a ten-frame.',
      )
    )
  if (tool?.type === 'subtraction')
    return (
      method +
      t('用数轴和十格框练习倒数，再换新题独立验证。', ' Count back with a ten-frame and a number line.')
    )
  if (tool?.type === 'clock' && spaceTopic(topic))
    return (
      method +
      (tool.m === 30
        ? t(
            '用太空站的钟对照时间，观察分针在半点的位置。',
            ' Read the space station clock. Where is the minute hand at half past?',
          )
        : t('拨动太空站的钟，观察时针和分针的变化。', ' Move both hands on the space station clock.'))
    )
  if (tool)
    return (
      method +
      (en ? ' ' : '') +
      (tool.type === 'clock'
        ? t('拨动分针，观察短时针在两个数字间怎样移动。', 'Move the minute hand and track the hour hand.')
        : t('把大数当起点，每次跳一步，数清跳了几次。', 'Start at the larger number and count jumps.'))
    )
  const blocks = countFor({ topic })
  if (blocks?.kind === 'count' && blocks.limit)
    return method + (en ? ' ' : '') + countingGoal(blocks.limit, en)
  if (blocks)
    return (
      method +
      (blocks.kind === 'compare'
        ? (en ? ' ' : '') + comparisonGoal(blocks.limit, en, blocks.scene)
        : t('每块积木只点一次，数清两种颜色的总数。', ' Count every block once across both colors.'))
    )
  if (pinyinFor({ topic })) {
    const cat = /小猫|猫咪|\b(?:cats?|kittens?)\b/i.test(topic)
    return (
      method +
      (cat
        ? t(
            '和小猫一起感受送气的区别，辨认声母 b 和 p。',
            ' Help a kitten tell b and p apart by the puff of air.',
          )
        : t('感受送气的区别，辨认声母 b 和 p。', ' Feel the puff of air to tell b and p apart.'))
    )
  }
  const kind =
    sampleRef(matchQuestion(topic))?.kind ||
    (/蓝.*黄|黄.*蓝|blue.*yellow|yellow.*blue/i.test(topic) ? 'paint' : null)
  const share =
    kind === 'share' ||
    /平均分|分给|分剩|余数|均分|\b(?:share|sharing|split|divide|equally|leftovers|remainder)\b/i.test(topic)
  const focus =
    share && !report?.workshop && report?.issue
      ? {
          excess: t('练习留下不够一轮的余数，用一排一份对照。', 'Set aside extras. Align rows to check.'),
          compare: t('一一对齐各份，先发现数量差异再调整。', 'Align groups in rows before moving items.'),
          round: t('检查余下的物品能否给每人再分一个。', 'Check if everyone can get one more.'),
        }[report.issue]
      : share
        ? t('比较每一份，练习判断剩余够不够再分一轮。', 'Compare groups. Can everyone get one more?')
        : ({
            seed: t(
              '用两组对照观察种子发芽，让孩子说出有什么不同。',
              'Compare two seeds and explain what changed.',
            ),
            moon: t(
              '区分月球的形状和看到的亮面，再用一个新例子验证。',
              'Compare the Moon to its lit area. Test again.',
            ),
            paint: t(
              '先猜两种颜料混合后的颜色，再换一种颜料验证。',
              'Predict a color mixture. Change a paint and retest.',
            ),
            shadow: t(
              '移动物体观察影子大小，再让孩子预测下一次变化。',
              'Move an object. Predict how its shadow changes next.',
            ),
          }[kind] ??
          t(
            '保留问题中的情境，先拆解难点，再换一个例子独立验证。',
            'Keep the setting. Simplify, then try a new case.',
          ))
  const birds = share && /小鸟|只鸟|\bbirds?\b/i.test(topic)
  return method + (birds ? t('帮小鸟分一分。', ' Share with the birds. ') : en ? ' ' : '') + focus
}
export function personalRequest(topic, en, age, goal) {
  const value = topic.trim()
  if (
    ![3, 4, 5, 6, 7].includes(age) ||
    !value ||
    !goal?.trim() ||
    [value, goal].some((s) => [...s.normalize('NFKC')].length > 110)
  )
    throw Error('invalid brief')
  return {
    topic: value,
    ageGroup: familyAgeGroup(age),
    en,
    goal,
    edition,
    adaptive: true,
    guided: true,
  }
}

// Preferences are separate from the five optional observations. They survive
// replacing a summary, and can be removed without deleting lessons.
export const settingKey = 'kb-family-preferences-v1'
export const interestGoalLimit = 40
export function validInterestGoal(value) {
  if (typeof value !== 'string') return false
  const text = value.normalize('NFKC')
  return [...text].length <= interestGoalLimit && !/https?:|www\.|[@<>\r\n]|(?:\d[\s.-]*){7}/i.test(text)
}
export function readSettings(storage) {
  const raw = JSON.parse(storage.getItem(settingKey) ?? '[]')
  if (!Array.isArray(raw) || raw.length > learners.length) throw Error('invalid settings')
  return learners.map((_, i) => {
    const row = raw[i] ?? { age: 0, interest: '' }
    if (
      ![0, 3, 4, 5, 6, 7].includes(row.age) ||
      !(row.interest === '' || Object.hasOwn(motifs, row.interest))
    )
      throw Error('invalid settings')
    const interestGoal = validInterestGoal(row.interestGoal) ? row.interestGoal : ''
    return { age: row.age, interest: row.interest, ...(interestGoal && { interestGoal }) }
  })
}
export function saveSettings(storage, index, changes) {
  const all = readSettings(storage)
  const previous = all[index]
  const { age, interest } = { ...previous, ...changes }
  const interestGoal = changes.interestGoal ?? (previous?.interest === interest ? previous?.interestGoal : '')
  if (
    !Number.isInteger(index) ||
    !learners[index] ||
    ![0, 3, 4, 5, 6, 7].includes(age) ||
    !(interest === '' || Object.hasOwn(motifs, interest)) ||
    (interestGoal !== undefined && !validInterestGoal(interestGoal))
  )
    throw Error('invalid learner')
  const goal = interestGoal?.trim()
  all[index] = { age, interest, ...(goal && { interestGoal: goal }) }
  storage.setItem(settingKey, JSON.stringify(all))
  return all
}

// The current question wins over profile defaults. A blank edit is deliberate,
// while null means the parent has not touched the field in this form.
export function lessonInterests(profile, topic, enabled, editedGoal = null) {
  const theme = (text) => motifOf(text) || (spaceTopic(text) ? 'space' : '')
  const subject = theme(topic)
  const saved = profile?.interest || ''
  const savedGoal = profile?.interestGoal || ''
  const compatible = subject ? subject === (theme(savedGoal) || saved) : !namesInterest(topic)
  const available = !!(savedGoal || (!subject && saved)) && compatible
  const effectiveInterestGoal = editedGoal ?? (enabled && available ? savedGoal : '')
  const custom = theme(effectiveInterestGoal)
  const scene =
    enabled &&
    compatible &&
    !subject &&
    (!custom || custom === saved) &&
    !namesInterest(effectiveInterestGoal)
      ? saved
      : ''
  const motif = subject || custom || scene || undefined
  return { available, scene, effectiveInterestGoal, motif }
}
export function sharingProgress(records) {
  const known = records.filter((r) => r.challenge && !r.trial)
  const completed = known.filter((r) => r.challenge !== 'skipped')
  return {
    attempted: completed.length,
    independent: completed.filter((r) => r.challenge === 'independent').length,
    latest: known[0]?.challenge,
  }
}
export function nextBrief(report, en) {
  if (report.workshop) {
    const topic = workshopTopic(practiceWorkshop(report), en)
    return {
      topic,
      en,
      issue: report.issue,
      goal: personalGoal(topic, en, report.style ?? 0, report),
      style: report.style ?? 0,
      workshop: report.workshop,
    }
  }
  const { count, object, shares } = sampleRef(practiceFor(report))
  const topic = en
    ? 'How can ' +
      shares +
      (report.recipient === 'bird' ? ' birds' : ' friends') +
      ' share ' +
      portion(count, object, true) +
      ' equally?'
    : portion(count, object, false) +
      '平均分给 ' +
      shares +
      (report.recipient === 'bird' ? ' 只小鸟' : ' 位朋友') +
      '，怎么分？'
  return {
    topic,
    issue: report.issue,
    goal: personalGoal(topic, en, report.style ?? 0, report),
    en,
    style: report.style ?? 0,
  }
}
export function profileGoal(goal, interest, en, topic) {
  if (!Object.hasOwn(motifs, interest) || motifOf(topic) || spaceTopic(topic) || namesInterest(topic))
    return goal
  const scene = {
    train: ['在火车站，', 'At the train station, '],
    dinosaur: ['在恐龙谷里，', 'In Dinosaur Valley, '],
    rocket: ['在火箭发射场，', 'At the rocket base, '],
    forest: ['在森林营地，', 'In the forest, '],
    ocean: ['在海洋馆里，', 'At the ocean exhibit, '],
  }[interest]
  return scene[+en] + (en ? goal.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()) : goal)
}

// The request and lesson checks use the complete brief. Keep its parts
// separate for display, even when a long brief needs a shorter teaching cue.
export function lessonGoalParts({ topic, en, style, focus, selectedGoal, scene, interestGoal }) {
  const interest = interestGoal?.trim() || ''
  function compose(cue, separator = en ? ' ' : '') {
    const teachingGoal = profileGoal(cue, scene, en, topic)
    return { teachingGoal, interest, goal: interest ? teachingGoal + separator + interest : teachingGoal }
  }
  const full = compose(selectedGoal)
  if (!interest || [...full.goal.normalize('NFKC')].length <= 110) return full
  const blocks = countFor({ topic, goal: selectedGoal })
  if (blocks?.limit) {
    const hint =
      blocks.kind === 'count'
        ? countingGoal(blocks.limit, en)
        : en
          ? 'Count to ' + blocks.limit + ' by ones. Pair one-to-one.'
          : comparisonGoal(blocks.limit, en, blocks.scene)
    return compose(hint)
  }
  const cue = {
    hour: 'Track the hour hand.',
    minute: 'Track the minute hand.',
    short: 'Check jumps on a ten-frame.',
    far: 'Undo extra jumps.',
    round: 'Check if everyone gets more.',
    excess: 'Set aside extras.',
    compare: 'Align groups.',
    clock: 'Compare both hands.',
    subtraction: 'Count back in steps.',
    addition: 'Count forward in steps.',
  }[focus || workshopFor(topic)?.type]
  const method = styles[style][+en]
  const hint = en ? cue : directions[focus]?.[0]
  return compose([method, hint].filter(Boolean).join(' · '), ' · ')
}
export function lessonGoal(options) {
  return lessonGoalParts(options).goal
}

export function practiceWorkshop(report) {
  const spec = report.workshop
  const transfer = nextWorkshop(spec)
  if (spec.type === 'clock') return { type: 'clock', m: spec.m, h: (spec.h % 12) + 1 }
  if (spec.type === 'subtraction' && spec.a > 10 && spec.a - spec.b < 10) {
    const a = spec.a - 1
    if (a >= spec.b && a !== transfer.a) return { ...spec, a }
  }
  if (spec.b >= 2) return { ...spec, b: spec.b - 1 }
  if (spec.type === 'addition' && spec.a === 20) return { type: 'addition', a: 18, b: 1 }
  if (spec.a > spec.b + 1 && transfer.a !== spec.a - 1) return { ...spec, a: spec.a - 1 }
  return { ...spec, b: spec.b === 1 ? 0 : 1 }
}
export function workshopReport(workshop, events, outcomes, challenge) {
  const steps = ['first', 'practice', 'test']
    .map((step) => ({ step, issue: events[step] }))
    .filter((row) => row.issue)
  return cleanReport({
    workshop,
    steps,
    issue: steps[0]?.issue || null,
    done: outcomes.first === true,
    transfer: outcomes.test === true,
    helped: !!steps.length || !!events.help,
    challenge,
  })
}
