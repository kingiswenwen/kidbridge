import { sharingCopy } from '../../server/taskBrief.mjs'

// A recall question or a scaffold is a bridge, not the end of the third scene.
// Derive the extra activity from validated quantities, without rewriting saved lessons.
export function consolidation(b, support) {
  const [first, independent] = b.tasks
  const previous = support ? b.coach.support.task : independent
  const t = (zh, en) => (b.en ? en : zh)
  if (first.lab === 'share') {
    const shares = first.shares ?? 2
    const total = first.target
    if (
      support &&
      previous.lab === 'share' &&
      (previous.target !== total || (previous.shares ?? 2) !== shares)
    ) {
      return {
        intro: t('回到原来的题目，试着分完每一整轮。', 'Go back to the first problem and make full rounds.'),
        line: b.lines[1],
        task: first,
      }
    }
    if (previous.lab === 'share' && previous.target > total) return null
    const max = b.older || total > 5 ? 10 : 5
    // On an exact split introduce a leftover. Otherwise try to finish the round.
    const extra = shares - (total % shares)
    const target =
      total % shares === 0
        ? total < max
          ? total + 1
          : total - 1
        : total + extra <= max
          ? total + extra
          : total - (total % shares)
    if (previous.lab === 'share' && previous.target === target) return null
    const spec = { target, shares, object: first.object }
    const { line, hint, feedback } = sharingCopy(spec, b.en)
    return {
      intro: t(
        '换个总数。先猜会不会剩，再动手验证。',
        'Change the total. Predict whether any will be left, then test it.',
      ),
      line,
      task: { kind: 'experiment', lab: 'share', ...spec, hint, feedback },
    }
  }
  if (previous.kind !== 'choice' && !support) return null
  if (['count', 'build', 'compare'].includes(first.kind)) {
    const n = first.amount ?? Math.max(first.a, first.b)
    const amount = n < (b.older ? 9 : 5) ? n + 1 : Math.max(2, n - 1)
    return {
      intro: t('这次自己摆出一篮。', 'Now build a basket yourself.'),
      line: t(
        '从空篮子开始，摆出' + amount + '个。',
        'Start with an empty basket. Can you make a set of ' + amount + '?',
      ),
      task: {
        kind: 'build',
        object: first.object,
        amount,
        hint: t('每放一个就数一个，再检查总数。', 'Count as you add each one, then check the total.'),
        feedback: t('数一数，正好' + amount + '个。', 'Check the basket. There are exactly ' + amount + '.'),
      },
    }
  }
  if (first.lab) {
    const swap = {
      shadow:
        first.target === 'big'
          ? [
              'small',
              '怎样让影子最小？',
              'How can you make the smallest shadow?',
              '让小车离灯远一点。',
              'Move the car farther from the lamp.',
              '靠近幕布，影子最小。',
              'The shadow is smallest near the screen.',
            ]
          : [
              'big',
              '怎样让影子最大？',
              'How can you make the biggest shadow?',
              '试试改变车和灯的距离。',
              'Change the distance from the lamp.',
              '靠近灯，影子最大。',
              'The shadow is biggest near the lamp.',
            ],
      paint:
        first.target === 'orange'
          ? [
              'green',
              '换两种颜料调出绿色。',
              'Mix two paints to make green.',
              '试试天空的颜色。',
              'Try the color of a clear sky.',
              '蓝和黄能调出绿。',
              'Blue and yellow make green.',
            ]
          : [
              'orange',
              '换两种颜料调出橙色。',
              'Mix two paints to make orange.',
              '试试太阳的颜色。',
              'Try the color of sunshine.',
              '红和黄能调出橙。',
              'Red and yellow make orange.',
            ],
      moon:
        first.target === 'half'
          ? [
              'crescent',
              '让亮面变成一弯细月。',
              'Find a thin crescent.',
              '找比半圆更细的亮面。',
              'Look for less than half lit.',
              '亮面像一弯小船。',
              'The bright part looks like a little boat.',
            ]
          : [
              'half',
              '找出只亮一半的月面。',
              'Find the Moon with half its disk lit.',
              '比较亮面和暗面的大小。',
              'Compare the lit and dark areas.',
              '亮面和暗面一样大。',
              'The two areas are equal.',
            ],
      seed:
        first.target === 'left'
          ? [
              'right',
              '只让右边的豆子长根。',
              'Make only the right bean grow roots.',
              '比较两边的湿度，再等两天。',
              'Compare the moisture and wait two days.',
              '右边湿，左边干。',
              'Only the right side was damp.',
            ]
          : [
              'left',
              '只让左边的豆子长根。',
              'Make only the left bean grow roots.',
              '比较两边的湿度，再等两天。',
              'Compare the moisture and wait two days.',
              '左边湿，右边干。',
              'Only the left side was damp.',
            ],
    }[first.lab]
    if (swap && previous.target !== swap[0]) {
      const [target, zh, en, h, hEn, f, fEn] = swap
      return {
        intro: t('换个目标，你会改哪一步？', 'With a new goal, what would you change?'),
        line: t(zh, en),
        task: { kind: 'experiment', lab: first.lab, target, hint: t(h, hEn), feedback: t(f, fEn) },
      }
    }
  }
  return null
}
