import { Button, Toggle } from './Controls'
import { ShareTutor } from './ShareTutor'
import { sharingIssue } from './learning'
import { initialPlates, practiceResult } from './practiceBoard'
import React, { useState, useEffect, useRef, useLayoutEffect } from 'react'
import {
  ArrowRight,
  ArrowCounterClockwise,
  Drop,
  Lightbulb,
  HandPointing,
  Play,
  Check,
  Plus,
  Minus,
  PaintBrush,
  CaretLeft,
  CaretRight,
} from '@phosphor-icons/react'
import { ShadowStage, ShadowEvidence } from './ShadowStage'
import { MoonGlobe, MoonRange, phases } from './Labs'
import { checkedBoard } from './shareReview'
import { Voice, useLessonFeedback } from './Voice'
import { stopSpeech } from './speech'
import { nextMove, fairRound, friendName, recipient, sharePrompt } from './coachSteps'
import { Picture } from './Commons'
import { words } from './materials'
import { blend, phaseType, place, changePaint } from './experimentRules'
import { artPath, portion, classifiers } from './discoveries'

const colors = {
  yellow: ['黄', 'Yellow', '#ffce39'],
  red: ['红', 'Red', '#e95443'],
  blue: ['蓝', 'Blue', '#4280c5'],
  purple: ['紫', 'Purple', '#9057ad'],
  orange: ['橙', 'Orange', '#f08429'],
  green: ['绿', 'Green', '#539859'],
}
function Palette({ value, change, t, task, move, help, locked }) {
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
          <Toggle
            key={id}
            disabled={locked || (task.fixedBlue && id === 'blue')}
            className={task.fixedBlue && id === 'blue' ? 'keptPaint' : move === id ? 'nudge' : ''}
            onClick={() => change(changePaint(value, id, task, help))}
            pressed={value.includes(id)}
          >
            <span style={{ background: colors[id][2] }}>{value.includes(id) && <Check weight="bold" />}</span>
            {label(id)}
          </Toggle>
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
export function Moon({
  value: submitted,
  change: update,
  t,
  task,
  move,
  help,
  locked,
  opening,
  explore = false,
}) {
  // A separate cursor lets the child explore without replacing the checked answer.
  const [cursor, inspect] = useState(null)
  const value = explore ? (cursor ?? submitted) : submitted
  const change = explore
    ? (v) => {
        stopSpeech()
        inspect(v)
      }
    : update
  const disabled = locked && !explore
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
        <Button
          className={'moonArrow' + (move === 'earlier' ? ' nudge' : '')}
          disabled={disabled}
          aria-label={t('往前看', 'Earlier')}
          onClick={older}
        >
          <CaretLeft weight="bold" />
        </Button>
        <div className={'lunarDisc' + (help || opening === 0 ? ' rim' : '')}>
          <MoonGlobe phase={value} label={label} />
        </div>
        <Button
          className={'moonArrow' + (move === 'later' ? ' nudge' : '')}
          disabled={disabled}
          aria-label={t('往后看', 'Later')}
          onClick={later}
        >
          <CaretRight weight="bold" />
        </Button>
      </div>
      <strong aria-live="polite">{explore ? t(...phases[value]) : label}</strong>
      <div className="moonTrack">
        <MoonRange
          value={value}
          change={change}
          t={t}
          label={t('转动月历', 'Move through the moon phases')}
          disabled={disabled}
          target={help && !explore ? task.target : null}
        />
      </div>
      {explore ? (
        <div className="exploreMoon">
          {t(
            '答对了，可以继续拖动月历。回顾时会保留刚才的月相。',
            'Keep exploring. Your checked phase stays in the recap.',
          )}
        </div>
      ) : (
        <p>{t('拖动月历，每一格隔几晚。', 'Slide to move a few nights at a time.')}</p>
      )}
    </div>
  )
}
function Beans({ value, change, t, move, locked }) {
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
              <Picture priority src={artPath('growth/' + stage)} alt={stages[stage]} />
              <Toggle
                disabled={locked}
                pressed={wet[i]}
                className={move === 'water-' + i ? 'nudge' : ''}
                onClick={() => change({ wet: wet.map((v, j) => (i === j ? !v : v)), day: 0 })}
              >
                <Drop weight={wet[i] ? 'fill' : 'regular'} />
                {i ? t('右', 'Right') : t('左', 'Left')} · {wet[i] ? t('湿', 'Damp') : t('干', 'Dry')}
              </Toggle>
            </div>
          )
        })}
      </div>
      <Button
        className={'timeJump' + (move === 'time' ? ' nudge' : '')}
        disabled={locked}
        onClick={() => change({ wet, day: (day + 1) % 4 })}
      >
        {day === 3 ? <ArrowCounterClockwise /> : <ArrowRight />}
        {day === 3 ? t('从头观察', 'Watch again') : t('过一段时间', 'Let time pass')}
      </Button>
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
// A single berry is one counter. A bunch would be ambiguous to count.
export function Grape({ className = '' }) {
  return (
    <svg className={'grapeDot ' + className} viewBox="0 0 32 32" width="1em" height="1em" aria-hidden="true">
      <path d="M15 11Q16 6 21 3" stroke="#546f37" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M16 9Q7 11 6 2Q15 1 16 9" fill="#648a36" />
      <circle cx="16" cy="19" r="11" fill="#9257b7" stroke="#582f80" strokeWidth="2" />
      <ellipse cx="12" cy="15" rx="3" ry="2.5" fill="#e5c9ef" />
    </svg>
  )
}
function Piece({ src, object }) {
  const [ready, loaded] = useState(false)
  const symbol =
    {
      rocket: '🚀',
      dinosaur: '🦕',
      cookie: '🍪',
      cake: '🍰',
      egg: '🥚',
      star: '⭐',
      apple: '🍎',
      orange: '🍊',
      strawberry: '🍓',
      banana: '🍌',
      flower: '🌸',
      leaf: '🍃',
    }[object] || '●'
  return (
    <span key={object} className="sharePiece" aria-hidden="true">
      {!ready && (object === 'grape' ? <Grape /> : symbol)}
      {src && (
        <img
          src={src}
          alt=""
          fetchPriority="high"
          hidden={!ready}
          onLoad={() => loaded(true)}
          onError={() => loaded(false)}
        />
      )}
    </span>
  )
}
function Share({ value, change, t, task, move, locked }) {
  const left = task.target - value.reduce((a, b) => a + b, 0)
  const src = words.find((w) => w.en === task.object)?.pic
  const pieces = (n) => Array.from({ length: n }, (_, i) => <Piece key={i} src={src} object={task.object} />)
  return (
    <div className="shareLab">
      <div className="looseFruit">
        {pieces(left)}
        <strong>{t('剩 ' + left + ' ' + (classifiers[task.object] || '个'), left + ' left')}</strong>
      </div>
      <div className={'plates plates' + value.length}>
        {value.map((n, i) => {
          const name = friendName(i, t, task)
          return (
            <div key={i}>
              <div className="animal">
                <Picture priority alt="" src={words[recipient(i, task)[2]].pic} />
                {name} · {n}
              </div>
              <Button
                disabled={locked || !left}
                aria-label={t('给' + name + '一个', 'Give one to ' + name)}
                className={'fruitPlate' + (move === 'give-' + i ? ' nudge' : '')}
                onClick={() => change(place(value, task.target, i, 1))}
              >
                {pieces(n)}
                {!locked && left > 0 && <Plus weight="bold" />}
              </Button>
              <Button
                disabled={locked || n <= (task.initialEach ?? 0)}
                className={'takeFruit' + (move === 'take-' + i ? ' nudge' : '')}
                aria-label={t('从' + name + '拿回一个', 'Take one from ' + name)}
                onClick={() => change(place(value, task.target, i, -1, task.initialEach))}
              >
                <Minus />
                {t('拿回一个', 'Take one back')}
              </Button>
            </div>
          )
        })}
      </div>
      {!locked && !move && (
        <p>
          {left > 0
            ? t('点盘子分给朋友。想好后点“看看结果”。', 'Tap a plate to give one. Check when you’re ready.')
            : t('都分完了。还可以拿回来重分。', 'All shared. You can still take one back.')}
        </p>
      )}
    </div>
  )
}

const labs = { moon: Moon, paint: Palette, seed: Beans, share: Share, shadow: ShadowStage }
export function Experiment({
  task,
  line,
  t,
  en,
  next,
  onHelp,
  onSolved,
  opening,
  prelude,
  onEvidence,
  onShareCheck,
  firstTool,
  resume,
  returnLabel,
}) {
  const speak = useLessonFeedback()
  const [value, set] = useState(
    () =>
      resume?.value ??
      {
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
        share: task.lab === 'share' ? initialPlates(task) : null,
        shadow: task.oneAway ? (task.target === 'big' ? 1 : 3) : 2,
      }[task.lab],
  )
  const [demo, preview] = useState(false)
  const [comparison, comparePaint] = useState(null)
  const [method, teach] = useState(null)
  const [response, reply] = useState('')
  const [help, nudge] = useState(false)
  const [won, win] = useState(false)
  const [misses, miss] = useState(resume?.misses ?? 0)
  const uneven = useRef(resume?.uneven ?? false)
  const Scene = labs[task.lab]
  const sharing = task.lab === 'share'
  const check = sharing && checkedBoard({ task, value }, en)
  const practice = check && practiceResult(task, en)
  const move = sharing ? fairRound(task, value, t) : nextMove(task, value, t)
  const controls = useRef(null)
  const back = useRef(null)
  const demonstrate = useRef(null)
  const board = useRef(null)
  const flight = useRef(null)
  useLayoutEffect(() => {
    const from = flight.current
    flight.current = null
    if (!from || !demo || task.lab !== 'share') return
    const target = board.current?.querySelector(from.target)
    if (!target?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const dest = target.getBoundingClientRect()
    const dx = from.x - dest.left - dest.width / 2,
      dy = from.y - dest.top - dest.height / 2
    const animation = target.animate(
      [
        { transform: 'translate(' + dx + 'px,' + dy + 'px)' },
        { transform: 'translate(' + dx * 0.46 + 'px,' + (dy * 0.46 - 26) + 'px) scale(1.15)' },
        { transform: 'none' },
      ],
      { duration: 730, easing: 'ease-in-out' },
    )
    return () => animation.cancel()
  }, [demo, task.lab])
  // Restore focus in the same commit as the real controls. A delayed callback
  // could otherwise steal the next arrow key from a slider.
  const returning = useRef(false)
  useLayoutEffect(() => {
    if (demo) back.current?.focus({ preventScroll: true })
    else if (returning.current) {
      returning.current = false
      const target = board.current?.querySelector('button.nudge:not(:disabled)')
      const control = target || demonstrate.current
      control?.focus({ preventScroll: true })
    }
  }, [demo])
  useEffect(() => {
    if (response) controls.current?.scrollIntoView({ block: 'nearest' })
  }, [response])
  function speakLine(s) {
    reply(s)
    speak(s, en)
  }
  function tryIt() {
    if (demo || won) return
    if (sharing) {
      const issue = sharingIssue(task, value)
      teach(issue)
      onShareCheck?.({
        issue,
        solved: !move,
        corrected: misses > 0 || uneven.current,
        assisted: help || !!task.initialEach,
      })
    }
    if (move) {
      if (task.lab === 'paint' && value.length === 2) comparePaint([...value])
      onHelp?.({ type: 'retry', observation: move.observation })
      miss(misses + 1)
      nudge(misses >= 1)
      speakLine(
        misses === 0
          ? sharing
            ? (new Set(value).size > 1
                ? t('还没有分得一样多。', 'The plates are not equal yet. ')
                : t(
                    '每盘一样多，但还能再分一轮。',
                    'The plates match, but another full round is possible. ',
                  )) + move.observation
            : move.observation || t('再看看，哪里和目标不一样？', 'Look again. What differs from the goal?')
          : misses === 1
            ? sharing
              ? sharePrompt(task, value, t, 2)
              : task.hint === move.label
                ? {
                    moon: t('比较亮面和暗面各占多少。', 'Compare the bright and dark parts.'),
                    paint: t('看看托盘里已经有哪种颜色。', 'Check the colors already in the tray.'),
                    seed: t('先看哪边湿，再观察时间。', 'Compare moisture first, then time.'),
                    shadow: t('看看小车和灯的距离。', 'Look at the distance between the car and the lamp.'),
                  }[task.lab]
                : task.hint
            : sharing
              ? sharePrompt(task, value, t, 3)
              : t('只做一步：', 'One move: ') + move.label,
      )
    } else {
      onSolved?.()
      win(true)
      nudge(false)
      if (practice) {
        reply(practice.detail)
        speak(practice.spoken, en)
      } else if (check) {
        reply(check.per + (en ? ', ' : '，') + check.left + (en ? '.' : '。'))
        speak(check.spoken, en)
      } else speakLine(task.feedback)
    }
  }
  function hint() {
    if (move) {
      if (sharing && firstTool && !method) teach(firstTool)
      onHelp?.({ type: 'hint' })
      nudge(true)
    }
    speakLine(
      sharing
        ? sharePrompt(task, value, t, move ? misses + 1 : 1)
        : move
          ? misses >= 2
            ? move.label
            : task.hint
          : t('已经准备好了，看看结果吧。', 'It looks ready. Check it now.'),
    )
  }
  function show() {
    if (!move) return
    onHelp?.({ type: 'demo' })
    if (sharing && move.key) {
      const [kind, index] = move.key.split('-')
      const plate =
        '.plates > div:nth-child(' + (Number(index) + 1) + ') .fruitPlate .sharePiece:last-of-type'
      const loose = '.looseFruit .sharePiece:last-of-type'
      const source = board.current?.querySelector(kind === 'take' ? plate : loose)?.getBoundingClientRect()
      if (source)
        flight.current = {
          x: source.left + source.width / 2,
          y: source.top + source.height / 2,
          target: kind === 'take' ? loose : plate,
        }
    }
    preview(true)
    speakLine(
      task.lab === 'share'
        ? move.label + ' ' + value.join(' · ') + ' → ' + move.value.join(' · ')
        : move.label,
    )
  }
  function handBack() {
    stopSpeech()
    returning.current = true
    preview(false)
    reply(t('换你来。', 'Your turn. ') + move.label)
  }
  return (
    <section ref={board} className={'fieldGame' + (won ? ' solved' : '') + (demo ? ' demoScene' : '')}>
      <div className="question">
        <h2>{line}</h2>
        <Voice compact className="speakSmall" en={en} t={t} line={line} prelude={prelude} auto />
      </div>
      {demo && (
        <div className="demoTitle">
          <Play weight="fill" />
          {sharing
            ? t('看一轮怎么平均分', 'Watch an equal round')
            : t('团团演一步 · 只看示范', 'Watch a demonstration')}
        </div>
      )}
      <Scene
        t={t}
        move={help && !demo ? move?.key : null}
        opening={opening}
        task={task}
        help={help}
        value={demo ? move.value : value}
        change={(v) => {
          // A completed, uneven split may be fixed before the first check.
          // Don't count the normal, temporary differences within a round.
          if (sharing && v.reduce((sum, n) => sum + n, 0) === task.target && new Set(v).size > 1)
            uneven.current = true
          set(v)
          reply('')
          stopSpeech()
        }}
        locked={won || demo}
        explore={won && task.lab === 'moon'}
      />
      {task.lab === 'paint' && comparison && !won && !demo && (
        <section className="shareTutor">
          <strong>{t('换个办法 · 留一滴，换一滴', 'Keep one drop, change one')}</strong>
          <p>
            {t(
              '刚才调出了' + colors[blend(comparison)][0] + '色。点一种留下，再加另一种试试。',
              'That made ' +
                colors[blend(comparison)][1].toLowerCase() +
                '. Pick one to keep, then add a different paint.',
            )}
          </p>
          <div className="stylePicks">
            {comparison.map((color) => (
              <Button
                key={color}
                disabled={task.fixedBlue && color !== 'blue'}
                onClick={() => {
                  set([color])
                  reply('')
                  stopSpeech()
                }}
              >
                <i className="paintDrop" style={{ background: colors[color][2] }} />
                {t('留' + colors[color][0] + '色', 'Keep ' + colors[color][1])}
              </Button>
            ))}
          </div>
        </section>
      )}
      {sharing && method && !won && !demo && (
        <ShareTutor
          t={t}
          task={task}
          values={value}
          method={misses ? sharingIssue(task, value) || method : method}
          change={(v) => {
            set(v)
            reply('')
            stopSpeech()
          }}
        />
      )}
      {misses >= 2 && !sharing && !won && move && !demo && (
        <div className="moveGuide">
          {misses >= 3
            ? t('跟着标记操作，或点“演一步”看示范。', 'Follow the highlighted control or choose Show me.')
            : move.observation}
        </div>
      )}
      <p className="labFeedback" role="status">
        {response}{' '}
        {won && check && (
          <span className="checkEquation">
            {practice?.equation ?? check.equation}
            <Voice t={t} en={en} line={practice?.spoken ?? check.spoken} compact className="speakSmall" />
          </span>
        )}
      </p>
      <div className="actions" ref={controls}>
        {demo ? (
          <Button variant="primary" ref={back} onClick={handBack}>
            <HandPointing weight="fill" />
            {t('我来试试', 'My turn')}
          </Button>
        ) : won ? (
          <Button
            variant="primary"
            onClick={() => {
              onEvidence?.({ task, value })
              next(false)
            }}
          >
            {returnLabel || t('继续', 'Continue')}
            <ArrowRight />
          </Button>
        ) : (
          <>
            {help && move ? (
              <Button variant="secondary" className="showMove" ref={demonstrate} onClick={show}>
                <Play weight="fill" />
                {t('演一步', 'Show me')}
              </Button>
            ) : (
              <Button variant="secondary" onClick={hint}>
                <Lightbulb />
                {t('提示', 'Hint')}
              </Button>
            )}
            <Button variant="primary" onClick={tryIt}>
              {t('看看结果', 'Check it')}
              <Check weight="bold" />
            </Button>
            <Button variant="link" onClick={() => next(true, { value, misses, uneven: uneven.current })}>
              {returnLabel || t('先跳过', 'Skip for now')}
            </Button>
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
export function Evidence({ task, value, t, second, hideAnswer = false }) {
  const { lab, target, object } = task
  const caption = t('看看刚才的发现', 'What we saw')
  if (lab === 'shadow') return <ShadowEvidence t={t} />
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
              <Picture
                priority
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
  const src = words.find((w) => w.en === object)?.pic
  const left = target % value.length
  return (
    <figure className="evidence shareLab">
      <div className="resultPlates">
        {value.map((n, i) => (
          <div key={i}>
            {Array.from({ length: n }, (_, j) => (
              <Piece key={j} src={src} object={object} />
            ))}
          </div>
        ))}
      </div>
      {left > 0 && (
        <div className="remainder">
          {Array.from({ length: left }, (_, i) => (
            <Piece key={i} src={src} object={object} />
          ))}
        </div>
      )}
      {!hideAnswer && (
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
      )}
    </figure>
  )
}
