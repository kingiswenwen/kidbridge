import { sharesMatch, validExperiment } from './experimentRules.js'
import { shareId, matchQuestion, sampleRef } from './discoveries.js'
import { edition, workshopFor } from '../../server/taskBrief.mjs'

export const profileKey = 'kb-family-learning-v1'
export const learners = [
  ['小兔', 'Bunny'],
  ['小熊', 'Bear'],
  ['小鸭', 'Duck'],
]
export const directions = {
  excess: ['盘外有剩余时怎样停下来', 'When to leave extras aside'],
  compare: ['每人拿到的一样多吗', 'Comparing equal shares'],
  round: ['够不够再分一轮', 'Checking for another round'],
}
// Derive legal one-step starting boards from the actual quantities in the question.
export function demoBoards(topic) {
  const candidate = sampleRef(matchQuestion(topic))
  const ref = candidate?.kind === 'share' && candidate.count ? candidate : sampleRef('share-8-banana-3')
  const { count: target, object, shares } = ref
  const task = { kind: 'experiment', lab: 'share', object, target, shares }
  const each = Math.floor(target / shares)
  const remainder = target % shares
  const rows = []
  if (remainder) rows.push(Array.from({ length: shares }, (_, i) => each + Number(i < remainder)))
  rows.push(Array(shares).fill(each - 1))
  const uneven = Array(shares).fill(each)
  uneven[0]++
  uneven[shares - 1]--
  rows.push(uneven)
  return { task, examples: rows, id: shareId(target, object, shares) }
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
  }
}
export function practiceFor(report) {
  const people = report.people
  const start = report.issue === 'round' ? people * 2 : people * 2 + 1
  const n = start === report.total ? (report.issue === 'round' ? people : people + 1) : start
  // Vary the representation as well as the inventory.
  const object = { compare: 'orange', excess: 'strawberry', round: 'apple' }[report.issue] || 'banana'
  return shareId(n, object, people)
}
export function cleanReport(r) {
  if (
    !r ||
    !(r.issue === null || Object.hasOwn(directions, r.issue)) ||
    ![r.done, r.helped, r.transfer].every((x) => typeof x === 'boolean') ||
    ![2, 3, 4].includes(r.people) ||
    !Number.isInteger(r.total) ||
    r.total < r.people ||
    r.total > 10
  )
    return null
  const { issue, done, helped, transfer, total, people } = r
  return {
    ...(['skipped', 'supported', 'independent', 'corrected'].includes(r.challenge) && {
      challenge: r.challenge,
    }),
    ...([0, 1, 2].includes(r.style) && { style: r.style }),
    ...([0, 3, 4, 5, 6].includes(r.age) && { age: r.age }),
    step: ['first', 'practice', 'test'].includes(r.step) ? r.step : 'first',
    issue,
    done,
    helped,
    transfer,
    total,
    people,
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
  data[index] = record ? [record, ...data[index]].slice(0, 5) : []
  storage.setItem(profileKey, JSON.stringify(data))
  return data
}
export const styles = [
  ['动手摆一摆', 'Hands-on'],
  ['放进故事里', 'Story'],
  ['先猜再验证', 'Predict first'],
]
export function personalGoal(topic, en, style, report) {
  const t = (a, b) => (en ? b : a)
  const method = t(
    ...[
      ['先动手操作，再让孩子讲出理由。', 'Start hands-on, then ask why.'],
      ['用一个短故事带入，换情境验证。', 'Use a story, then vary the scene.'],
      ['先猜结果，操作后再比较。', 'Predict, test, then compare.'],
    ][style],
  )
  const tool = workshopFor(topic)
  if (tool)
    return (
      method +
      (en ? ' ' : '') +
      (tool.type === 'clock'
        ? t(
            '拨动分针，观察短时针在两个数字间怎样移动。',
            'Move the minute hand and watch the hour hand move between numbers.',
          )
        : t(
            '把大数当起点，每次跳一步，数清跳了几次。',
            'Start at the larger number and count each jump forward.',
          ))
    )
  const kind =
    sampleRef(matchQuestion(topic))?.kind ||
    (/蓝.*黄|黄.*蓝|blue.*yellow|yellow.*blue/i.test(topic) ? 'paint' : null)
  const share =
    kind === 'share' || /平均分|分给|分剩|余数|均分|share equally|leftovers|remainder/i.test(topic)
  const focus =
    share && report?.issue
      ? {
          excess: t(
            '练习留下不够一轮的余数，用一排一份对照。',
            'Set aside extras that cannot fill a round. Align rows.',
          ),
          compare: t(
            '一一对齐各份，先发现数量差异再调整。',
            'Align groups in rows to compare before moving items.',
          ),
          round: t(
            '检查余下的物品能否给每人再分一个。',
            'Check if everyone can get one more from the leftovers.',
          ),
        }[report.issue]
      : share
        ? t(
            '比较每一份，练习判断剩余够不够再分一轮。',
            'Compare groups. Decide if there is enough for another round.',
          )
        : ({
            seed: t(
              '用两组对照观察种子发芽，让孩子说出有什么不同。',
              'Compare two seeds and explain what changed.',
            ),
            moon: t(
              '区分月球的形状和看到的亮面，再用一个新例子验证。',
              'Compare the Moon’s shape to its lit area. Test another case.',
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
            'Keep the setting. Break down the difficulty, then test a new case.',
          ))
  return method + (en ? ' ' : '') + focus
}
export function personalRequest(topic, en, age, goal) {
  const value = topic.trim()
  if (
    ![3, 4, 5, 6].includes(age) ||
    !value ||
    !goal?.trim() ||
    [value, goal].some((s) => [...s.normalize('NFKC')].length > 110)
  )
    throw Error('invalid brief')
  return { topic: value, ageGroup: age >= 5 ? '5-6' : '3-4', en, goal, edition, adaptive: true, guided: true }
}
