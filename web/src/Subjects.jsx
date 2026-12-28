import { Button, Radio, RadioGroup, Slider, Toggle } from './Controls'
import { warmArt } from './artPreviews'
import { visit } from './activityLog'
import { phoneticClip } from './speech'
import { Voice, SpeechNotice, useReadTap } from './Voice'
import { stopSpeech, snapshot } from './speech'
import { Listening } from './ListenGame'
import { Picture as ArtImage, AgePick, Favorite, Meta } from './Commons'
import { GuideGroup } from './GuideCards'
import { SubjectCards } from './Commons'
import { olderBand, descriptions } from './guide'
import Lab, { RelatedBook } from './Labs'
import { BootPairs } from './BootPairs'
import { sequences } from './materials'
import { featured } from './pictureBooks'
import { shuffled, cardPage } from './gameRules'
import { Play as PlayTask } from './Play'
import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  SpeakerHigh,
  Lightbulb,
  ArrowClockwise,
  Trophy,
  Star,
  Check,
  Play,
  Pause,
  Sun,
  Planet,
  Gear,
} from '@phosphor-icons/react'
import {
  subjects,
  words,
  catalogs,
  slides,
  groups,
  tones,
  initials,
  vowels,
  roundFor,
  mathFeedback,
  choices,
} from './materials'
import { speak } from './lessons'

function Picture({ id, alt = '' }) {
  return <ArtImage className="pic" src={words[id].pic} alt={alt} priority />
}
function PatternItem({ id, t }) {
  const word = words[id]
  return (
    <span className="patternItem">
      <Picture id={id} />
      <span>{t(word.zh, word.en)}</span>
    </span>
  )
}
function Listen({ ctx, line, en = ctx.en, controlId }) {
  return <Voice controlId={controlId} t={ctx.t} line={line} en={en} label={ctx.t('听一听', 'Listen')} />
}
function Answer({ ctx, state, restart, next, explanation }) {
  const { t } = ctx
  return (
    <div
      className={state === true ? 'answerline success' : state ? 'answerline tryAgain' : 'answerline'}
      aria-live="polite"
    >
      {state === true ? (
        <>
          <strong>
            <Check />
            {explanation || t('做到了！', 'You did it!')}
          </strong>
          <Button variant="primary" onClick={next}>
            {t('再来一个', 'Next one')}
            <ArrowRight />
          </Button>
        </>
      ) : state ? (
        <>
          <Lightbulb />
          {state}
        </>
      ) : null}
      {restart && (
        <Button variant="link" onClick={restart}>
          <ArrowClockwise />
          {t('重新摆', 'Reset')}
        </Button>
      )}
    </div>
  )
}
function MathRound({ ctx, mode, older, turn, next, start }) {
  const { t, en } = ctx
  const [moved, setMoved] = useState([])
  const [state, set] = useState('')
  const [{ a, b, answer, row, buttons }] = useState(() => {
    const round = roundFor(mode, turn + start, older)
    return {
      ...round,
      buttons: shuffled(mode === 'pattern' ? [0, 1] : choices(round.answer, turn, older ? 10 : 5)),
    }
  })
  const [icon] = useState(
    () => shuffled(mode === 'split' ? [0, 1, 2, 3] : [0, 3, 7, 15, 9, 10, 17, 22, 24, 26, 29, 31])[0],
  )
  const [patternIcons] = useState(() => shuffled([0, 1, 5, 8, 10, 11, 21, 22, 23, 25]).slice(0, 2))
  const [misses, miss] = useState(0)
  const [picked, choose] = useState(null)
  const names = {
    count: t('数一数，一共有几个？', 'How many are there?'),
    plus: t('两组放一起，一共有几个？', 'How many in both groups?'),
    minus: t('拿走 ' + b + ' 个，还剩几个？', 'Take away ' + b + '. How many are left?'),
    split: t('给右边分 ' + b + ' 个，左边还剩几个？', 'Give ' + b + ' to the right. How many are left?'),
    neighbor: t('谁排在 ' + a + ' 的后面？', 'Which number comes after ' + a + '?'),
    pattern: t('按规律，下一个是什么？', 'What comes next in the pattern?'),
    compare: t('点一点数量更多的那组。', 'Tap the group with more items.'),
  }
  const action = ['split', 'minus'].includes(mode)
  const correctText = mathFeedback(mode, { a, b, answer }, patternIcons, t)
  function pick(n) {
    if (state === true) return
    choose(n)
    const ok = answer === n
    if (!ok) miss(misses + 1)
    const example =
      mode === 'pattern'
        ? t(words[patternIcons[answer]].zh, words[patternIcons[answer]].en)
        : mode === 'compare'
          ? answer
            ? t('右边', 'right')
            : t('左边', 'left')
          : answer
    const msg = ok
      ? correctText
      : misses >= 2
        ? t('一起试试选' + example + '，再说说为什么。', 'Try ' + example + '. Can you explain why?')
        : misses === 1
          ? mode === 'pattern'
            ? t('看到 A 就拍手，看到 B 就跺脚，再接着试。', 'Clap for A and stomp for B.')
            : {
                count: t(
                  '找最后一个点过的图，读出它身上的数字。',
                  'Find the last picture you tapped and read its number.',
                ),
                compare: t(
                  '把两组一一配对，哪一组还有多的？',
                  'Pair the two groups. Which group still has extras?',
                ),
                plus: t(
                  '从 ' + a + ' 接着往后数 ' + b + ' 次。',
                  'Start at ' + a + ' and count on ' + b + ' times.',
                ),
                minus: t(
                  '伸出 ' + a + ' 根手指，收起 ' + b + ' 根，数还伸着的。',
                  'Show ' + a + ' fingers, fold ' + b + ' down and count the rest.',
                ),
                split: t(
                  '把右边的 ' + b + ' 个遮住，只数左边。',
                  'Cover the ' + b + ' on the right. Count the left side.',
                ),
                neighbor: t(
                  '指着 ' + a + '，沿数列向右走一格。',
                  'Point to ' + a + ' and move one place to the right.',
                ),
              }[mode]
          : mode === 'pattern'
            ? t('先找一找重复的小组。', 'Look for a repeating group.')
            : mode === 'compare'
              ? t('两边各数一次试试。', 'Count both groups again.')
              : mode === 'neighbor'
                ? t('往后数一个数。', 'Count one more.')
                : t('从左边开始，慢慢数。', 'Start at the left. Count slowly.')
    set(ok || msg)
    speak(msg, en)
  }
  const pile = (n, interactive = false) =>
    Array.from({ length: n }, (_, i) =>
      interactive ? (
        <Toggle
          key={i}
          aria-label={t('第 ' + (i + 1) + ' 个', 'Item ' + (i + 1))}
          className={moved.includes(i) ? 'marked' : ''}
          pressed={moved.includes(i)}
          disabled={state === true || moved.includes(i) || (action && moved.length >= b)}
          onClick={() => {
            setMoved((current) => (current.includes(i) ? current : [...current, i]))
            speak(String(moved.length + 1), en)
          }}
        >
          <Picture id={icon} />
          {!action && moved.includes(i) && <span className="ordinal">{moved.indexOf(i) + 1}</span>}
        </Toggle>
      ) : (
        <Picture key={i} id={icon} alt={t(words[icon].zh, words[icon].en)} />
      ),
    )
  return (
    <div className="workbench">
      <div className="spread">
        <h2>{names[mode]}</h2>
        <Listen ctx={ctx} line={names[mode]} />
      </div>
      {misses >= 2 && state !== true && (
        <div className="moveGuide">
          {mode === 'pattern'
            ? patternIcons
                .map((id, i) => (i ? 'B' : 'A') + ' = ' + t(words[id].zh, words[id].en))
                .join(' · ') +
              ' / ' +
              row.map((x) => (x ? 'B' : 'A')).join(' ') +
              ' ?'
            : mode === 'neighbor'
              ? a + ' + 1 = ?'
              : mode === 'count'
                ? '● '.repeat(answer)
                : '●'.repeat(a) +
                  (mode === 'compare' ? ' | ' : mode === 'plus' ? ' + ' : ' − ') +
                  '●'.repeat(b)}
        </div>
      )}
      {mode === 'compare' ? (
        <RadioGroup graded className="trays" aria-label={names[mode]}>
          {[a, b].map((amount, i) => (
            <Radio
              checked={picked === i}
              key={i}
              aria-label={
                t(i ? '右边' : '左边', i ? 'Right' : 'Left') +
                ' · ' +
                Array(amount).fill(t(words[icon].zh, words[icon].en)).join(t('、', ', '))
              }
              className={'tray ' + (picked === i ? (state === true ? 'selected' : 'needsTry') : '')}
              disabled={state === true}
              onClick={() => pick(i)}
            >
              {pile(amount)}
            </Radio>
          ))}
        </RadioGroup>
      ) : mode === 'pattern' ? (
        <div className="tray sequence">
          {row.map((x, i) => (
            <PatternItem key={i} id={patternIcons[x]} t={t} />
          ))}
          {state === true ? (
            <Picture
              id={patternIcons[answer]}
              alt={t(words[patternIcons[answer]].zh, words[patternIcons[answer]].en)}
            />
          ) : (
            <b>?</b>
          )}
        </div>
      ) : mode === 'neighbor' ? (
        <div className="tray numbers">
          <b>{a - 1}</b>
          <b>{a}</b>
          <b>{state === true ? answer : '?'}</b>
        </div>
      ) : mode === 'plus' ? (
        <div className="trays">
          <div className="tray">{pile(a)}</div>
          <b>+</b>
          <div className="tray">{pile(b)}</div>
        </div>
      ) : action ? (
        <>
          <div className="trays">
            <div className="tray give">{pile(a, true)}</div>
            <div className="tray">
              {pile(moved.length)}
              <span>
                {moved.length} / {b}
              </span>
            </div>
          </div>
          <p className="mathPrompt" role="status">
            {moved.length === b
              ? t('现在，左边还剩几个？', 'Now count what is left.')
              : t(
                  '还要移 ' + (b - moved.length) + ' 个，点左边的图。',
                  'Move ' + (b - moved.length) + ' more from the left.',
                )}
          </p>
        </>
      ) : (
        <div className="tray">{pile(answer, true)}</div>
      )}
      {mode === 'count' && (
        <p className="mathPrompt" role="status">
          {moved.length !== answer
            ? t('先把每一个都点一遍，再选数字。', 'Tap each one first, then pick a number.')
            : t('点完啦！选出它们的总数。', 'Now choose the total.')}
        </p>
      )}
      {mode !== 'compare' && (
        <RadioGroup graded className="options" aria-label={names[mode]}>
          {buttons.map((v) => (
            <Radio
              checked={picked === v}
              key={v}
              aria-label={
                mode === 'pattern' ? t(words[patternIcons[v]].zh, words[patternIcons[v]].en) : undefined
              }
              className={state === true && v === answer ? 'selected' : picked === v ? 'needsTry' : ''}
              disabled={
                state === true ||
                (action && moved.length !== b) ||
                (mode === 'count' && moved.length !== answer)
              }
              onClick={() => pick(v)}
            >
              {mode === 'pattern' ? <PatternItem id={patternIcons[v]} t={t} /> : v}
            </Radio>
          ))}
        </RadioGroup>
      )}
      <Answer
        ctx={ctx}
        explanation={correctText}
        state={state}
        next={next}
        restart={
          (action || mode === 'count') && state !== true
            ? () => {
                setMoved([])
                choose(null)
                miss(0)
                set('')
              }
            : null
        }
      />
    </div>
  )
}
function Pages({ ctx, items, render, theme }) {
  const { t } = ctx
  const [{ index: i, mode }, dispatch] = React.useReducer(
    (state, event) => cardPage(state, event, items.length, !!theme),
    { index: 0, mode: 'cards' },
  )
  const heading = React.useRef(null)
  const card = React.useRef(null)
  const last = i === items.length - 1
  const nextPic = mode === 'cards' ? items[i + 1]?.pic : null
  function move(type, index) {
    stopSpeech()
    dispatch({ type, index })
  }
  useEffect(() => {
    if (nextPic) warmArt(nextPic)
  }, [nextPic])
  useEffect(() => stopSpeech, [])
  const previousMode = React.useRef(mode)
  React.useLayoutEffect(() => {
    if (previousMode.current === mode) return
    previousMode.current = mode
    const focus = mode === 'complete' ? heading.current : card.current
    focus?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [mode])
  if (mode === 'complete')
    return (
      <section className="wordFinish" aria-labelledby="setComplete">
        <div className="wordAward" aria-hidden="true">
          <Star weight="fill" />
          <Trophy weight="duotone" />
          <Star weight="fill" />
        </div>
        <h2 id="setComplete" ref={heading} tabIndex={-1}>
          {t('太棒了，这一组完成啦！', 'Great job! Set complete!')}
        </h2>
        <p className="wordProgress">
          {theme}{' '}
          <span>
            {items.length} / {items.length}
          </span>
        </p>
        <p className="reviewNote">{t('点一张图，复习这个单词。', 'Pick a picture to review the word.')}</p>
        <div className="wordRecap">
          {items.map((w, index) => (
            <Button key={w.id} onClick={() => move('review', index)}>
              <Picture id={w.id} alt="" />
              <span lang="en">{w.en}</span>
              {!ctx.en && <small>{w.zh}</small>}
            </Button>
          ))}
        </div>
        <div className="actions">
          <Button variant="primary" onClick={() => move('replay')}>
            <ArrowClockwise />
            {t('再玩一次', 'Play again')}
          </Button>
          <Button variant="secondary" onClick={() => ctx.go('english')}>
            {t('选下一组', 'Choose another set')}
            <ArrowRight />
          </Button>
        </div>
      </section>
    )
  return (
    <>
      <div key={i} ref={card} tabIndex={-1}>
        {render(items[i], i)}
      </div>
      {mode === 'review' ? (
        <Button variant="secondary" className="backToSet" onClick={() => move('return')}>
          <ArrowLeft />
          {t('回到完成页', 'Back to results')}
        </Button>
      ) : (
        <div className="pager">
          <Button variant="secondary" disabled={!!theme && i === 0} onClick={() => move('previous')}>
            <ArrowLeft />
            {t('上一张', 'Previous')}
          </Button>
          <span aria-live="polite" aria-atomic="true">
            {i + 1} / {items.length}
          </span>
          <Button variant="primary" onClick={() => move('next')}>
            {last && theme ? t('完成', 'Finish') : t('下一张', 'Next')}
            {last && theme ? <Check /> : <ArrowRight />}
          </Button>
        </div>
      )}
    </>
  )
}
function WordCard({ ctx, w, kind }) {
  const repeated = useReadTap(ctx.t)
  const { t } = ctx
  const [flip, toggle] = useState(false)
  const controlId = React.useId()
  const spelling = kind === 'spell'
  const line = spelling ? w.zh : kind === 'sentence' ? w.sentence : w.en
  function read() {
    if (repeated(line)) return
    const active = snapshot()
    if (active.line === line && ['starting', 'playing'].includes(active.status)) return
    speak(line, !spelling, { control: controlId })
    toggle(true)
  }
  return (
    <div className="wordCard">
      <Button onClick={read} aria-label={t('点图听发音', 'Tap to listen')}>
        <Picture id={w.id} />
      </Button>
      <div>
        <p className="tag">{t('点图听发音', 'Tap the picture to listen')}</p>
        <h2>{spelling ? w.pinyin : line}</h2>
        {spelling ? (
          <>
            <div className="formula">
              {w.initial} + {w.final} → {w.initial + w.final}
            </div>
            <Button variant="link" onClick={() => !repeated(w.character) && speak(w.character, false)}>
              <SpeakerHigh />
              {w.character}
            </Button>{' '}
            · {w.zh}
          </>
        ) : (
          <>
            <p>
              {flip
                ? kind === 'sentence'
                  ? w.meaning
                  : w.zh
                : t('点图片，看中文意思。', 'Tap the picture to see the Chinese meaning.')}
            </p>
            {kind !== 'sentence' && (
              <Button variant="link" onClick={() => !repeated(w.sentence) && speak(w.sentence, true)}>
                <SpeakerHigh />
                {w.sentence}
              </Button>
            )}
          </>
        )}
        {!spelling && (
          <p className="note repeatHelp">
            {t(
              '先听一遍，再自己跟读。点“听一听”可重播，不录音、不打分。',
              'Listen, then say it aloud. Tap Listen to replay. No recording or scoring.',
            )}
          </p>
        )}
        <div className="actions">
          <Listen controlId={controlId} ctx={ctx} line={line} en={!spelling} />
        </div>
      </div>
    </div>
  )
}
function SoundBoard({ ctx, mode }) {
  const repeated = useReadTap(ctx.t)
  const { t } = ctx
  const items = mode === 'tone' ? tones : mode === 'initials' ? initials : vowels
  const [i, set] = useState(0)
  const [symbol, example, text, zh, en] = items[i]
  const [showAll, expand] = useState(false)
  const boundaries = [0, 4, 8, 11, 14, 18, 21, 23]
  const group = boundaries.findIndex((v, k) => v <= i && i < boundaries[k + 1])
  const grouped = mode === 'initials' && !showAll
  function switchGroup(delta) {
    stopSpeech()
    set(boundaries[(group + delta + 7) % 7])
  }
  const spoken = mode === 'tone' ? symbol : mode === 'initials' ? example : text
  const clip = (k) => phoneticClip(mode, items[k][0], k)
  return (
    <div className="soundBoard">
      {mode === 'initials' && (
        <div className="soundSections">
          {grouped && (
            <>
              <Button
                variant="ico"
                aria-label={t('上一组声母', 'Previous group')}
                onClick={() => switchGroup(-1)}
              >
                <ArrowLeft />
              </Button>
              <span aria-live="polite">{t('第 ' + (group + 1) + ' 组', 'Group ' + (group + 1))} / 7</span>
              <Button variant="ico" aria-label={t('下一组声母', 'Next group')} onClick={() => switchGroup(1)}>
                <ArrowRight />
              </Button>
            </>
          )}
          <Button variant="link" aria-expanded={showAll} onClick={() => expand(!showAll)}>
            {grouped ? t('全部声母', 'All sounds') : t('分组练习', 'Small groups')}
          </Button>
        </div>
      )}
      <RadioGroup aria-label={t('选择发音', 'Choose a sound')} className="keys">
        {items.map(
          (v, k) =>
            (!grouped || (k >= boundaries[group] && k < boundaries[group + 1])) && (
              <Radio
                key={k}
                checked={i === k}
                onClick={() => {
                  if (repeated(mode + k)) return
                  set(k)
                  speak(mode === 'tone' ? v[0] : mode === 'initials' ? v[1] : v[2], false, { clip: clip(k) })
                }}
              >
                {mode === 'tone' ? v[1] : v[0]}
              </Radio>
            ),
        )}
      </RadioGroup>
      <div className="soundExample">
        <b>{mode === 'tone' ? example : symbol}</b>
        <h2>{(mode === 'tone' ? symbol : example) + ' · ' + text}</h2>
        <p>{mode === 'tone' ? t('第 ' + (i + 1) + ' 声', zh + ' · tone ' + (i + 1)) : t(zh, en)}</p>
        <div className="actions">
          <Voice
            className="primary"
            t={t}
            en={false}
            line={spoken}
            clip={clip(i)}
            label={t('听例字', 'Hear example')}
          />
          {mode !== 'vowels' && <Voice t={t} en={false} line={text} label={t('听词语', 'Hear word')} />}
        </div>
      </div>
    </div>
  )
}
export function Subjects({ ctx, view, id }) {
  const { t, go } = ctx
  const [turn, setTurn] = useState(0)
  const [roundStart] = useState(() => Math.floor(Math.random() * 180))
  const [older, setOlder] = useState(ctx.lessonOlder ?? olderBand(ctx.age))
  const list = view === 'subjects' ? subjects : view === 'activities' ? slides : catalogs[view]
  const current =
    view === 'subjects'
      ? null
      : view === 'activities' && id === 'sequence'
        ? sequences
        : list.find((row) => row[0] === id)
  const title = current
    ? t(current[1], current[2])
    : view === 'subjects'
      ? t('学科乐园', 'Subjects')
      : view === 'activities'
        ? t('科学探索课堂', 'Science')
        : t(...subjects.find((row) => row[0] === view).slice(1, 3))
  const group = catalogs.english.findIndex((g) => g[0] === id)
  function next() {
    stopSpeech()
    setTurn((x) => x + 1)
  }
  useEffect(() => stopSpeech, [view, id])
  useEffect(() => {
    if (current) visit(view + '/' + id)
  }, [view, id, current])
  const description = current ? descriptions[id] : null
  return (
    <main className={'sheet study' + (current ? ' inActivity' : '')}>
      {current && (
        <div className="practiceHead">
          <Button className="back" onClick={() => go(id === 'sequence' ? 'stories' : view)}>
            <ArrowLeft />
            {t('返回', 'Back')}
          </Button>
          <h1>{title}</h1>
          <Favorite ctx={ctx} slug={view + '/' + id} name={title} />
        </div>
      )}
      {!current && view !== 'subjects' && (
        <Button className="back" onClick={() => go('subjects')}>
          <ArrowLeft />
          {t('返回', 'Back')}
        </Button>
      )}
      {!current && (
        <div className="sectionBar">
          <h1>{title}</h1>
          <AgePick ctx={ctx} />
        </div>
      )}
      {!current && view === 'pinyin' && (
        <details className="pageQuestion">
          <summary>{t('拼音家长指南', 'Pinyin guide for parents')}</summary>
          <p>
            {t(
              '先听例词，再模仿口形。声母是开头的音，韵母是后面的部分。声调会改变意思。',
              'Pinyin spells Mandarin sounds. Listen first and copy the mouth shape. An initial starts a syllable and a final completes it. Avoid English letter names.',
            )}
          </p>
          <p>
            {t('用手比画四声，试试', 'Trace the four tones with your hand, then echo each sound.')}{' '}
            {t(
              'mā（高平）· má（上扬）· mǎ（降升）· mà（下降）',
              'mā (high) · má (rising) · mǎ (dip) · mà (falling)',
            )}
          </p>
        </details>
      )}
      {current ? (
        <div className="levelBar">
          {view === 'math' ? (
            <Meta en={ctx.en} min={description[0]} minutes={description[1]} />
          ) : (
            <SpeechNotice t={t}>
              <Meta en={ctx.en} min={description[0]} minutes={description[1]} />
            </SpeechNotice>
          )}
          {view === 'math' && (
            <RadioGroup aria-label={t('数字范围', 'Number range')} className="switches">
              {[false, true].map((v) => (
                <Radio
                  key={String(v)}
                  checked={v === older}
                  onClick={() => {
                    stopSpeech()
                    setOlder(v)
                    setTurn(0)
                  }}
                >
                  {v ? t('10 以内', 'Up to 10') : t('5 以内', 'Up to 5')}
                </Radio>
              ))}
            </RadioGroup>
          )}
        </div>
      ) : (
        <p className="subtitle">
          {view === 'activities'
            ? t('改变一个条件，看看会发生什么。', 'Change one thing and see what happens.')
            : t('挑一个小游戏，和孩子一起试试。', 'Choose a game to play together.')}
        </p>
      )}
      {!current ? (
        view === 'subjects' ? (
          <SubjectCards ctx={ctx} />
        ) : (
          <GuideGroup key={ctx.age} ctx={ctx} view={view} list={list} />
        )
      ) : id === 'boots' ? (
        <>
          <BootPairs ctx={ctx} key={turn + String(older)} turn={turn} older={older} next={next} />
          <RelatedBook ctx={ctx} lab="boots" />
        </>
      ) : id === 'balance' ? (
        <Balance key={turn + String(older)} ctx={ctx} older={older} next={next} />
      ) : ['pairs', 'sequence', 'spellPairs'].includes(id) ? (
        <Extra key={turn} ctx={ctx} mode={id} turn={turn} next={next} />
      ) : view === 'activities' ? (
        <Lab id={id} ctx={ctx}>
          <MotionLab ctx={ctx} orbit={id === 'sun'} />
        </Lab>
      ) : view === 'math' ? (
        <MathRound
          start={roundStart}
          key={turn + String(older)}
          ctx={ctx}
          mode={id}
          older={older}
          turn={turn}
          next={next}
        />
      ) : ['tone', 'initials', 'vowels'].includes(id) ? (
        <SoundBoard mode={id} ctx={ctx} />
      ) : id === 'match' || id === 'listen' ? (
        <Listening ctx={ctx} cn={id === 'match'} />
      ) : id === 'colors' ? (
        <ColorCards ctx={ctx} />
      ) : (
        <Pages
          ctx={ctx}
          theme={group >= 0 && group < groups.length ? title : null}
          items={group >= 0 && group < groups.length ? groups[group][2].map((i) => words[i]) : words}
          render={(w) => <WordCard w={w} kind={id} ctx={ctx} />}
        />
      )}
      {ctx.live && current && (
        <div className="topicFollow">
          <Button
            variant="link"
            onClick={() =>
              ctx.startTopic(
                title,
                t(description[2], description[3]),
                view === 'math'
                  ? older
                  : (ctx.sampleBand?.older ?? (ctx.age ? olderBand(ctx.age) : description[0] >= 5)),
              )
            }
          >
            {t('家长用这个主题备课', 'Plan a lesson on this topic')}
            <ArrowRight />
          </Button>
        </div>
      )}
    </main>
  )
}
function ColorCards({ ctx }) {
  const repeated = useReadTap(ctx.t)
  const { t } = ctx
  return (
    <Pages
      ctx={ctx}
      items={[
        [0, 'red', '红色'],
        [1, 'yellow', '黄色'],
        [9, 'green', '绿色'],
        [14, 'blue', '蓝色'],
        [2, 'orange', '橙色'],
        [10, 'pink', '粉色'],
      ]}
      render={([i, color, zh]) => (
        <div className="wordCard">
          <Button aria-label={color} onClick={() => !repeated(color) && speak(color, true)}>
            <Picture id={i} />
          </Button>
          <div>
            <h2>
              {color} · {zh}
            </h2>
            <p>{t('点图听颜色。', 'Tap to hear the color.')}</p>
            <Listen ctx={ctx} line={color} en />
          </div>
        </div>
      )}
    />
  )
}
function Extra({ ctx, mode, turn, next }) {
  const { en, t } = ctx
  const order = mode === 'sequence'
  const cn = mode === 'spellPairs'
  const [group] = useState(() =>
    shuffled(groups[turn % groups.length][2])
      .slice(0, 3)
      .map((i) => words[i]),
  )
  const story = featured[turn % featured.length]
  const stories = {
    boots: [
      [1, 4, 6],
      ['找到第一只', '两只排排站', '踩水花'],
      ['Find one boot', 'Line up two boots', 'Splash in a puddle'],
    ],
    tree: [
      [2, 3, 4],
      ['埋种子', '浇水', '发芽'],
      ['Plant', 'Water', 'Sprout'],
    ],
    moon: [
      [1, 5, 8],
      ['小车出发', '朋友来了', '睡觉'],
      ['Drive', 'Meet a friend', 'Sleep'],
    ],
    luna: [
      [1, 3, 4],
      ['弯弯的月牙', '半个月亮', '满月'],
      ['Crescent', 'Half moon', 'Full moon'],
    ],
    mix: [
      [3, 4, 6],
      ['画太阳', '画水洼', '画叶子'],
      ['Paint the sun', 'Paint a puddle', 'Paint leaves'],
    ],
  }
  const [frames, zh, eng] = stories[story.id]
  const task = order
    ? {
        kind: 'order',
        options: t(zh, eng),
        pictures: frames.map((i) => story.pages[i - 1].imageUrl),
        hint: t('想一想，接下来会怎样？', 'What comes next?'),
        feedback: t('故事排好啦！', 'You put the story in order!'),
      }
    : {
        kind: 'pair',
        options: group.map((w) => w.zh),
        pictures: group.map((w) => w.pic),
        matches: group.map((w) => (cn ? w.pinyin : w.en)),
        leftEnglish: false,
        matchEnglish: !cn,
        hint: t('这两个不配对。再选一张图试试。', 'That pair does not match. Pick another picture.'),
        feedback: t('三对都找到了，真棒！', 'All three matched. Well done!'),
      }
  return (
    <PlayTask
      en={en}
      task={task}
      next={next}
      standalone
      line={
        order
          ? t('把故事按先后顺序排好吧。', 'What happened first, next and last?')
          : cn
            ? t('点左边的图，找右边的拼音。', 'Match pictures and Pinyin.')
            : t('帮图片找到英文伙伴。', 'Match each picture to its word.')
      }
    />
  )
}
function MotionLab({ ctx, orbit }) {
  const { t } = ctx
  const [speed, change] = useState(1)
  const [reverse, flip] = useState(false)
  const [extra, add] = useState(false)
  const [running, run] = useState(false)
  const [angle, move] = useState(0)
  useEffect(() => {
    if (!running) return
    let frame, previous
    function tick(time) {
      if (previous) move((v) => v + Math.min(60, time - previous) * 0.045 * speed * (reverse ? -1 : 1))
      previous = time
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [speed, running, reverse])
  const message = orbit
    ? extra
      ? t('地球绕太阳一圈比火星用时短。', 'Earth orbits the Sun faster than Mars.')
      : t('地球绕着太阳转。', 'Earth goes around the Sun.')
    : extra
      ? t('最左边和最右边转向相同。', 'The outer gears turn the same way.')
      : t('相邻的齿轮转向相反。', 'Touching gears turn opposite ways.')
  return (
    <div className="workbench">
      <div className="spread">
        <h2>{message}</h2>
        <Listen ctx={ctx} line={message} />
      </div>
      {orbit ? (
        <div className="cosmos">
          <Sun weight="fill" />
          <div className="orbit" style={{ transform: 'rotate(' + angle + 'deg)' }}>
            <div>
              <Planet weight="fill" />
            </div>
          </div>
          {extra && (
            <div className="orbit mars" style={{ transform: 'rotate(' + angle / 1.88 + 'deg)' }}>
              <div>
                <Planet weight="fill" />
              </div>
            </div>
          )}
          <small>
            {t('蓝色 · 地球', 'Blue · Earth')} {extra && t('　红色 · 火星', '    Red · Mars')}
          </small>
        </div>
      ) : (
        <div className="wheels">
          {Array.from({ length: extra ? 3 : 2 }, (_, i) => (
            <Gear
              key={i}
              weight="duotone"
              style={{ transform: 'rotate(' + (i % 2 ? 22.5 - angle : angle) + 'deg)' }}
            />
          ))}
        </div>
      )}
      <div className="actions">
        <Button variant="primary" onClick={() => run(!running)}>
          {running ? <Pause /> : <Play />}
          {running ? t('暂停', 'Pause') : t('转起来', 'Start')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            add(!extra)
            run(true)
          }}
        >
          {orbit
            ? extra
              ? t('移除火星', 'Hide Mars')
              : t('加上火星', 'Add Mars')
            : extra
              ? t('两个齿轮', 'Two gears')
              : t('加个齿轮', 'Add a gear')}
        </Button>
        {!orbit && (
          <Button
            variant="secondary"
            onClick={() => {
              flip(!reverse)
              run(true)
            }}
          >
            <ArrowClockwise />
            {t('换方向', 'Reverse')}
          </Button>
        )}
        <label className="speedField">
          {t('调速度', 'Speed')} · {speed}×{' '}
          <Slider
            aria-label={t('调速度', 'Speed')}
            aria-valuetext={t(speed + ' 倍速度', speed + '× speed')}
            min=".25"
            max="2"
            step=".25"
            value={speed}
            onChange={(e) => change(+e.target.value)}
          />
        </label>
      </div>
      <p className="note">
        {t('示意动画，大小和距离不按比例。', 'Illustration only. Sizes and distances are not to scale.')}
      </p>
    </div>
  )
}
function Balance({ ctx, older, next }) {
  const { t, en } = ctx
  const max = older ? 10 : 5
  const [target] = useState(() => 2 + Math.floor(Math.random() * (max - 1)))
  const [id] = useState(() => Math.floor(Math.random() * 4))
  const [count, change] = useState(0)
  const [result, set] = useState('')
  const [errors, addError] = useState(0)
  const won = result === true
  const line = t('让两边的水果一样多。', 'Make both baskets hold the same number of fruits.')
  function adjust(n) {
    if (won || count + n < 0 || count + n > max) return
    set('')
    change(count + n)
    speak(String(count + n), en)
  }
  function verify() {
    if (won) return
    const ok = count === target
    if (!ok) addError(errors + 1)
    const msg = ok
      ? t('两边一样多，天平平衡了！', 'Both sides match!')
      : !errors
        ? t('两边一一配对，哪边有剩下？', 'Pair up the fruit. Which side has extras?')
        : errors >= 2
          ? t('试试在右边放 ' + target + ' 个。', 'Try putting ' + target + ' on the right.')
          : count < target
            ? t('右边还少一些。', 'Add some fruit on the right.')
            : t('右边多了，拿走一些。', 'Take some away on the right.')
    set(ok || msg)
    speak(msg, en)
  }
  return (
    <div className="workbench">
      <div className="spread">
        <h2>{line}</h2>
        <Listen line={line} ctx={ctx} />
      </div>
      <div className="trays balance">
        {[target, count].map((n, i) => (
          <div
            key={i}
            className="tray"
            role="img"
            aria-label={t(i ? '右边' : '左边', i ? 'Right' : 'Left') + ' · ' + n}
            style={{ transform: 'translateY(' + (i ? 1 : -1) * Math.sign(count - target) * 14 + 'px)' }}
          >
            {Array.from({ length: n }, (_, j) => (
              <Picture id={id} key={j} />
            ))}
            {!n && <span>{t('右边的篮子', 'Your basket')}</span>}
          </div>
        ))}
      </div>
      <div className="actions">
        <Button variant="secondary" disabled={won || !count} onClick={() => adjust(-1)}>
          {t('拿走一个', 'Take one')}
        </Button>
        <Button variant="secondary" disabled={won || count >= max} onClick={() => adjust(1)}>
          {t('放入一个', 'Add one')}
        </Button>
        {!won && (
          <Button variant="primary" onClick={verify}>
            {t('检查一下', 'Check')}
          </Button>
        )}
      </div>
      <Answer ctx={ctx} state={result} next={next} />
    </div>
  )
}
