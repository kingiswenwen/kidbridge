import React, { useState } from 'react'
import { blockName } from '../../server/countLesson.mjs'
import { Button, Radio, RadioGroup } from './Controls'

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

export const blockHintNote = (t) =>
  t(
    '每点一次「提示」计 1 次，答错后自动展开配对也计 1 次。猜一猜和逐块点数不计入尝试或提示。',
    'Each tap on “Hint” counts as one hint. The automatic switch to matching after a wrong answer also counts as one. Guessing and tapping individual blocks add no attempts or hints.',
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

// A mistake changes the representation, not the quantities or the order of
// the two groups. Taps count an object once, only a group selection is graded.
export function BlockBaskets({ task, values, en, speak, attempt, verify, won, paired, line }) {
  const [marks, mark] = useState([[], []])
  const group = (n) => (n === task.a ? 0 : 1)
  const label = (n) => blockName(task, group(n), en)
  return (
    <>
      {paired && (
        <div className="blockPairs">
          {values.map((n, side) => (
            <div key={side}>
              {Array.from({ length: n }, (_, i) => {
                const number = marks[side].indexOf(i) + 1
                return (
                  <Button
                    key={i}
                    aria-label={label(n) + ' · ' + (i + 1)}
                    disabled={won || !!number}
                    onClick={() => {
                      mark(marks.map((ids, j) => (j === side ? [...ids, i] : ids)))
                      speak(String(marks[side].length + 1), en)
                    }}
                  >
                    <Block task={task} group={group(n)} />
                    {!!number && <span>{number}</span>}
                  </Button>
                )
              })}
            </div>
          ))}
        </div>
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
            disabled={won}
          >
            {!paired && Array.from({ length: n }, (_, i) => <Block key={i} task={task} group={group(n)} />)}
            <span>
              {label(n)}
              {won ? ' · ' + n : ''}
            </span>
          </Radio>
        ))}
      </RadioGroup>
    </>
  )
}
