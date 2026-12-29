import { Button, Radio, RadioGroup, Slider, Toggle } from './Controls'
import React, { useState } from 'react'
import { clockAngles, motifOf } from '../../server/taskBrief.mjs'
import {
  numberState,
  tapCell,
  stepCell,
  journeyTime,
  shiftHour,
  subtractionRetry,
  workshopCounters,
} from './learningTools'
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
              y2={120 - length}
              stroke="#ffd474"
              strokeWidth={width + 4}
              strokeLinecap="round"
              opacity=".42"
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
function NumberBoard({ b, state, change, assist, swap, missed, firstTool, interest, won, t, feedback }) {
  const { jumps, cells } = state
  const move = (n) => change(numberState(b, n))
  const anchor = React.useRef(null)
  const last = React.useRef(assist)
  React.useLayoutEffect(() => {
    if (last.current !== assist) {
      last.current = assist
      anchor.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [assist])
  const counter = Object.hasOwn(workshopCounters, interest) && workshopCounters[interest]

  const minus = b.type === 'subtraction'
  const value = b.a + (minus ? -jumps : jumps)
  const max = minus ? b.a : Math.min(20 - b.a, b.b + 2)
  const base = minus ? 0 : b.a
  const labels = Array.from({ length: max + 1 }, (_, i) => base + i)
  const steps = cells.length
  return (
    <>
      <div className="numberBoard" data-tool={assist ? 'frame' : 'line'} ref={anchor}>
        {feedback && (
          <p role="status" className="labFeedback">
            {feedback}
          </p>
        )}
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
              <Slider
                min={base}
                max={base + max}
                step="1"
                value={value}
                disabled={won}
                aria-label={t('沿数轴移动', 'Move on the number line')}
                onChange={(e) => move(Math.abs(+e.target.value - b.a))}
              />
            </div>
            <RadioGroup className="numberTrack" aria-label={t('可点选的数轴', 'Interactive number line')}>
              {labels.map((n) => (
                <Radio
                  key={n}
                  disabled={won}
                  checked={value === n}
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
                </Radio>
              ))}
            </RadioGroup>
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
            <p className="remainingCount" role="status" aria-live="polite" aria-atomic="true">
              {t('现在有 ' + value + ' 个', value + ' now')}
            </p>
            <strong>
              {minus && !missed ? t('十格框', 'Ten-frame') : t('换个办法 · 十格框', 'Try a ten-frame')}
            </strong>
            <p>
              {minus
                ? t(
                    '点实物拿走一个，点原来的虚线格就放回。',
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
                      filled = cells[n] === true
                    const can = n < steps && (minus || n >= b.a)
                    return (
                      <Toggle
                        key={n}
                        type="button"
                        disabled={!can || won}
                        pressed={can ? filled : undefined}
                        className={
                          filled ? (!minus && n >= b.a ? 'added' : 'filled') : minus && can ? 'removed' : ''
                        }
                        aria-label={
                          (filled ? t('拿走一个', 'Take one') : t('放一个', 'Put one')) + ' · ' + (n + 1)
                        }
                        onClick={() => change(tapCell(b, state, n))}
                      >
                        {counter && filled ? (
                          <span className="themedCounter" aria-hidden="true">
                            {counter}
                          </span>
                        ) : (
                          <i />
                        )}
                      </Toggle>
                    )
                  })}
                </div>
              ))}
            </div>
            {minus && b.a > 10 && b.a - b.b < 10 && !missed && (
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
          <Button type="button" variant="link" className="toolSwitch" onClick={swap}>
            {assist ? t('换回数轴', 'Use number line') : t('换用十格框', 'Use ten-frame')}
          </Button>
        )}
        <div className="actions">
          <Button
            variant="secondary"
            disabled={won || jumps === 0}
            onClick={() => change(stepCell(b, state, -1))}
          >
            {minus ? t('放回一个', 'Put one back') : t('退一步', 'Step back')}
          </Button>
          <Button
            variant="primary"
            disabled={won || jumps >= max}
            onClick={() => change(stepCell(b, state, 1))}
          >
            {minus ? t('拿走一个', 'Take one away') : t('向前跳一步', 'Jump one')}
          </Button>
        </div>
      </div>
    </>
  )
}

// A continuous hour becomes a route with a start, halfway stop and destination.
// Keep the last stop visible until a new route is selected.
function HourJourney({ hour, minute, step, focus, t, choose, won, back, train, pair, halfPast }) {
  const [end, atEnd] = useState(false)
  const start = end ? shiftHour(hour, -1) : hour
  const elapsed = end ? 60 : minute
  const progress = (elapsed / 60) * 100 + '%'
  const current = journeyTime(start, elapsed)
  const next = shiftHour(start, 1)
  function move(origin, minutes) {
    if (won) return
    atEnd(minutes === 60)
    choose(journeyTime(origin, minutes))
  }
  const explanation =
    minute === 0
      ? t('整点，短针指向 ' + hour + '。', 'On the hour, the short hand points to ' + hour + '.')
      : minute === 30
        ? t(
            '半点时，长分针指向 6，短时针在 ' + hour + ' 和 ' + next + ' 正中间。',
            'At half past, the minute hand points to 6. The short hand is halfway between ' +
              hour +
              ' and ' +
              next +
              '.',
          )
        : t(
            '已走 ' + minute + ' 分钟，短针从 ' + hour + ' 走向 ' + next + '。',
            minute + ' min into the hour. The short hand moves from ' + hour + ' toward ' + next + '.',
          )
  return (
    <section
      className="hourJourney"
      aria-label={train ? t('火车行程条', 'Train timeline') : t('时间线', 'Timeline')}
    >
      <div className="journeyHeader">
        <Dial hour={hour} minute={minute} focus={focus} t={t} />
        <div>
          <strong>
            {train
              ? t('换个办法 · 火车行程条', 'Try a train timeline')
              : t('换个办法 · 时间线', 'Try a timeline')}
          </strong>
          <output>{current.label}</output>
          <p>{explanation}</p>
        </div>
      </div>
      {pair && (
        <p>
          {t(
            '从 ' + pair.first + ' 到 ' + pair.second + ' 经过 ' + pair.minutes + ' 分钟。',
            'From ' +
              pair.first +
              ' to ' +
              pair.second +
              ' is ' +
              pair.minutes +
              (pair.minutes === 1 ? ' minute.' : ' minutes.'),
          )}
        </p>
      )}
      {halfPast && minute !== 30 && (
        <p>{t('半点时，长分针指向 6。', 'At half past, the minute hand points to 6.')}</p>
      )}
      <p className="rideInstructions">
        {train
          ? t(
              '选起点，再拖动小火车。全程 60 分钟。',
              'Choose the starting hour. Drag the train along the 60-minute track.',
            )
          : t(
              '选起点，再沿着时间线拖动圆点。全程 60 分钟。',
              'Choose a starting hour. Drag the dot along the 60-minute timeline.',
            )}
      </p>
      <div className="journeyControls">
        <Button
          type="button"
          disabled={won}
          aria-label={t('起点提前一小时', 'Previous starting hour')}
          onClick={() => move(shiftHour(start, -1), elapsed)}
        >
          −
        </Button>
        <b>
          {t('起点', 'Start')} {start}:00
        </b>
        <Button
          type="button"
          disabled={won}
          aria-label={t('起点推后一小时', 'Next starting hour')}
          onClick={() => move(next, elapsed)}
        >
          +
        </Button>
      </div>
      <div className="journeyTrack" style={{ '--travel': progress, '--ratio': elapsed / 60 }}>
        <div className={train ? 'railBed' : 'railBed timeScale'} aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        {train ? (
          <svg className="trainMarker" aria-hidden="true" viewBox="0 0 48 36">
            <path
              d="M4 26V7Q4 4 8 4H27Q37 4 44 20V24Q44 28 39 28H7Q4 28 4 26Z"
              fill="#efab49"
              stroke="#293f41"
              strokeWidth="2.4"
            />
            <path
              d="M8 9H17V17H8ZM21 9H29Q33 9 37 17H21Z"
              fill="#f9fcfa"
              stroke="#293f41"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M6 22H42" stroke="#a8442b" strokeWidth="3" />
            <g fill="#223e43" stroke="#fff" strokeWidth="1.6">
              <circle cx="13" cy="29" r="5" />
              <circle cx="34" cy="29" r="5" />
            </g>
          </svg>
        ) : (
          <svg className="timeMarker" aria-hidden="true" viewBox="0 0 48 36">
            <path d="M18 22h12l-6 13Z" fill="#203630" />
            <circle cx="24" cy="14" r="12" fill="#ffca5a" stroke="#203630" strokeWidth="3" />
          </svg>
        )}
        <Slider
          overlay
          min="0"
          max="60"
          step={step}
          value={elapsed}
          disabled={won}
          aria-label={
            train ? t('拖动火车调整分钟', 'Move train to set minutes') : t('调整分钟', 'Set minutes')
          }
          aria-valuetext={current.label}
          onChange={(e) => move(start, Number(e.target.value))}
        />
      </div>
      <RadioGroup aria-label={t('时间点', 'Journey stops')} className="journeyStops">
        {[0, 30, 60].map((m, i) => (
          <Radio key={m} type="button" disabled={won} checked={elapsed === m} onClick={() => move(start, m)}>
            <span>{[t('起点', 'Start'), t('半小时', 'Halfway'), t('终点', 'End')][i]}</span>
            <b>{journeyTime(start, m).label}</b>
          </Radio>
        ))}
      </RadioGroup>
      {!won && (
        <Button type="button" variant="link" className="journeyBack" onClick={back}>
          {t('回到大钟面', 'Back to full clock')}
        </Button>
      )}
    </section>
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
  onSolved,
  onEvidence,
  firstTool,
  interest = motifOf(line),
  startWithFrame = false,
  previouslyMissed = false,
}) {
  const b = task.workshop
  const formula = line?.match(/[（(]\d+ [−+] \d+[）)]$/)?.[0]
  const clock = b.type === 'clock'
  const minus = b.type === 'subtraction'
  const [hour, H] = useState(b.h === 12 ? 11 : 12)
  const [minute, M] = useState(0)
  const [numbers, J] = useState(() => (clock ? null : numberState(b)))
  const jumps = numbers?.jumps
  const [missed, markMissed] = useState(previouslyMissed)
  const [won, win] = useState(false)
  const [hint, show] = useState('')
  const [focus, point] = useState(firstTool === 'hour' ? 'h' : firstTool === 'minute' ? 'm' : '')
  const train = interest === 'train'
  // The first dial teaches reading a time. Save the interval for the comparison question.
  const comparison = b.compareMinutes ? null : task.clockPair
  const [assisted, assist] = useState(previouslyMissed || (minus && startWithFrame))
  const area = React.useRef(null)
  React.useLayoutEffect(() => {
    if (clock && assisted) area.current?.scrollIntoView({ block: 'nearest' })
  }, [clock, assisted])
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
    const correction = minus && !request && subtractionRetry(b, jumps, assisted, missed, en)
    if (!request) assist(correction ? correction.frame : true)
    const aim =
      jumps > b.b
        ? t('跳得太远了。回退几步，再数一数。', 'Too far. Step back and count the jumps.')
        : t(
            '不用从 1 开始。起点是 ' + b.a + '，再往右跳。',
            'Start at ' + b.a + ' instead of one. Jump to the right.',
          )
    const frameHint = minus
      ? t('点一格拿走一个，数一数虚线格。', 'Remove one at a time and count the dashed spaces.')
      : t('从已有的数量开始，数新加的格子。', 'Count only the spaces you added.')
    const toolHint = assisted
      ? t('继续点格子调整数量。', 'Keep adjusting the counters.')
      : t('换用十格框，逐个核对。', 'Use the ten-frame to check each item.')
    const railHint =
      comparison?.minutes === 30 && b.m === 0 && shiftHour(hour, 1) === b.h
        ? t('对比半小时和终点。哪一个更晚？', 'Compare Halfway and End. Which is later?')
        : hand === 'h'
          ? t(
              '看看起点。用减号或加号调整出发时间。',
              'Check the starting hour. Use minus or plus to change it.',
            )
          : train
            ? t(
                '起点对了。拖动火车，看看短针走了多远。',
                'The starting hour is right. Move the train and watch the short hand.',
              )
            : t(
                '起点对了。拖动圆点，看看短针走了多远。',
                'The starting hour is right. Move the dot and watch the short hand.',
              )
    const message = request
      ? assisted
        ? clock
          ? railHint
          : frameHint
        : task.hint
      : correction
        ? correction.message
        : clock
          ? railHint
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
    onSolved?.()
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
        <Button disabled={won} aria-label={label + ' −'} onClick={down}>
          −
        </Button>
        <b>{label}</b>
        <Button disabled={won} aria-label={label + ' +'} onClick={up}>
          +
        </Button>
      </div>
    )
  }
  function moveMinutes(delta) {
    const value = minute + delta
    H(((hour - 1 + Math.floor(value / 60) + 12) % 12) + 1)
    adjust(M, (value + 60) % 60)
  }
  return (
    <section ref={area} className="fieldGame workshop">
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
      {!clock && !won && !assisted && !minus && (
        <p role="status" className="labFeedback">
          {hint}
        </p>
      )}
      {clock && assisted ? (
        <HourJourney
          pair={comparison}
          halfPast={b.m === 30 || comparison?.first.endsWith(':30')}
          train={train}
          hour={hour}
          minute={minute}
          step={tick}
          focus={focus}
          won={won}
          t={t}
          choose={({ hour, minute }) => {
            adjust(H, hour)
            M(minute)
          }}
          back={() => {
            stopSpeech()
            assist(false)
            show('')
          }}
        />
      ) : clock ? (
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
              <Slider
                aria-label={t('拨动分针', 'Move the minute hand')}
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
          state={numbers}
          change={(n) => adjust(J, n)}
          assist={assisted}
          swap={() => {
            stopSpeech()
            show('')
            assist((v) => !v)
          }}
          missed={missed}
          firstTool={firstTool}
          interest={interest}
          feedback={minus && !won ? hint : ''}
          won={won}
          t={t}
        />
      )}
      {(clock || won || (assisted && !minus)) && (
        <p role="status" className="labFeedback">
          {hint}
        </p>
      )}
      <div className="actions">
        {won ? (
          <Button
            variant="primary"
            onClick={() => {
              onEvidence?.({ task, value: task.answer })
              next(false)
            }}
          >
            {t('继续', 'Continue')}
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={() => guide(true)}>
              {t('提示', 'Hint')}
            </Button>
            <Button variant="primary" onClick={check}>
              {t('看看结果', 'Check it')}
            </Button>
            <Button variant="link" onClick={() => next(true)}>
              {t('先跳过', 'Skip for now')}
            </Button>
          </>
        )}
      </div>
    </section>
  )
}
