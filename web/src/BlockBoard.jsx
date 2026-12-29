import React from 'react'
import { blockName } from '../../server/countLesson.mjs'
import { Radio, RadioGroup, Toggle } from './Controls'
import './blockPairs.css'

const paints = {
  red: '#ed5952',
  yellow: '#ffd342',
  blue: '#4999e8',
  purple: '#a986dd',
  green: '#61b889',
  orange: '#ff923f',
}
export function Block({ task, group = 0 }) {
  const fill = paints[task?.tones?.[group]] || paints.orange
  const shape = task?.shapes?.[group]
  const face =
    shape === 'round' ? (
      <circle cx="32" cy="29" r="25" />
    ) : shape === 'triangular' ? (
      <path d="M32 4L60 53H4Z" />
    ) : (
      <rect x="7" y="4" width="50" height="50" rx="6" />
    )
  return (
    <svg
      aria-hidden="true"
      className="lessonSymbol toyBlock"
      viewBox="0 0 64 64"
      strokeWidth="2.4"
      strokeLinejoin="round"
      stroke="#673e2d"
    >
      <g transform="translate(0 5)" fill="#b46630">
        {face}
      </g>
      <g fill={fill}>{face}</g>
      <g transform="translate(6.4 5.8) scale(.8)" fill="none" stroke="white" opacity=".45">
        {face}
      </g>
    </svg>
  )
}
export const isBlockBoard = (task) =>
  task?.object === 'block' && Array.isArray(task.tones) && Array.isArray(task.shapes)
export const familyBlockComparison = (b) =>
  !!b?.familyTrial && b.tasks?.[0]?.kind === 'compare' && isBlockBoard(b.tasks[0])

export function blockOption(task, n, t) {
  const side = n === task.a ? 0 : 1
  return t(blockName(task, side, false), blockName(task, side, true, Number(n) === 1)) + ' · ' + n
}

export const blockHintNote = (t) =>
  t(
    '「猜一猜」和「试一试」是同一题，第一次选组就是首答。每点一次「提示」计 1 次，每题答错后首次自动展开配对也计 1 次。选「还不确定」和逐块点数不计次数。',
    'Guess and Try share one question. The first group chosen counts as the first answer. Each tap on “Hint” counts once. When a mistake automatically opens matching, that counts as one hint per question. “Not sure” and individual block taps don’t count.',
  )

export function BlockSpread({ task, label }) {
  const groups = task.kind === 'count' ? [task.split, task.amount - task.split] : [task.a, task.b]
  return (
    <div className="blockSpread" role="img" aria-label={label}>
      {groups.map((n, i) => (
        <div key={i}>
          {Array.from({ length: n }, (_, j) => (
            <Block key={j} task={task} group={i} />
          ))}
        </div>
      ))}
    </div>
  )
}

// Keep only this board's taps in memory. A pair stores the chosen left and
// right indices, regardless of which side the child tapped first.
export function tapBlock(state, side, index, target) {
  const { pairs, pick, extras } = state
  if (pairs.some((pair) => pair[side] === index) || extras.includes(index)) return state
  if (pairs.length === target) return { pairs, extras: [...extras, index] }
  if (!pick || pick.side === side)
    return { pairs, extras, pick: pick?.index === index ? null : { side, index } }
  const pair = side === 0 ? [index, pick.index] : [pick.index, index]
  return { pairs: [...pairs, pair], extras }
}

// A mistake changes the representation, not the quantities or the order of
// the two groups. Only a group selection is graded.
export function BlockBaskets({
  task,
  values,
  en,
  speak,
  attempt,
  verify,
  won,
  paired,
  line,
  matching = { pairs: [], extras: [] },
  match,
}) {
  const group = (n) => (n === task.a ? 0 : 1)
  const label = (n) => blockName(task, group(n), en)
  const t = (zh, english) => (en ? english : zh)
  const { pairs, pick, extras } = matching
  const target = Math.min(...values)
  const rows = Math.max(...values)
  const complete = pairs.length === target
  const locked = won || (paired && !complete)
  const rowCenter = (i) => ((i + 0.5) / rows) * 100 + '%'
  const prompt = complete
    ? t('配完啦！再选一组吧。', 'All paired! Choose a group.')
    : !pick
      ? t('左右各点一块，配完再选。', 'Finish matching to choose.')
      : pick.side === 0
        ? t('再点右边的一块。', 'Tap a block on the right.')
        : t('再点左边的一块。', 'Tap a block on the left.')

  function block(n, side, i) {
    if (i >= n) return <i key={side} aria-hidden="true" />
    const selected = pick?.side === side && pick.index === i
    const number = pairs.findIndex((pair) => pair[side] === i) + 1
    const extra = complete && !number
    const counted = extra ? extras.indexOf(i) + 1 : 0
    const badge = counted ? target + counted : number
    const detail = number ? t(`第 ${number} 对`, `Pair ${number}`) : extra ? t('多出来的', 'Extra') : ''
    return (
      <Toggle
        key={side}
        className={extra ? 'unpairedBlock' : ''}
        aria-label={[label(n), i + 1, detail].filter(Boolean).join(' · ')}
        pressed={badge || extra ? undefined : selected}
        disabled={won || !!badge}
        onClick={() => {
          match(tapBlock(matching, side, i, target))
          if (!selected) speak(String(pairs.length + extras.length + 1), en)
        }}
      >
        <Block task={task} group={group(n)} />
        {!!badge && <span>{badge}</span>}
      </Toggle>
    )
  }

  return (
    <div className="blockBoard">
      {paired && (
        <>
          {!won && (
            <div className="pairProgress" role="status">
              <strong>{t(`已配 ${pairs.length}/${target} 对`, `Pairs: ${pairs.length}/${target}`)}</strong>
              {prompt}
            </div>
          )}
          <div className="blockPairs">
            {pairs.length > 0 && (
              <svg className="blockPairLines" aria-hidden="true">
                {pairs.map(([left, right]) => (
                  <line
                    key={left}
                    className="blockPairLine"
                    x1="25%"
                    x2="75%"
                    y1={rowCenter(left)}
                    y2={rowCenter(right)}
                  />
                ))}
              </svg>
            )}
            {Array.from({ length: rows }, (_, i) => (
              <div className="blockPairRow" key={i}>
                {values.map((n, side) => block(n, side, i))}
              </div>
            ))}
          </div>
        </>
      )}
      <RadioGroup
        graded
        className={'quantityCompare blockChoices' + (paired ? ' paired' : '')}
        aria-label={line}
      >
        {values.map((n) => (
          <Radio
            checked={attempt === n}
            className={'quantityTray' + (attempt === n ? (won ? ' selected' : ' needsTry') : '')}
            key={n}
            onClick={() => verify(n)}
            aria-label={label(n) + ' · ' + n}
            disabled={locked}
          >
            {!paired && Array.from({ length: n }, (_, i) => <Block key={i} task={task} group={group(n)} />)}
            <span>
              {label(n)}
              {won ? ' · ' + n : ''}
            </span>
          </Radio>
        ))}
      </RadioGroup>
    </div>
  )
}
