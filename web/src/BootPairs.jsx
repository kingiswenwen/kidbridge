import { Button, Radio, RadioGroup } from './Controls'
import React, { useState } from 'react'
import {
  ArrowRight,
  ArrowCounterClockwise,
  CheckCircle,
  Cloud,
  Sun,
  Star,
  Heart,
  Leaf,
} from '@phosphor-icons/react'
import { bootRound } from './gameRules'
import { speak, stopSpeech } from './speech'
import { Voice } from './Voice'

const styles = [
  ['黄色太阳', 'Yellow sun', '#ffbf2d', '#b56918', Sun],
  ['蓝色云朵', 'Blue cloud', '#5daed7', '#286581', Cloud],
  ['红色爱心', 'Red heart', '#ea7755', '#a14032', Heart],
  ['绿色树叶', 'Green leaf', '#7bb782', '#357149', Leaf],
  ['紫色星星', 'Purple star', '#ae91cb', '#765097', Star],
]
function Boot({ kind, right = false }) {
  const [, , color, shadow, Symbol] = styles[kind]
  return (
    <span className={'rubberBoot' + (right ? ' rightBoot' : '')} aria-hidden="true">
      <svg viewBox="0 0 108 115">
        <ellipse cx="54" cy="105" rx="45" ry="6" fill="#573b2326" />
        <path
          d="M10 89 Q10 76 23 72 L42 65 Q49 63 48 53 L43 13 L93 13 L89 62 L94 87 Q89 98 67 97 H29 Q10 97 10 89Z"
          fill={color}
          stroke={shadow}
          strokeWidth="2.5"
        />
        <path d="M85 17 L79 61 Q78 77 86 91 H94 L89 62 L92 16" fill={shadow} opacity=".33" />
        <rect x="40" y="7" width="56" height="14" rx="5" stroke={shadow} strokeWidth="2" fill={color} />
        <path
          d="M47 12 H85 M53 27 L55 53 M41 72 Q28 75 23 81"
          fill="none"
          stroke="#fffce7"
          strokeWidth="5"
          strokeLinecap="round"
          opacity=".55"
        />
        <path
          d="M9 88 Q10 98 30 98 H93 L92 105 H69 L65 102 H29 Q6 102 9 88Z"
          fill={shadow}
          stroke={shadow}
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>
      <Symbol weight="fill" />
    </span>
  )
}

export function BootPairs({ ctx, turn, older, next }) {
  const { en, t } = ctx
  const [round] = useState(() => bootRound(older, turn))
  const [step, advance] = useState(0)
  const [attempt, mark] = useState(null)
  const [won, finish] = useState(false)
  const counting = step === round.left.length
  const current = round.left[step]
  const desc = (id) => t(styles[id][0], styles[id][1])
  const line = counting
    ? t('数一数，这里一共有几只雨靴？', 'How many boots are there altogether?')
    : t('找一只颜色和图案都一样的雨靴。', 'Find a boot with the same color and picture.')
  const complete = t(
    round.left.length + ' 双雨靴，一共有 ' + round.total + ' 只！',
    round.left.length + (round.left.length === 1 ? ' pair makes ' : ' pairs make ') + round.total + ' boots!',
  )
  const [misses, miss] = useState(0)
  const clueAt = (level) =>
    level === 1
      ? t('从左到右，慢慢看一遍。', 'Look slowly from left to right.')
      : level === 2
        ? counting
          ? '●●  '.repeat(round.left.length)
          : t('先比颜色，再比图案。', 'Compare colors, then marks.')
        : counting
          ? complete
          : detail
  const detail = counting
    ? t('每双有两只。把左脚和右脚都数进去。', 'Count both boots in each pair.')
    : t(
        '看看标记，再找一只' + desc(current) + '雨靴。',
        'Look for another boot with the ' + desc(current).toLowerCase() + '.',
      )
  function match(id) {
    if (counting || won) return
    if (id !== current) {
      mark(id)
      miss(misses + 1)
      speak(clueAt(misses + 1), en)
      return
    }
    mark(null)
    miss(0)
    advance(step + 1)
    speak(t('配成一双了！', 'A pair!'), en)
  }
  function count(n) {
    if (won) return
    if (n !== round.total) {
      mark(n)
      miss(misses + 1)
      speak(clueAt(misses + 1), en)
      return
    }
    finish(true)
    mark(null)
    speak(complete, en)
  }
  function reset() {
    stopSpeech()
    miss(0)
    advance(0)
    mark(null)
    finish(false)
  }
  return (
    <section className="bootGame">
      <div className="bootHeading">
        <h2>{line}</h2>
        <Voice t={t} en={en} line={line} label={t('听题', 'Listen')} />
      </div>
      <div className={'bootRack' + (round.left.length > 2 ? ' manyPairs' : '')}>
        {round.left.map((id, i) => (
          <div
            key={id}
            className={'bootPair' + (step === i ? ' openPair' : '')}
            aria-label={desc(id)}
            role="group"
          >
            <Boot kind={id} />
            {i < step ? (
              <Boot kind={id} right />
            ) : (
              <span className="missingBoot">{i === step ? '?' : '·'}</span>
            )}
          </div>
        ))}
      </div>
      {!counting ? (
        <RadioGroup graded className="bootChoices" aria-label={line}>
          {round.choices[step].map((id) => (
            <Radio
              checked={attempt === id}
              key={id}
              aria-label={desc(id)}
              className={attempt === id ? 'needsTry' : ''}
              onClick={() => match(id)}
            >
              <Boot kind={id} right />
            </Radio>
          ))}
        </RadioGroup>
      ) : (
        <RadioGroup graded className="options" aria-label={line}>
          {round.answers.map((n) => (
            <Radio
              checked={won ? n === round.total : attempt === n}
              key={n}
              className={won && n === round.total ? 'selected' : attempt === n ? 'needsTry' : ''}
              disabled={won}
              onClick={() => count(n)}
            >
              {n}
            </Radio>
          ))}
        </RadioGroup>
      )}
      <p role="status" className={attempt !== null ? 'tryAgain' : 'pairHelp'}>
        {won ? (
          <>
            <CheckCircle weight="fill" />
            {complete}
          </>
        ) : attempt !== null ? (
          clueAt(misses)
        ) : counting ? (
          t('一双有左脚和右脚。', 'Every pair has a left and a right boot.')
        ) : (
          t('把下面的雨靴放到问号处。', 'Tap a boot to fill the question mark.')
        )}
      </p>
      <div className="actions">
        <Button variant="link" onClick={reset}>
          <ArrowCounterClockwise />
          {t('重新配对', 'Reset')}
        </Button>
        {won && (
          <Button variant="primary" onClick={next}>
            {t('再来一组', 'Play again')}
            <ArrowRight />
          </Button>
        )}
      </div>
    </section>
  )
}
