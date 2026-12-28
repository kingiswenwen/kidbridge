import React, { useState } from 'react'
import { clockAngles, motifOf } from '../../server/taskBrief.mjs'
import { Voice, useLessonFeedback } from './Voice'
import { stopSpeech } from './speech'
import './workshop.css'

export function Dial({ hour, minute, t, focus }) {
  const { short, long } = clockAngles(hour, minute)
  return (
    <svg
      viewBox="0 0 240 240"
      className="clockFace"
      role="img"
      aria-label={t('当前钟面', 'Clock') + ' ' + hour + ':' + String(minute).padStart(2, '0')}
    >
      <circle cx="120" cy="120" r="115" fill="#fff8df" stroke="#235342" strokeWidth="7" />
      <circle cx="120" cy="120" r="82" fill="#fffdf6" />
      {Array.from({ length: 60 }, (_, i) => (
        <line
          key={i}
          x1="120"
          x2="120"
          y1="13"
          y2={i % 5 ? 17 : 21}
          stroke={i % 5 ? '#9c9784' : '#235342'}
          strokeWidth={i % 5 ? 1.5 : 3}
          transform={'rotate(' + i * 6 + ' 120 120)'}
        />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <text
          key={i}
          x={120 + 85 * Math.sin((i * Math.PI) / 6)}
          y={127 - 85 * Math.cos((i * Math.PI) / 6)}
          fontWeight="700"
          fontSize="20"
          textAnchor="middle"
          fill="#203630"
        >
          {i || 12}
        </text>
      ))}
      {[
        [short, 54, 10, '#204c7a', 'h'],
        [long, 77, 6, '#b44125', 'm'],
      ].map(([angle, length, width, color, id]) => (
        <g key={id} transform={'rotate(' + angle + ' 120 120)'}>
          {focus === id && (
            <line
              x1="120"
              x2="120"
              y1="120"
              y2="14"
              stroke="#ffd474"
              strokeWidth="18"
              strokeLinecap="round"
              opacity=".72"
            />
          )}
          <line
            x1="120"
            x2="120"
            y1="126"
            y2={120 - length}
            stroke={color}
            strokeWidth={width}
            strokeLinecap="round"
          />
        </g>
      ))}
      <circle cx="120" cy="120" r="7" fill="#ffca5a" stroke="#23372e" strokeWidth="3" />
    </svg>
  )
}
function NumberBoard({ b, jumps, move, assist, swap, missed, firstTool, interest, won, t }) {
  const anchor = React.useRef(null)
  const last = React.useRef(assist)
  React.useLayoutEffect(() => {
    if (last.current !== assist) {
      last.current = assist
      anchor.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [assist])
  const counter = { dinosaur: '🥚', train: '🎟️', rocket: '🚀', ocean: '🐚', forest: '🌰' }[interest]

  const minus = b.type === 'subtraction'
  const value = b.a + (minus ? -jumps : jumps)
  const max = minus ? b.a : Math.min(20 - b.a, b.b + 2)
  const base = minus ? 0 : b.a
  const labels = Array.from({ length: max + 1 }, (_, i) => base + i)
  const steps = minus ? b.a : Math.min(20, b.a + max)
  return (
    <>
      <div className="numberBoard" data-tool={assist ? 'frame' : 'line'} ref={anchor}>
        {!assist && (
          <>
            {missed && <strong className="methodCue">{t('换个办法 · 数轴', 'Try a number line')}</strong>}
            {!missed && firstTool === 'far' && (
              <p className="methodCue">
                {t('从起点出发，每跳一格就数一步。', 'Start at the marked number. Count one step per jump.')}
              </p>
            )}
            {!missed && firstTool === 'short' && (
              <p className="methodCue">
                {t(
                  '起点不算第一步。看看还要走几格。',
                  'The start does not count as a step. Check how far to go.',
                )}
              </p>
            )}
            <div className="ruler">
              <svg viewBox="0 0 320 38" aria-hidden="true">
                <line x1="10" x2="310" y1="14" y2="14" stroke="#7a907d" strokeWidth="2" />
                {labels.map((n, i) => (
                  <g key={n} transform={'translate(' + (10 + (i * 300) / max) + ',0)'}>
                    <line y1={n % 5 === 0 ? 4 : 9} y2="19" x1="0" x2="0" stroke="#416548" strokeWidth="1.5" />
                    {(n % 5 === 0 || n === value || n === b.a) && (
                      <text
                        y="33"
                        x="0"
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight={value === n ? 800 : 500}
                        fill="#214e39"
                      >
                        {n}
                      </text>
                    )}
                  </g>
                ))}
                <circle
                  cx={10 + ((value - base) * 300) / max}
                  cy="14"
                  r="6"
                  fill="#e28532"
                  stroke="#704215"
                />
              </svg>
              <input
                type="range"
                min={base}
                max={base + max}
                step="1"
                value={value}
                disabled={won}
                aria-label={t('沿数轴移动', 'Move on the number line')}
                onChange={(e) => move(Math.abs(+e.target.value - b.a))}
              />
            </div>
            <div
              className="numberTrack"
              role="group"
              aria-label={t('可点选的数轴', 'Interactive number line')}
            >
              {labels.map((n) => (
                <button
                  key={n}
                  disabled={won}
                  aria-pressed={value === n}
                  className={
                    value === n
                      ? 'here'
                      : n === b.a
                        ? 'start'
                        : minus
                          ? n > value
                            ? 'passed'
                            : ''
                          : n < value
                            ? 'passed'
                            : ''
                  }
                  onClick={() => move(Math.abs(b.a - n))}
                >
                  {n}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="jumpCount">
          {t(
            '起点 ' + b.a + ' · 已' + (minus ? '退' : '跳') + ' ' + jumps + ' 步',
            'Start ' + b.a + ' · ' + (minus ? 'Steps back ' : 'Jumps forward ') + jumps,
          )}
        </div>
        {assist && (
          <section className="frameGuide">
            <p className="remainingCount">{t('现在有 ' + value + ' 个', value + ' now')}</p>
            <strong>{t('换个办法 · 十格框', 'Try a ten-frame')}</strong>
            <p>
              {minus
                ? t(
                    '点实物拿走一个，点虚线格放回一个。',
                    'Tap an item to remove one. Tap a dashed space to put one back.',
                  )
                : t(
                    '从已有的数量接着数，点空格加一个。',
                    'Count on from the starting group. Tap an empty space to add one.',
                  )}
            </p>
            <div className="tenFrames">
              {Array.from({ length: Math.ceil(steps / 10) }, (_, r) => (
                <div key={r} className="tenFrame">
                  {Array.from({ length: 10 }, (_, i) => {
                    const n = 10 * r + i,
                      filled = n < value
                    const can = n < steps && (minus || n >= b.a)
                    return (
                      <button
                        key={n}
                        disabled={!can || won}
                        className={
                          filled ? (!minus && n >= b.a ? 'added' : 'filled') : minus && can ? 'removed' : ''
                        }
                        aria-label={
                          (filled ? t('拿走一个', 'Take one') : t('放一个', 'Put one')) + ' · ' + (n + 1)
                        }
                        onClick={() => move(jumps + (minus === filled ? 1 : -1))}
                      >
                        {counter && filled ? (
                          <span className="themedCounter" aria-hidden="true">
                            {counter}
                          </span>
                        ) : (
                          <i />
                        )}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
            {minus && b.a > 10 && b.a - b.b < 10 && (
              <p>
                {t(
                  '先从 ' + b.a + ' 退到 10，用掉 ' + (b.a - 10) + ' 步。再看还要退几步。',
                  'Move from ' + b.a + ' to 10 in ' + (b.a - 10) + ' steps. How many more steps back?',
                )}
              </p>
            )}
          </section>
        )}
        {!won && (
          <button type="button" className="link toolSwitch" onClick={swap}>
            {assist ? t('换回数轴', 'Use number line') : t('换用十格框', 'Use ten-frame')}
          </button>
        )}
        <div className="actions">
          <button className="secondary" disabled={won || jumps === 0} onClick={() => move(jumps - 1)}>
            {minus ? t('放回一个', 'Put one back') : t('退一步', 'Step back')}
          </button>
          <button className="primary" disabled={won || jumps >= max} onClick={() => move(jumps + 1)}>
            {minus ? t('拿走一个', 'Take one away') : t('向前跳一步', 'Jump one')}
          </button>
        </div>
      </div>
    </>
  )
}

export function Workshop({
  task,
  t,
  en,
  prelude,
  line,
  next,
  onHelp,
  onEvidence,
  firstTool,
  previouslyMissed = false,
}) {
  const b = task.workshop
  const formula = line?.match(/[（(]\d+ [−+] \d+[）)]$/)?.[0]
  const clock = b.type === 'clock'
  const minus = b.type === 'subtraction'
  const [hour, H] = useState(b.h === 12 ? 11 : 12)
  const [minute, M] = useState(0)
  const [jumps, J] = useState(0)
  const [missed, markMissed] = useState(previouslyMissed)
  const [won, win] = useState(false)
  const [hint, show] = useState('')
  const [focus, point] = useState(firstTool === 'hour' ? 'h' : firstTool === 'minute' ? 'm' : '')
  const [assisted, assist] = useState(previouslyMissed)
  const speak = useLessonFeedback()
  function adjust(fn, value) {
    if (won) return
    stopSpeech()
    fn(value)
    show('')
  }
  function guide(request) {
    const hand = hour !== b.h ? 'h' : 'm'
    point(hand)
    // Hints explain the current tool. A failed check replaces it, retaining every move.
    if (!clock && !request) assist((value) => !value)
    const aim = clock
      ? hand === 'h'
        ? t('先看蓝色短针。整点时它指向几？', 'Look at the short blue hand. Which hour do you need?')
        : t(
            '小时对了，转动红色长针。看看短针也在慢慢走。',
            'The hour is right. Move the long red hand and watch the short hand move too.',
          )
      : minus
        ? jumps > b.b
          ? t('拿多了，试着把多拿的放回来。', 'Too many taken. Try putting some back.')
          : t('还没拿够。看看还差几步。', 'Not enough taken. Check how many steps remain.')
        : jumps > b.b
          ? t('跳得太远了。回退几步，再数一数。', 'Too far. Step back and count the jumps.')
          : t(
              '不用从 1 开始。起点是 ' + b.a + '，再往右跳。',
              'Start at ' + b.a + ' instead of one. Jump to the right.',
            )
    const frameHint = minus
      ? t('点一格拿走一个，数一数虚线格。', 'Remove one at a time and count the dashed spaces.')
      : t('从已有的数量开始，数新加的格子。', 'Count only the spaces you added.')
    const toolHint = assisted
      ? t('换回数轴，沿着格子核对。', 'Use the number line to check each jump.')
      : t('换用十格框，逐个核对。', 'Use the ten-frame to check each item.')
    const message = request
      ? !clock && assisted
        ? frameHint
        : task.hint
      : clock
        ? aim
        : aim + (en ? ' ' : '') + toolHint
    const issue = clock ? (hand === 'h' ? 'hour' : 'minute') : jumps > b.b ? 'far' : 'short'
    if (!request) markMissed(true)
    onHelp?.({
      type: request ? 'hint' : 'retry',
      issue: request ? null : issue,
      observation: message,
      ...(!request && { wrong: clock ? hour * 60 + minute : b.a + (minus ? -jumps : jumps) }),
    })
    show(message)
    speak(message, en)
  }
  function check() {
    if (clock ? hour !== b.h || minute !== b.m : jumps !== b.b) return guide(false)
    win(true)
    const text = (missed ? t('改对了！', 'You fixed it! ') : '') + task.feedback
    show(text)
    point('')
    speak(text, en)
  }
  const tick = b.m % 5 === 0 ? 5 : 1
  function counter(label, down, up, group) {
    return (
      <div className={'turnDial ' + group}>
        <button disabled={won} aria-label={label + ' −'} onClick={down}>
          −
        </button>
        <b>{label}</b>
        <button disabled={won} aria-label={label + ' +'} onClick={up}>
          +
        </button>
      </div>
    )
  }
  function moveMinutes(delta) {
    const value = minute + delta
    H(((hour - 1 + Math.floor(value / 60) + 12) % 12) + 1)
    adjust(M, (value + 60) % 60)
  }
  return (
    <section className="fieldGame workshop">
      <div className="question">
        <h2>
          {formula ? (
            <>
              {line.slice(0, -formula.length)}
              <span style={{ whiteSpace: 'nowrap' }}>{formula}</span>
            </>
          ) : (
            line
          )}
        </h2>
        <Voice compact className="speakSmall" t={t} en={en} line={line} prelude={prelude} auto />
      </div>
      {!clock && !won && (
        <p role="status" className="labFeedback">
          {hint}
        </p>
      )}
      {clock ? (
        <div className="clockGame">
          <Dial t={t} hour={hour} minute={minute} focus={focus} />
          <div>
            {counter(
              t('短时针', 'Hour hand'),
              () => adjust(H, hour === 1 ? 12 : hour - 1),
              () => adjust(H, (hour % 12) + 1),
              'shortHand',
            )}
            {counter(
              t('长分针', 'Minute hand'),
              () => moveMinutes(-tick),
              () => moveMinutes(tick),
              'longHand',
            )}
            <label>
              {t('拨动分针', 'Move the minute hand')}
              <input
                aria-label={t('拨动分针', 'Move the minute hand')}
                type="range"
                min="0"
                max={60 - tick}
                step={tick}
                value={minute}
                disabled={won}
                onChange={(e) => adjust(M, +e.target.value)}
              />
            </label>
          </div>
        </div>
      ) : (
        <NumberBoard
          b={b}
          jumps={jumps}
          move={(n) => adjust(J, n)}
          assist={assisted}
          swap={() => {
            stopSpeech()
            show('')
            assist((v) => !v)
          }}
          missed={missed}
          firstTool={firstTool}
          interest={motifOf(line)}
          won={won}
          t={t}
        />
      )}
      {(clock || won) && (
        <p role="status" className="labFeedback">
          {hint}
        </p>
      )}
      <div className="actions">
        {won ? (
          <button
            className="primary"
            onClick={() => {
              onEvidence?.({ task, value: task.answer })
              next(false)
            }}
          >
            {t('继续', 'Continue')}
          </button>
        ) : (
          <>
            <button className="secondary" onClick={() => guide(true)}>
              {t('提示', 'Hint')}
            </button>
            <button className="primary" onClick={check}>
              {t('看看结果', 'Check it')}
            </button>
            <button className="link" onClick={() => next(true)}>
              {t('先跳过', 'Skip for now')}
            </button>
          </>
        )}
      </div>
    </section>
  )
}
