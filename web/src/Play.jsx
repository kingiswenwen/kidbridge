import React, { useState, useEffect } from 'react'
import {
  ArrowRight,
  SpeakerHigh,
  Lightbulb,
  Check,
  Star,
  Planet,
  Rocket,
  Heart,
  PawPrint,
  Egg,
  ArrowCounterClockwise,
} from '@phosphor-icons/react'
import { words, choices } from './materials'
import { speak } from './lessons'
import { shuffled, scramble, orderedPick, matchPick, solution } from './gameRules'
import './play.css'

export function Art({ name, alt = '' }) {
  const item = words.find((w) => w.en === name)
  const Icon =
    { planet: Planet, star: Star, rocket: Rocket, heart: Heart, paw: PawPrint, egg: Egg }[name] || Star
  return item ? (
    <img className="lessonPic" alt={alt} src={item.pic} />
  ) : (
    <Icon aria-label={alt} className="lessonSymbol" weight="duotone" />
  )
}
export function TaskSummary({ task, t }) {
  const name =
    { order: t('按序排列', 'Put in order'), pair: t('配对', 'Match pairs'), count: t('数一数', 'Count') }[
      task.kind
    ] || t('选择', 'Choose')
  return (
    <small className="taskSummary">
      {name} · {t('答案', 'Answer')} {solution(task)}
      <br />
      {t('提示', 'Hint')} · {task.hint}
    </small>
  )
}
export function Play({ task, line, en, next, standalone = false }) {
  const t = (zh, eng) => (en ? eng : zh)
  const [listenFirst, showSequence] = useState(task.kind === 'order')
  const spoken =
    task.kind === 'order' && listenFirst
      ? t('听好故事里的顺序。', 'Listen to the order in this story. ') +
        task.options.join(en ? ', then ' : '，接着')
      : line
  const [done, record] = useState([])
  const [selected, pick] = useState(null)
  const [tip, setTip] = useState('')
  const [won, win] = useState(false)
  const [marked, mark] = useState([])
  const [left] = useState(() => shuffled((task.options || []).map((v, i) => i)))
  const [right] = useState(() => scramble(left))
  const [numbers] = useState(() => (task.kind === 'count' ? shuffled(choices(task.amount, 0, 6)) : []))
  const [countArt] = useState(() => task.kind === 'count' && Array.from({ length: task.amount }, (_, i) => i))
  useEffect(() => {
    speak(spoken, en)
    return () => window.speechSynthesis?.cancel()
  }, [spoken, en])
  function help() {
    setTip(task.hint)
    speak(task.hint, en)
  }
  function finish() {
    win(true)
    speak(task.feedback, en)
    setTip(task.feedback)
  }
  function reset() {
    if (task.kind === 'order') showSequence(true)
    record([])
    pick(null)
    setTip('')
    win(false)
    mark([])
  }
  function sequence(i) {
    const after = orderedPick(done, i)
    if (after === done) {
      help()
      return
    }
    speak(task.options[i], en)
    record(after)
    setTip('')
    if (after.length === left.length) finish()
  }
  function pair(i) {
    if (selected === null) {
      setTip(t('先选左边，再找右边的朋友。', 'Choose something on the left first.'))
      return
    }
    const after = matchPick(done, selected, i)
    if (after === done) {
      help()
      return
    }
    speak(task.matchEnglish === false ? task.options[i] : task.matches[i], task.matchEnglish ?? en)
    record(after)
    pick(null)
    setTip('')
    if (after.length === left.length) finish()
  }
  const read = (label, english = en) => (
    <button
      className="speakSmall"
      aria-label={t('听一听 ', 'Listen to ') + label}
      onClick={() => speak(label, english)}
    >
      <SpeakerHigh />
    </button>
  )
  if (listenFirst)
    return (
      <section className="challenge game">
        <div className="question">
          <h2>{t('先听听，这次的故事怎么讲？', 'Listen to the story first.')}</h2>
          {read(spoken)}
        </div>
        <div className="storySteps">
          {task.options.map((part, i) => (
            <div className="storyStep" key={i}>
              <b>{i + 1}</b>
              {task.pictures && <img src={task.pictures[i]} alt="" />}
              <span>{part}</span>
              {read(part)}
            </div>
          ))}
        </div>
        <button className="primary" onClick={() => showSequence(false)}>
          {t('打乱顺序，我来排', 'Mix them up')}
          <ArrowRight />
        </button>
      </section>
    )
  return (
    <section className="challenge game">
      <div className="question">
        <h2>
          {task.kind === 'order' ? t('按刚才听到的顺序排一排。', 'Put the story back in order.') : line}
        </h2>
        {read(line)}
      </div>
      {task.kind === 'order' ? (
        <>
          <div className="stepsRow">
            {left.map((_, i) => (
              <span key={i}>{done.includes(i) ? task.options[i] : i + 1}</span>
            ))}
          </div>
          <div className="cardRow">
            {right.map((i) => (
              <div key={i}>
                {read(task.options[i])}
                <button className="tile" disabled={done.includes(i)} onClick={() => sequence(i)}>
                  {task.pictures && <img alt="" src={task.pictures[i]} />}
                  {task.options[i]}
                </button>
              </div>
            ))}
          </div>
        </>
      ) : task.kind === 'pair' ? (
        <div className="pairGame">
          <div>
            {left.map((i) => (
              <button
                key={i}
                className="tile"
                disabled={done.includes(i)}
                aria-pressed={selected === i}
                onClick={() => {
                  pick(i)
                  setTip('')
                  speak(task.options[i], task.leftEnglish ?? en)
                }}
              >
                {task.pictures ? <img src={task.pictures[i]} alt={task.options[i]} /> : task.options[i]}
                {done.includes(i) && <Check />}
              </button>
            ))}
          </div>
          <div>
            {right.map((i) => (
              <button key={i} className="tile" disabled={done.includes(i)} onClick={() => pair(i)}>
                {task.matches[i]}
                {done.includes(i) && <Check />}
              </button>
            ))}
          </div>
        </div>
      ) : task.kind === 'count' ? (
        <>
          <div className="pieces">
            {countArt.map((i) => (
              <button
                key={i}
                aria-label={t('点数', 'Count item') + ' ' + (i + 1)}
                disabled={won || marked.includes(i)}
                onClick={() => {
                  mark([...marked, i])
                  speak(String(marked.length + 1), en)
                }}
              >
                <Art name={task.object} />
                {marked.includes(i) && <Check />}
              </button>
            ))}
          </div>
          <div className="answers">
            {numbers.map((n) => (
              <button
                key={n}
                disabled={won || marked.length !== task.amount}
                onClick={() => (n === task.amount ? finish() : help())}
              >
                {n}
              </button>
            ))}
          </div>
          {marked.length !== task.amount && (
            <p>{t('先逐个点一遍，再选数字。', 'Tap every object, then choose the number.')}</p>
          )}
        </>
      ) : (
        <div className="cardRow">
          {left.map((i) => (
            <div key={i}>
              {read(task.options[i])}
              <button
                className="tile"
                disabled={won}
                aria-pressed={selected === i}
                onClick={() => {
                  pick(i)
                  i === task.answer ? finish() : help()
                }}
              >
                {task.options[i]}
              </button>
            </div>
          ))}
        </div>
      )}
      <p className="feedback" aria-live="polite">
        {tip}
      </p>
      <div className="actions">
        {!won && (
          <button className="secondary" onClick={help}>
            <Lightbulb />
            {t('提示', 'Hint')}
          </button>
        )}
        {(task.kind === 'order' || task.kind === 'pair') && (
          <button className="link" onClick={reset}>
            <ArrowCounterClockwise />
            {t('重来', 'Reset')}
          </button>
        )}
        {won ? (
          <button className="primary" onClick={next}>
            {standalone ? t('再玩一次', 'Play again') : t('继续', 'Continue')}
            <ArrowRight />
          </button>
        ) : (
          !standalone && (
            <button className="link" onClick={next}>
              {t('跳过', 'Skip')}
            </button>
          )
        )}
      </div>
    </section>
  )
}
