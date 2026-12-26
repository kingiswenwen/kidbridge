import React, { useState, useEffect, useRef } from 'react'
import {
  ArrowRight,
  ArrowCounterClockwise,
  Drop,
  Lightbulb,
  Check,
  Plus,
  Minus,
  PaintBrush,
  CaretLeft,
  CaretRight,
} from '@phosphor-icons/react'
import { MoonGlobe } from './Labs'
import { Voice } from './Voice'
import { speak } from './speech'
import { words } from './materials'
import { blend, phaseType, place, sharesMatch, changePaint } from './experimentRules'
import { artPath, portion, classifiers } from './discoveries'

const colors = {
  yellow: ['黄', 'Yellow', '#ffce39'],
  red: ['红', 'Red', '#e95443'],
  blue: ['蓝', 'Blue', '#4280c5'],
  purple: ['紫', 'Purple', '#9057ad'],
  orange: ['橙', 'Orange', '#f08429'],
  green: ['绿', 'Green', '#539859'],
}
function Palette({ value, change, t, task, help, locked }) {
  const mix = blend(value)
  const label = (id) => t(colors[id][0] + '色', colors[id][1])
  return (
    <div className="inkLab">
      <div className="pigment" style={{ '--pigment': mix ? colors[mix][2] : '#fff9e7' }}>
        <PaintBrush weight="duotone" />
        <span>{mix ? label(mix) : t('调色盘', 'Paint tray')}</span>
      </div>
      <div className="colorSet">
        {['red', 'yellow', 'blue'].map((id) => (
          <button
            key={id}
            disabled={locked || (task.fixedBlue && id === 'blue')}
            className={
              task.fixedBlue && id === 'blue'
                ? 'keptPaint'
                : help && goalPaint(task.target).includes(id)
                  ? 'nudge'
                  : ''
            }
            onClick={() => change(changePaint(value, id, task, help))}
            aria-pressed={value.includes(id)}
          >
            <span style={{ background: colors[id][2] }}>{value.includes(id) && <Check weight="bold" />}</span>
            {label(id)}
          </button>
        ))}
      </div>
      <p>
        {task.fixedBlue
          ? t('蓝色留在盘里，点红色或黄色试一试。', 'Blue stays in the tray. Try red or yellow.')
          : value.length === 2
            ? t('点一下选过的颜色，可以把它拿走。', 'Tap a chosen color to remove it.')
            : t('选两种颜料，看看会变成什么颜色。', 'Pick two paints to mix them.')}
      </p>
    </div>
  )
}
function goalPaint(target) {
  return { green: ['yellow', 'blue'], purple: ['red', 'blue'], orange: ['yellow', 'red'] }[target]
}
function Moon({ value, change, t, task, help, locked, opening }) {
  const phase = phaseType(value)
  const label = {
    new: t('几乎看不见', 'New moon'),
    crescent: t('细细的弯月', 'Crescent'),
    half: t('一半亮', 'Half lit'),
    gibbous: t('亮了大半', 'Gibbous'),
    full: t('圆圆的满月', 'Full moon'),
  }[phase]
  const older = () => change((value + 7) % 8),
    later = () => change((value + 1) % 8)
  return (
    <div className="nightLab">
      <div className="orbitRow">
        <button className="moonArrow" disabled={locked} aria-label={t('往前看', 'Earlier')} onClick={older}>
          <CaretLeft weight="bold" />
        </button>
        <div className={'lunarDisc' + (help || opening === 0 ? ' rim' : '')}>
          <MoonGlobe phase={value} label={label} />
        </div>
        <button className="moonArrow" disabled={locked} aria-label={t('往后看', 'Later')} onClick={later}>
          <CaretRight weight="bold" />
        </button>
      </div>
      <strong>{label}</strong>
      <div className="moonTrack">
        <input
          type="range"
          min={0}
          max={7}
          step={1}
          disabled={locked}
          value={value}
          onChange={(e) => change(Number(e.target.value))}
          aria-valuetext={label}
          aria-label={t('转动月历', 'Move through the moon phases')}
        />
        <div aria-hidden>
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} className={help && phaseType(i) === task.target ? 'nudge' : ''} />
          ))}
        </div>
      </div>
      <p>{t('拖动月历，每一格隔几晚。', 'Slide to move a few nights at a time.')}</p>
    </div>
  )
}
function Beans({ value, change, t, task, help, locked }) {
  const { wet, day } = value
  const stages = [
    t('干豆子', 'Dry bean'),
    t('豆子变胖', 'Bean swells'),
    t('长出小根', 'Root emerges'),
    t('长出叶子', 'Leaves open'),
  ]
  return (
    <div className="beanLab">
      <div className="beanTray">
        {['left', 'right'].map((id, i) => {
          const stage = wet[i] ? day : 0
          return (
            <div key={id}>
              <img src={artPath('growth/' + stage)} alt={stages[stage]} />
              <button
                disabled={locked}
                aria-pressed={wet[i]}
                className={help && wet[i] !== (id === task.target) ? 'nudge' : ''}
                onClick={() => change({ wet: wet.map((v, j) => (i === j ? !v : v)), day: 0 })}
              >
                <Drop weight={wet[i] ? 'fill' : 'regular'} />
                {i ? t('右', 'Right') : t('左', 'Left')} · {wet[i] ? t('湿', 'Damp') : t('干', 'Dry')}
              </button>
            </div>
          )
        })}
      </div>
      <button className="timeJump" disabled={locked} onClick={() => change({ wet, day: (day + 1) % 4 })}>
        {day === 3 ? <ArrowCounterClockwise /> : <ArrowRight />}
        {day === 3 ? t('从头观察', 'Watch again') : t('过一段时间', 'Let time pass')}
      </button>
      <p>
        {day && wet.some(Boolean)
          ? stages[day]
          : t(
              '点水滴调干湿。空气和温度都合适。',
              'Tap a drop to change the moisture. Both beans have air and warmth.',
            )}
      </p>
    </div>
  )
}
function Share({ value, change, t, task, help, locked }) {
  const left = task.target - value.reduce((a, b) => a + b, 0)
  const src = words.find((w) => w.en === task.object).pic
  const pieces = (n) => Array.from({ length: n }, (_, i) => <img key={i} alt="" src={src} />)
  return (
    <div className="shareLab">
      <div className="looseFruit">
        {pieces(left)}
        <strong>{t('剩 ' + left + ' ' + (classifiers[task.object] || '个'), left + ' left')}</strong>
      </div>
      <div className={'plates plates' + value.length}>
        {value.map((n, i) => {
          const name = [t('团团', 'Tuantuan'), t('小猫', 'Kitten'), t('小鸭', 'Duck'), t('小牛', 'Calf')][i]
          return (
            <div key={i}>
              <div className="animal">
                <img alt="" src={words[[6, 4, 15, 30][i]].pic} />
                {name} · {n}
              </div>
              <button
                disabled={locked || !left}
                aria-label={t('给' + name + '一个', 'Give one to ' + name)}
                className={
                  'fruitPlate' +
                  (help && n < Math.floor(task.target / value.length) && n === Math.min(...value)
                    ? ' nudge'
                    : '')
                }
                onClick={() => change(place(value, task.target, i, 1))}
              >
                {pieces(n)}
                {left > 0 && <Plus weight="bold" />}
              </button>
              <button
                disabled={locked || !n}
                className="takeFruit"
                aria-label={t('从' + name + '拿回一个', 'Take one from ' + name)}
                onClick={() => change(place(value, task.target, i, -1))}
              >
                <Minus />
                {t('拿回一个', 'Take one back')}
              </button>
            </div>
          )
        })}
      </div>
      <p>{t('点盘子分给朋友。每次放一个。', 'Tap a plate to give one at a time.')}</p>
    </div>
  )
}

const labs = { moon: Moon, paint: Palette, seed: Beans, share: Share }
function check(task, v, t) {
  const { target } = task
  switch (task.lab) {
    case 'moon':
      return phaseType(v) === target
        ? ''
        : t(
            '亮面的形状还不一样，往旁边再拨一格。',
            'The light has a different shape. Move one step and look again.',
          )
    case 'paint': {
      const color = blend(v)
      if (color === target) return ''
      if (v.length === 1) return t('再选一种不同的颜料。', 'Add one more color.')
      if (!v.length) return t('选两种不同的颜料。', 'Choose two different paints.')
      const keep = goalPaint(target).find((id) => v.includes(id))
      return t(
        '调出了' + colors[color][0] + '色。留住' + colors[keep][0] + '色，换掉另一种试试。',
        'You made ' +
          colors[color][1].toLowerCase() +
          '. Keep ' +
          colors[keep][1].toLowerCase() +
          ' and change the other color.',
      )
    }
    case 'seed':
      if (v.wet[0] === v.wet[1])
        return t('两边一样啦！只改变一边，才好比较。', 'Both are the same! Change just one side to compare.')
      if (v.wet[0] !== (target === 'left')) return t('左右换一换，再看看。', 'Swap the damp and dry sides.')
      return v.day < 2
        ? t('小根还没冒出来。让时间再走一走。', 'No root yet. Let a little more time pass.')
        : ''
    case 'share': {
      if (sharesMatch(v, target)) return ''
      const max = Math.max(...v),
        min = Math.min(...v)
      if (v.length > 2) {
        if (min === max)
          return t(
            '大家一样多了，还够再分一轮！',
            'The plates match. We can still give each friend one more!',
          )
        const full = [t('团团', 'Tuantuan'), t('小猫', 'Kitten'), t('小鸭', 'Duck'), t('小牛', 'Calf')][
          v.indexOf(max)
        ]
        const empty = [t('团团', 'Tuantuan'), t('小猫', 'Kitten'), t('小鸭', 'Duck'), t('小牛', 'Calf')][
          v.indexOf(min)
        ]
        return t(
          full + '有 ' + max + ' 个，' + empty + '有 ' + min + ' 个。怎么让他们一样多？',
          full + ' has ' + max + ' and ' + empty + ' has ' + min + '. How can we make them equal?',
        )
      }
      const diff = v[0] - v[1]
      if (!diff)
        return t(
          '两边一样多了，还有一对可以分！',
          'Both plates match. There is at least one more pair to give out!',
        )
      const side = diff > 0 ? t('左边', 'left') : t('右边', 'right')
      return t(
        side + '多了 ' + Math.abs(diff) + ' 个。怎样让两个盘子一样多？',
        'The ' + side + ' has ' + Math.abs(diff) + ' more. Can you make the two plates match?',
      )
    }
  }
}
export function Experiment({ task, line, t, en, next, onHelp, opening, prelude, onEvidence, returnLabel }) {
  const [value, set] = useState(
    () =>
      ({
        moon: task.target === 'full' ? 1 : 4,
        paint: task.fixedBlue
          ? ['blue']
          : opening === 0
            ? ['yellow']
            : opening === 1
              ? ['red']
              : task.target === 'purple'
                ? ['blue']
                : [],
        seed: { day: 0, wet: [false, false] },
        share: Array(task.shares || 2).fill(0),
      })[task.lab],
  )
  const [response, reply] = useState('')
  const [help, nudge] = useState(false)
  const [won, win] = useState(false)
  const Scene = labs[task.lab]
  const controls = useRef(null)
  useEffect(() => {
    if (response) controls.current?.scrollIntoView({ block: 'nearest' })
  }, [response])
  function speakLine(s) {
    reply(s)
    speak(s, en)
  }
  function tryIt() {
    const notice = check(task, value, t)
    if (notice) {
      onHelp?.()
      nudge(true)
      speakLine(notice)
    } else {
      onEvidence?.({ task, value })
      win(true)
      nudge(false)
      speakLine(task.feedback)
    }
  }
  return (
    <section className={won ? 'fieldGame solved' : 'fieldGame'}>
      <div className="question">
        <h2>{line}</h2>
        <Voice compact className="speakSmall" en={en} t={t} line={line} prelude={prelude} auto />
      </div>
      <Scene
        t={t}
        opening={opening}
        task={task}
        help={help}
        value={value}
        change={(v) => {
          set(v)
          reply('')
        }}
        locked={won}
      />
      <p className="labFeedback" role="status">
        {response}
      </p>
      <div className="actions" ref={controls}>
        {won ? (
          <button className="primary" onClick={() => next(false)}>
            {returnLabel || t('继续', 'Continue')}
            <ArrowRight />
          </button>
        ) : (
          <>
            <button
              className="secondary"
              onClick={() => {
                onHelp?.()
                nudge(true)
                speakLine(task.hint)
              }}
            >
              <Lightbulb />
              {t('提示', 'Hint')}
            </button>
            <button className="primary" onClick={tryIt}>
              {t('看看结果', 'Check it')}
              <Check weight="bold" />
            </button>
            <button className="link" onClick={() => next(true)}>
              {returnLabel || t('先跳过', 'Skip for now')}
            </button>
          </>
        )}
      </div>
    </section>
  )
}

export function Swatches({ paints }) {
  if (
    !Array.isArray(paints) ||
    paints.length !== 2 ||
    !paints.every((id) => typeof id === 'string' && Object.hasOwn(colors, id))
  )
    return null
  return (
    <span className="paintDrops" aria-hidden>
      {paints.map((id, i) => (
        <i key={i} style={{ backgroundColor: colors[id][2] }} />
      ))}
    </span>
  )
}

// Render only the completed observation. No control or answer log is carried out of the lesson.
export function Evidence({ task, value, t, second }) {
  const { lab, target, object } = task
  const caption = t('看看刚才的发现', 'What we saw')
  if (lab === 'moon') {
    const other =
      second?.task.lab === 'moon' && second.task.target !== target ? second.value : target === 'full' ? 1 : 4
    return (
      <div className="evidence nightLab phasePair">
        {[value, other].map((v) => {
          const phase = phaseType(v)
          const label = t(
            { half: '半月', full: '满月', crescent: '弯月' }[phase],
            { half: 'Half moon', full: 'Full moon', crescent: 'Crescent' }[phase],
          )
          return (
            <figure key={v}>
              <div className="lunarDisc rim">
                <MoonGlobe phase={v} label={label} />
              </div>
              <figcaption>{label}</figcaption>
            </figure>
          )
        })}
      </div>
    )
  }
  if (lab === 'paint')
    return (
      <figure className="evidence inkLab">
        <div className="mixRecipe">
          <Swatches paints={value} />
          <ArrowRight />
          <i style={{ backgroundColor: colors[target][2] }} />
        </div>
        <figcaption>
          {[...value, target].map((id, i) => (
            <React.Fragment key={id}>
              {i === 2 ? ' = ' : i ? ' + ' : ''}
              {t(colors[id][0] + '色', colors[id][1])}
            </React.Fragment>
          ))}
        </figcaption>
      </figure>
    )
  if (lab === 'seed')
    return (
      <figure className="evidence beanLab">
        <div className="beanTray">
          {value.wet.map((wet, i) => (
            <div key={i}>
              <img
                src={artPath('growth/' + (wet ? value.day : 0))}
                alt={wet ? t('发芽了', 'Sprouted') : t('没发芽', 'No sprout')}
              />
              {wet ? t('湿', 'Damp') : t('干', 'Dry')}
            </div>
          ))}
        </div>
        <figcaption>{caption}</figcaption>
      </figure>
    )
  const src = words.find((w) => w.en === object).pic
  const left = target % value.length
  return (
    <figure className="evidence shareLab">
      <div className="resultPlates">
        {value.map((n, i) => (
          <div key={i}>
            {Array.from({ length: n }, (_, j) => (
              <img key={j} src={src} alt="" />
            ))}
          </div>
        ))}
      </div>
      {left > 0 && (
        <div className="remainder">
          {Array.from({ length: left }, (_, i) => (
            <img key={i} src={src} alt="" />
          ))}
        </div>
      )}
      <figcaption>
        {t(
          value.length +
            ' 个盘子，每盘 ' +
            portion(value[0], object, false) +
            '，剩 ' +
            left +
            ' ' +
            (classifiers[object] || '个') +
            '。',
          value.length + ' plates, ' + portion(value[0], object, true) + ' each, ' + left + ' left.',
        )}
      </figcaption>
    </figure>
  )
}
