const targets = {
  moon: ['full', 'half', 'crescent'],
  paint: ['green', 'orange', 'purple'],
  seed: ['left', 'right'],
  shadow: ['big', 'small'],
}
export function validExperiment(task) {
  if (task.fixedBlue && (task.lab !== 'paint' || !['green', 'purple'].includes(task.target))) return false
  if (task.lab === 'share')
    return (
      ['apple', 'banana', 'orange', 'strawberry', 'leaf', 'flower'].includes(task.object) &&
      [2, 3, 4].includes(task.shares ?? 2) &&
      Number.isInteger(task.target) &&
      task.target >= (task.shares ?? 2) &&
      task.target <= 10
    )
  return (
    typeof task.lab === 'string' &&
    Object.hasOwn(targets, task.lab) &&
    targets[task.lab].includes(task.target)
  )
}
export const classifiers = { flower: '朵', leaf: '片', banana: '根', strawberry: '颗' }
export function goalName(task, t) {
  if (task.lab === 'share') {
    const unit = classifiers[task.object] || '个'
    const people = task.shares ?? 2
    const each = Math.floor(task.target / people)
    const left = task.target % people
    if (task.initialEach) {
      const gain = each - task.initialEach
      return t(`每人再得 ${gain} ${unit}，剩 ${left} ${unit}`, `${gain} more each, ${left} left`)
    }
    return t('每人 ' + each + ' ' + unit + '，剩 ' + left + ' ' + unit, each + ' each, remainder ' + left)
  }
  const label = {
    big: ['最靠近灯', 'Nearest the lamp'],
    small: ['最靠近幕布', 'Nearest the screen'],
    left: ['左湿右干', 'Left damp, right dry'],
    right: ['左干右湿', 'Right damp, left dry'],
    full: ['满月', 'Full moon'],
    half: ['半圆', 'Half-lit disk'],
    crescent: ['弯月', 'Crescent'],
    green: ['黄和蓝', 'Yellow + blue'],
    orange: ['红和黄', 'Red + yellow'],
    purple: ['红和蓝', 'Red + blue'],
  }
  return label[task.target] ? t(...label[task.target]) : ''
}
export function phaseType(i) {
  return ['new', 'crescent', 'half', 'gibbous', 'full', 'gibbous', 'half', 'crescent'][i]
}
export function blend(chosen) {
  if (chosen.length !== 2) return chosen[0]
  return { 'blue,yellow': 'green', 'red,yellow': 'orange', 'blue,red': 'purple' }[
    [...chosen].sort().join(',')
  ]
}
export function place(plates, target, index, delta, minimum = 0) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= plates.length ||
    ![-1, 1].includes(delta) ||
    plates[index] + delta < minimum ||
    plates.reduce((a, b) => a + b, 0) + delta > target
  )
    return plates
  return plates.map((p, i) => (i === index ? p + delta : p))
}
export function sharesMatch(plates, target) {
  return [2, 3, 4].includes(plates.length) && plates.every((n) => n === Math.floor(target / plates.length))
}
export function nextScene(lesson, stage, helped, skipped) {
  const support = stage === 1 && (helped || skipped)
  return {
    support,
    task: support ? lesson.coach.support.task : lesson.tasks[stage],
    line: support ? lesson.coach.support.line : lesson.lines[stage + 1],
  }
}

// After a hint, keep the useful drop even if it was selected first.
export function changePaint(value, id, task, help = false) {
  if (task.fixedBlue) return id === 'blue' ? value : value.includes(id) ? ['blue'] : ['blue', id]
  if (value.includes(id)) return value.filter((v) => v !== id)
  if (help && value.length === 2) {
    const keep = value.find((v) => blend([v, id]) === task.target)
    if (keep) return [keep, id]
  }
  return [...value.slice(-1), id]
}
