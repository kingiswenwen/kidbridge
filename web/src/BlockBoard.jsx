import React, { useRef, useState } from 'react'
import { ComparisonPiece } from './ComparisonPiece'
import { blockName, blockPair, comparisonPieces } from '../../server/countLesson.mjs'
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
  const piece = comparisonPieces(task)?.[group]
  if (piece) return <ComparisonPiece name={piece[0]} />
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
  (task?.object === 'block' && Array.isArray(task.tones) && Array.isArray(task.shapes)) ||
  (task?.kind === 'compare' && !!comparisonPieces(task))
export const familyBlockComparison = (b) =>
  !!b?.familyTrial && b.tasks?.[0]?.kind === 'compare' && isBlockBoard(b.tasks[0])

export function blockOption(task, n, t) {
  const side = n === task.a ? 0 : 1
  return t(blockName(task, side, false), blockName(task, side, true, Number(n) === 1)) + ' · ' + n
}

// Keep the checked numbers in the parent materials. In play, replace just
// the inventory in the written and spoken question, preserving the setting.
export function blockQuestion(task, line, en) {
  if (!line) return line
  const inventory = blockPair(task, en)
  const [first, second] = [0, 1].map((side) => blockName(task, side, en))
  const count = en
    ? (line.startsWith(inventory) ? 'Count' : 'count') + ' the ' + first + ' and the ' + second
    : '数一数' + first + '和' + second
  // Guess and Try now give the same short instruction before the question.
  return line.replace(inventory, count).replace(en ? '. Compare them. ' : '。比一比，', en ? '. ' : '，')
}

// Give screen readers the same individual objects to count as the picture.
export function audibleBlocks(task, side, en) {
  return Array(side ? task.b : task.a)
    .fill(blockName(task, side, en, true))
    .join(en ? ', ' : '，')
}

export const blockHintNote = (t) =>
  t(
    '「猜一猜」和「试一试」是同一题，第一次选组就是首答。每点一次「提示」计 1 次，每题答错后首次自动展开配对也计 1 次。选「还不确定」和逐个点数不计次数。',
    'Guess and Try share one question. The first group chosen counts as the first answer. Each tap on “Hint” counts once. When a mistake automatically opens matching, that counts as one hint per question. “Not sure” and tapping individual items don’t count.',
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

// Keep only this board's pairs in memory. A pair stores the chosen left
// and right indices, regardless of which side the child started on.
export function tapBlock(state, side, index, target) {
  const { pairs, pick, extras } = state
  if (pairs.some((pair) => pair[side] === index) || extras.includes(index)) return state
  if (pairs.length === target) return { pairs, extras: [...extras, index] }
  if (!pick || pick.side === side)
    return { pairs, extras, pick: pick?.index === index ? null : { side, index } }
  return joinBlocks(state, pick, { side, index }, target)
}

// Dragging starts a fresh pair, even if a different block was tapped earlier.
// An interrupted or invalid drag leaves that earlier selection untouched.
export function joinBlocks(state, from, to, target) {
  if (!to || from.side === to.side || state.pairs.length >= target) return state
  const pair = from.side === 0 ? [from.index, to.index] : [to.index, from.index]
  if (state.pairs.some(([left, right]) => left === pair[0] || right === pair[1])) return state
  return { pairs: [...state.pairs, pair], extras: state.extras }
}

function dropTarget(event, from) {
  // Pointer capture keeps events on the starting button even outside the board.
  const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest('button[data-side]')
  if (!hit || hit.disabled || !event.currentTarget.closest('.blockPairs').contains(hit)) return null
  const side = Number(hit.dataset.side)
  return side === from.side ? null : { side, index: Number(hit.dataset.index) }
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
  const start = useRef(null)
  const moved = useRef(false)
  const overlay = useRef(null)
  const [drag, setDrag] = useState(null)
  const columnCenter = (side) => (side === 0 ? '25%' : '75%')
  const rowCenter = (i) => ((i + 0.5) / rows) * 100 + '%'
  const prompt = complete
    ? t('配完啦！再选一组吧。', 'All paired! Choose a group.')
    : !pick
      ? t('拖到另一边，或左右各点一个。', 'Drag across or tap one item on each side.')
      : pick.side === 0
        ? t('再点右边的图案。', 'Tap an item on the right.')
        : t('再点左边的图案。', 'Tap an item on the left.')

  function begin(event, side, index) {
    if (!event.isPrimary || event.button !== 0 || event.currentTarget.disabled) return
    moved.current = false
    if (complete) return
    event.currentTarget.setPointerCapture(event.pointerId)
    start.current = { id: event.pointerId, x: event.clientX, y: event.clientY, side, index }
  }

  function move(event) {
    const from = start.current
    if (from?.id !== event.pointerId) return
    if (!moved.current && Math.hypot(event.clientX - from.x, event.clientY - from.y) < 8) return
    moved.current = true
    const to = dropTarget(event, from)
    const box = overlay.current.getBoundingClientRect()
    setDrag({
      from,
      to,
      x: to ? columnCenter(to.side) : event.clientX - box.left,
      y: to ? rowCenter(to.index) : event.clientY - box.top,
    })
  }

  function end(event) {
    const from = start.current
    if (from?.id !== event.pointerId) return
    start.current = null
    setDrag(null)
    if (!moved.current || event.type !== 'pointerup') return
    const next = joinBlocks(matching, from, dropTarget(event, from), target)
    if (next !== matching) {
      match(next)
      speak(String(next.pairs.length), en)
    }
  }

  function block(n, side, i) {
    if (i >= n) return <i key={side} aria-hidden="true" />
    const isHere = (point) => point?.side === side && point.index === i
    const selected = isHere(pick)
    const number = pairs.findIndex((pair) => pair[side] === i) + 1
    const extra = complete && !number
    const counted = extra ? extras.indexOf(i) + 1 : 0
    const badge = counted ? target + counted : number
    const detail = number ? t(`第 ${number} 对`, `Pair ${number}`) : extra ? t('多出来的', 'Extra') : ''
    return (
      <Toggle
        key={side}
        className={extra ? 'unpairedBlock' : ''}
        data-side={side}
        data-index={i}
        data-dragging={isHere(drag?.from) || undefined}
        data-receiving={isHere(drag?.to) || undefined}
        aria-label={[label(n), i + 1, detail].filter(Boolean).join(' · ')}
        pressed={badge || extra ? undefined : selected}
        disabled={won || !!badge}
        onPointerDown={(event) => begin(event, side, i)}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onClick={(event) => {
          // Captured pointerup can synthesize a click, even on a missed drop.
          // Keyboard and assistive clicks have no pointer click count.
          if (event.detail && moved.current) return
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
          <div className="blockPairs" style={{ '--pair-rows': rows }}>
            <svg ref={overlay} className="pairOverlay" aria-hidden="true">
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
              {drag && (
                <line
                  className="pairPreview"
                  x1={columnCenter(drag.from.side)}
                  y1={rowCenter(drag.from.index)}
                  x2={drag.x}
                  y2={drag.y}
                />
              )}
            </svg>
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
        className={'quantityCompare blockChoices' + (paired ? ' paired' : task.guided ? ' guided' : '')}
        aria-label={line}
      >
        {values.map((n) => (
          <Radio
            checked={attempt === n}
            className={'quantityTray' + (attempt === n ? (won ? ' selected' : ' needsTry') : '')}
            key={n}
            onClick={() => verify(n)}
            aria-label={won ? label(n) + ' · ' + n : label(n)}
            aria-description={!paired && !won ? audibleBlocks(task, group(n), en) : undefined}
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
