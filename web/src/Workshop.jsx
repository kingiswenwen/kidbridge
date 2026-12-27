import React, { useState } from 'react'
import { clockAngles } from '../../server/taskBrief.mjs'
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
export function Workshop({ task, t, en, prelude, line, next, onHelp, onEvidence }) {
  const b = task.workshop
  const clock = b.type === 'clock'
  const [hour, H] = useState(b.h === 12 ? 11 : 12)
  const [minute, M] = useState(0)
  const [jumps, J] = useState(0)
  const [won, win] = useState(false)
  const [hint, show] = useState('')
  const [focus, point] = useState('')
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
    const aim = clock
      ? hand === 'h'
        ? t('先看蓝色短针。整点时它指向几？', 'Look at the short blue hand. Which hour do you need?')
        : t(
            '小时对了，转动红色长针。看看短针也在慢慢走。',
            'The hour is right. Move the long red hand and watch the short hand move too.',
          )
      : jumps > b.b
        ? t('跳得太远了。回退几步，再数一数。', 'Too far. Step back and count the jumps.')
        : t(
            '不用从 1 开始。起点是 ' + b.a + '，再往右跳。',
            'Start at ' + b.a + ' instead of one. Jump to the right.',
          )
    const message = request ? task.hint : aim
    onHelp?.({ type: request ? 'hint' : 'retry', observation: message })
    show(message)
    speak(message, en)
  }
  function check() {
    if (clock ? hour !== b.h || minute !== b.m : jumps !== b.b) return guide(false)
    win(true)
    show(task.feedback)
    point('')
    speak(task.feedback, en)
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
        <h2>{line}</h2>
        <Voice compact className="speakSmall" t={t} en={en} line={line} prelude={prelude} auto />
      </div>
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
        <>
          <div className="jumpTrail">
            {Array.from({ length: Math.min(20 - b.a, b.b + 2) + 1 }, (_, i) => (
              <span key={i} className={jumps === i ? 'here' : i < jumps ? 'passed' : ''}>
                {b.a + i}
              </span>
            ))}
          </div>
          <div className="actions">
            <button className="secondary" disabled={won || jumps === 0} onClick={() => adjust(J, jumps - 1)}>
              {t('退一步', 'Step back')}
            </button>
            <button
              className="primary"
              disabled={won || jumps >= Math.min(20 - b.a, b.b + 2)}
              onClick={() => adjust(J, jumps + 1)}
            >
              {t('向前跳一步', 'Jump one')}
            </button>
          </div>
          <p>
            {t('从 ' + b.a + ' 出发，跳了 ' + jumps + ' 步。', 'From ' + b.a + ' · Jumps taken ' + jumps)}
          </p>
        </>
      )}
      <p role="status" className="labFeedback">
        {hint}
      </p>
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
