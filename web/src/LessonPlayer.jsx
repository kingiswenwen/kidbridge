import { Button, Radio, RadioGroup } from './Controls'
import { newBrief, localDraft } from './planning'
import { LessonCover } from './LessonCover'
import { usePosition, useCheckpoint } from './lessonPosition'
import React, { useState } from 'react'
import { Picture, Dialog } from './Commons'
import { instruction } from './topicSubjects'
import { Voice, SpeechNotice, useLessonFeedback } from './Voice'
import { stopSpeech } from './speech'

import { discussionArt, discussionInventory } from './discussions'

import { shuffled } from './gameRules'
import { LessonArt, Play as PlayTask } from './Play'
import { ArrowRight, ArrowLeft, Lightbulb, Drop, Shovel, Leaf, Acorn } from '@phosphor-icons/react'
import {
  completionText,
  say,
  image,
  caption,
  stepLabel,
  sceneNames,
  topicOf,
  goalOf,
  titleOf,
  choose,
} from './lessons'

function Challenge({ b, step, onResult }) {
  const speak = useLessonFeedback()
  const t = (zh, en) => choose(b, zh, en)
  const [hint, setHint] = useState(false)
  const [won, setWon] = useState(false)
  const [choice, select] = useState(null)
  const [found, setFound] = useState([])
  const counting = b.mode === 1
  const sequence = b.mode === 2
  const seed = !b.index && !b.mode
  const n = b.older ? 5 : 3
  const count = n + (step === 2 ? 1 : 0)
  const [order] = useState(() => shuffled([0, 1]))
  const [nums] = useState(() => shuffled([count + 1, count - 1, count]))
  const [missed, miss] = useState(0)
  const Unit = b.index === 2 ? Acorn : Leaf
  const left = seed && step === 1
  const options = sequence
    ? step === 1
      ? [b.art[1], b.art[0]]
      : [b.art[2], b.art[0]]
    : b.index === 1
      ? [5, 7]
      : [2, 7]
  const correct = sequence ? (step === 1 ? 1 : 0) : step === 2 ? 1 : left ? 0 : 1
  const clue = counting
    ? t('一个一个慢慢数。', 'Count them one at a time.')
    : sequence
      ? t('回想一下刚才的故事。', 'Remember how the story began.')
      : seed
        ? step === 1
          ? t('种子想喝水啦。', 'The seed needs water.')
          : t('看看哪边有水滴。', 'Look for tiny drops.')
        : t('看看金黄色在哪里。', 'Look for the golden color.')
  const feedback =
    sequence && step === 1
      ? caption(b.art[1], b.en)
      : seed
        ? step === 1
          ? t('浇了水，过了几天，小芽钻出来了！', 'After a few days, a little sprout appeared!')
          : t('发芽需要水，也需要空气和合适的温度。', 'Seeds need water, air and the right temperature.')
        : counting
          ? t('数到了，一共有 ' + count + ' 个！', 'Yes! There are ' + count + '.')
          : t('找到了！', 'You found it!')
  const support = (level) =>
    level === 1
      ? t('再听一次，仔细看图。', 'Listen again and look closely.')
      : level === 2
        ? clue
        : counting
          ? t('数到 ' + count + '，再点这个数字。', 'Try counting to ' + count + '.')
          : t('看看标出来的那一步。', 'Look at the highlighted step.')
  function help() {
    setHint(true)
    speak(clue, b.en)
  }
  function pick(ok, value) {
    if (won) return
    select(value)
    if (!ok) {
      miss(missed + 1)
      setHint(missed >= 2)
      speak(support(missed + 1), b.en)
      return
    }
    setWon(true)
    speak(feedback, b.en)
  }
  function collect(k) {
    if (found.includes(k) || won) return
    setFound([...found, k])
    if (found.length + 1 === count) pick(true, '')
    else speak(String(found.length + 1), b.en)
  }
  function finish() {
    onResult(!won)
  }
  const mark = (idx) => (hint && idx === correct ? 'target' : '')
  return (
    <section className="challenge">
      <div className="question">
        <h2>{b.lines[step]}</h2>
        <Voice line={b.lines[step]} en={b.en} t={t} auto />
      </div>
      {counting ? (
        <div className="counting">
          <div className="units">
            {Array.from({ length: count }, (_, k) =>
              step === 1 ? (
                <Button
                  disabled={found.includes(k)}
                  key={k}
                  onClick={() => collect(k)}
                  aria-label={t('第 ' + (k + 1) + ' 个', 'Item ' + (k + 1))}
                >
                  {found.includes(k) ? <b>{found.indexOf(k) + 1}</b> : <Unit weight="duotone" />}
                </Button>
              ) : (
                <Unit key={k} weight="duotone" />
              ),
            )}
          </div>
          {step === 1 ? (
            <strong>
              {found.length} / {count}
            </strong>
          ) : (
            <RadioGroup graded className="answers" aria-label={b.lines[step]}>
              {nums.map((m) => (
                <Radio
                  checked={choice === String(m)}
                  key={m}
                  disabled={won}
                  className={hint && m === count ? 'target' : ''}
                  onClick={() => pick(m === count, String(m))}
                >
                  {m}
                </Radio>
              ))}
            </RadioGroup>
          )}
        </div>
      ) : seed && step === 2 ? (
        <RadioGroup graded className="experiment" aria-label={b.lines[step]}>
          <Picture
            priority
            style={{ transform: order[0] ? 'scaleX(-1)' : 'none' }}
            src="/static/kb2-art/small/beans.webp"
            alt={t('两颗豆子分别放在干、湿纸巾上', 'Two beans on dry and damp paper towels')}
          />
          {[t('左边', 'Left'), t('右边', 'Right')].map((label, i) => (
            <Radio
              checked={choice === i}
              key={label}
              disabled={won}
              className={mark(order[i])}
              onClick={() => pick(order[i] === 1, i)}
            >
              <span>{label}</span>
            </Radio>
          ))}
        </RadioGroup>
      ) : b.index === 2 && b.mode === 0 && step === 1 ? (
        <div className="water">
          <Picture priority src={image(1)} alt={t('团团的围巾', 'Tuantuan’s scarf')} />
          <RadioGroup graded className="answers" aria-label={b.lines[step]}>
            {order
              .map((i) => [t('绿色', 'Green'), t('黄色', 'Yellow')][i])
              .map((color, i) => (
                <Radio
                  checked={choice === i}
                  className={mark(order[i])}
                  key={color}
                  disabled={won}
                  onClick={() => pick(order[i] === 1, i)}
                >
                  <Leaf color={order[i] ? '#efb61c' : '#558b31'} weight="fill" />
                  {color}
                </Radio>
              ))}
          </RadioGroup>
        </div>
      ) : seed ? (
        <div className="water">
          {won ? (
            <Picture priority src={image(4)} alt={t('小芽', 'A sprout')} />
          ) : (
            <>
              <Picture priority src={image(2)} alt={t('种下种子', 'A planted seed')} />
              <RadioGroup graded className="answers" aria-label={b.lines[step]}>
                {order.map((i) => {
                  const I = [Drop, Shovel][i]
                  const label = i ? t('铲子', 'Shovel') : t('水滴', 'Water')
                  return (
                    <Radio
                      checked={choice === label}
                      className={mark(i)}
                      key={i}
                      onClick={() => pick(i === correct, label)}
                    >
                      <I weight="duotone" />
                      {label}
                    </Radio>
                  )
                })}
              </RadioGroup>
            </>
          )}
        </div>
      ) : (
        <RadioGroup graded className="photos" aria-label={b.lines[step]}>
          {order
            .map((i) => options[i])
            .map((id, i) => (
              <Radio
                checked={choice === i}
                key={i}
                aria-label={caption(id, b.en)}
                disabled={won}
                className={mark(order[i])}
                onClick={() => pick(order[i] === correct, i)}
              >
                <Picture priority src={image(id)} alt={caption(id, b.en)} />
              </Radio>
            ))}
        </RadioGroup>
      )}
      <p aria-live="polite" className={missed && !won ? 'feedback tryAgain' : 'feedback'}>
        {won ? feedback : missed ? support(missed) : hint ? clue : ''}
      </p>
      {won ? (
        <Button variant="primary" onClick={() => finish()}>
          {t('继续', 'Continue')}
          <ArrowRight />
        </Button>
      ) : (
        <div className="actions">
          <Button onClick={help} variant="secondary">
            <Lightbulb />
            {t('提示', 'Hint')}
          </Button>
          <Button variant="link" onClick={() => finish()}>
            {t('先跳过', 'Skip for now')}
          </Button>
        </div>
      )}
    </section>
  )
}
export function QuickLesson({ ctx, form }) {
  const [b] = useState(() => ({
    ...localDraft(newBrief(form, ctx.age)),
    id: 'today',
    ready: true,
    quick: true,
  }))
  return <Lesson ctx={ctx} b={b} />
}
export function Lesson({ ctx, b, trial }) {
  const { go } = ctx
  const t = (zh, en) => choose(b, zh, en)
  const [step, setStep, start] = usePosition('lesson')
  const [direction, selectDirection] = useState(null)
  const [exit, setExit] = useState(false)
  const guided = !b.tasks && !!(b.topic || b.custom)
  const line = b.lines[step]
  const tabTitle =
    step < b.lines.length
      ? [stepLabel(step, b.lines, b.en), say(b.en, sceneNames[step])].join(' ')
      : t('回顾', 'Recap')
  React.useEffect(() => {
    document.title = tabTitle + ' · KidBridge'
  }, [tabTitle])
  const part = !b.tasks && b.mode === 2 && !guided
  const [outcomes, record] = useState(start.outcomes)
  useCheckpoint('lesson', step, { outcomes })
  function advance(skipped = false) {
    if (!guided && (step === 1 || step === 2)) record((prev) => ({ ...prev, [step]: !skipped }))
    stopSpeech()
    selectDirection(null)
    setStep(step + 1)
    window.scrollTo(0, 0)
  }
  function handOver() {
    if (trial) {
      ctx.endTrial(b.id)
      return
    }
    go(b.quick ? 'home' : 'library')
  }
  return (
    <main className="child">
      {step < 4 && <h1 className="srOnly">{titleOf(b)}</h1>}
      <div className="spread">
        <Button
          className="back"
          onClick={() => {
            stopSpeech()
            setExit(true)
          }}
        >
          <ArrowLeft />
          {trial ? ctx.t('结束核对', 'Finish checking') : t('休息一下', 'Take a break')}
        </Button>
        <SpeechNotice t={t} compact />
        <strong>{step < b.lines.length ? stepLabel(step, b.lines, b.en) : t('回顾', 'Recap')}</strong>
      </div>
      {step === 4 ? (
        <section className="center">
          {b.cover ? (
            <div className="endCover">
              <LessonCover compact book={b} />
            </div>
          ) : (
            <Picture priority className="end" src={guided ? discussionArt(b, 3) : image(8)} alt="" />
          )}
          <h1>{titleOf(b)}</h1>
          <p className="lessonCompletion" role="status">
            {guided
              ? t('这组亲子讨论完成啦！', 'You finished this discussion!')
              : completionText(outcomes, b.en, trial)}
          </p>
          {!b.cover && !instruction(goalOf(b)) && (
            <p className="endGoal">
              {t('今天一起探索了', 'We explored')} · {goalOf(b)}
            </p>
          )}
          <p className="subtitle">{b.lines[3]}</p>
          <div className="actions finishActions">
            <Button
              variant="secondary"
              onClick={() => {
                stopSpeech()
                record({})
                setStep(0)
                window.scrollTo(0, 0)
              }}
            >
              {t('再玩一次', 'Play again')}
            </Button>
            <Button variant="primary" onClick={handOver}>
              {trial
                ? ctx.libraryTrial
                  ? ctx.t('回到我的内容', 'Back to my content')
                  : ctx.t('返回审核', 'Back to review')
                : b.quick
                  ? t('回首页', 'Home')
                  : t('交还家长', 'Hand back to a grown-up')}
              <ArrowRight />
            </Button>
          </div>
        </section>
      ) : step === 1 || step === 2 ? (
        b.tasks ? (
          <PlayTask key={step} task={b.tasks[step - 1]} line={line} en={b.en} next={advance} />
        ) : !guided ? (
          <Challenge key={step} b={b} step={step} onResult={advance} />
        ) : null
      ) : null}
      {step < 4 && (guided || step === 0 || step === 3) && (
        <section className="media play" key={step}>
          {part && step === 3 ? (
            <div className="series">
              {b.art.slice(0, 3).map((id) => (
                <Picture priority src={image(id)} key={id} alt={caption(id, b.en)} />
              ))}
            </div>
          ) : b.cover && (step === 0 || !b.tasks) ? (
            <LessonCover book={b} />
          ) : b.tasks || discussionInventory(b, step) ? (
            <LessonArt b={b} index={step} />
          ) : (
            <Picture
              priority
              src={guided ? discussionArt(b, step) : image(b.art[step])}
              alt={guided ? topicOf(b) : caption(b.art[step], b.en)}
            />
          )}
          <div>
            <span className="tag">{say(b.en, sceneNames[step])}</span>
            <h2>{line}</h2>
            {step === 3 && !b.tasks && b.older && !guided && b.mode === 0 && b.index === 0 && (
              <p>{t('你可以说“因为……所以……”', 'Try saying “because …”')}</p>
            )}
            {guided && step === 1 && <p>{goalOf(b)}</p>}
            {b.prompts?.[step - 1] && (
              <RadioGroup aria-label={line} className="discussionDirections">
                {b.prompts[step - 1].map((label, i) => (
                  <div key={i}>
                    <Radio variant="secondary" checked={direction === i} onClick={() => selectDirection(i)}>
                      {label}
                    </Radio>
                    <Voice t={t} line={label} en={b.en} compact className="speakSmall" />
                  </div>
                ))}
                {direction !== null && (
                  <p role="status">{t('轮到你啦！和家人一起试试。', 'Your turn! Try it with a grown-up.')}</p>
                )}
              </RadioGroup>
            )}
            <div className="actions">
              <Voice line={line} en={b.en} t={t} auto />
              <Button variant="primary" onClick={() => advance()}>
                {step === 3 ? t('讲完啦', 'All done') : t('下一步', 'Next')}
                <ArrowRight />
              </Button>
            </div>
          </div>
        </section>
      )}
      {exit && (
        <Dialog t={t} title={t('现在离开课堂？', 'Leave this lesson?')} close={() => setExit(false)}>
          <div className="actions">
            <Button variant="secondary" onClick={handOver}>
              {t('离开', 'Leave')}
            </Button>
            <Button variant="primary" onClick={() => setExit(false)}>
              {t('继续', 'Keep going')}
            </Button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
