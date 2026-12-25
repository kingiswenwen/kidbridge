import React, { useState, useEffect, useRef } from 'react'
import { Picture, Dialog, ErrorNote, CreationLinks } from './Commons'
import { Voice, SpeechNotice } from './Voice'

import { Quota } from './Quota'
import { spot } from './guide'
import { problemText, reasonText, request } from './catalog'

import { Art, TaskSummary } from './Play'
import {
  PencilSimple,
  Plant,
  NumberThree,
  ChatCircleDots,
  ArrowCounterClockwise,
  CaretDown,
  Sparkle,
  ArrowRight,
  ArrowLeft,
  Play,
  CheckCircle,
  Check,
  NotePencil,
  CaretRight,
} from '@phosphor-icons/react'
import { topics, say, image, sceneNames, topicOf, goalOf, titleOf, createLesson, outline } from './lessons'

function Selector({ value, onChange, labels, label }) {
  return (
    <label className="select">
      <select aria-label={label} value={Number(value)} onChange={(e) => onChange(!!Number(e.target.value))}>
        {labels.map((x, i) => (
          <option key={i} value={i}>
            {x}
          </option>
        ))}
      </select>
      <CaretDown />
    </label>
  )
}
export function Plan({ ctx, form, setForm }) {
  const { en, t, go, storeLesson } = ctx
  const [modal, setModal] = useState('')
  const [draft, setDraft] = useState('')
  const topic = topics[form.index]
  const change = (patch) => setForm({ ...form, ...patch })
  const selectTopic = (index) => {
    change({ index, topic: '', custom: '', mode: 0, remix: false })
    setModal('')
  }
  function apply(e) {
    e.preventDefault()
    if (!draft.trim()) return
    if (modal === 'topic') {
      const index = topics.findIndex((item) => item.name.includes(draft.trim()))
      if (index >= 0) return selectTopic(index)
      change({ topic: draft.trim(), custom: '', mode: 0, remix: false })
    } else change({ custom: draft.trim() })
    setModal('')
  }
  const live = ctx.live
  const noGoal = !!form.topic && !form.custom
  const planBlock = ctx.owner.session?.quota?.planReason
  const [allow, consent] = useState(false)
  const [waiting, wait] = useState(false)
  const [problem, warn] = useState('')
  const pending = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    if (!waiting) return
    const block = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', block)
    return () => window.removeEventListener('beforeunload', block)
  }, [waiting])
  async function generate(useModel = false) {
    if (
      waiting ||
      pending.current ||
      noGoal ||
      (useModel && (!live || !allow || planBlock || ctx.owner.unreachable))
    )
      return
    const b = createLesson(form)
    if (useModel) {
      pending.current = true
      wait(true)
      warn('')
      try {
        const quota = await request('quota')
        if (quota.planReason) {
          warn(reasonText(quota.planReason, t))
          return
        }
        if (!mounted.current || !ctx.stillSigned()) return
        const data = await request(
          'plan',
          {
            topic: topicOf(b),
            goal: goalOf(b),
            ageGroup: b.older ? '5-6' : '3-4',
            en: b.en,
          },
          125000,
        )
        if (!ctx.stillSigned()) return
        b.lines = data.lines
        b.tasks = data.tasks
        b.title = data.title
        b.illustration = data.illustration
      } catch (e) {
        warn(problemText(e, t))
        return
      } finally {
        ctx.owner.refresh()
        pending.current = false
        if (mounted.current) wait(false)
      }
    }
    if (!mounted.current && (!useModel || !ctx.stillSigned())) return
    if (storeLesson(b) && mounted.current) go('outline', b.id)
  }
  return (
    <main className="planPage">
      <CreationLinks ctx={ctx} at="plan" />
      <div className="plan">
        <div className="book">
          {form.index === 0 && !form.topic ? (
            <Picture
              priority
              width={448}
              height={520}
              className="hero"
              alt={say(en, topic.title)}
              src={'/static/kb2-art/small/cover-' + (en ? 'en' : 'zh') + '.webp'}
            />
          ) : (
            <figure>
              <Picture priority alt="" src={form.topic ? spot(8) : image(topic.image)} />
              <figcaption>{form.topic || say(en, topic.title)}</figcaption>
              {form.topic && <small>{t('自定义主题 · 示例封面', 'Custom topic · Sample cover')}</small>}
            </figure>
          )}
          <button
            className="swap"
            onClick={() => {
              setDraft('')
              setModal('topic')
            }}
          >
            {t('换个主题', 'Change topic')}
            <ArrowCounterClockwise />
          </button>
        </div>
        <section className="builder">
          <h1>{t('这节课想收获什么？', 'What will we learn?')}</h1>
          <p className="planIntro">
            {t(
              '约 5 分钟 · 听故事、动手试、换个例子、讲给家人听。先看大纲，再交给孩子。',
              'About 5 minutes. Listen, try, apply and retell. Review the outline first.',
            )}
          </p>
          {form.remix && (
            <p className="notice">
              {t('改编会另存一份。沿用原课语言', 'A remix makes a new copy. Original language')} ·{' '}
              {form.en ? t('英语', 'English') : t('中文', 'Chinese')}
              {t('，可在下方切换。', '. Change it below.')}
            </p>
          )}
          <div className="topic">
            <span>{t('主题', 'Topic')}</span>
            <button
              onClick={() => {
                setDraft(form.topic || say(en, topic.name))
                setModal('topic')
              }}
            >
              {form.topic || say(en, topic.name)}
              <PencilSimple />
            </button>
          </div>
          {!form.topic && (
            <div role="radiogroup" aria-label={t('学习目标', 'Learning goal')} className="goals">
              {topic.goals.map((g, i) => {
                const Icon = [Plant, NumberThree, ChatCircleDots][i]
                return (
                  <label className="goal" key={i}>
                    <input
                      type="radio"
                      name="goal"
                      checked={!form.custom && form.mode === i}
                      onChange={() => change({ mode: i, custom: '' })}
                    />
                    <Icon className={'symbol c' + i} weight={i === 1 ? 'bold' : 'duotone'} />
                    <span>{say(en, g)}</span>
                  </label>
                )
              })}
            </div>
          )}
          {form.topic && !form.custom && (
            <div className="suggest">
              <p>{t('想让孩子学会什么？', 'What should your child learn?')}</p>
              {[
                t('发现一个新特点', 'Notice a new detail'),
                t('说说事情的先后顺序', 'Explain the order of events'),
              ].map((x) => (
                <button className="secondary" key={x} onClick={() => change({ custom: x })}>
                  {x}
                </button>
              ))}
            </div>
          )}
          <button
            className="own"
            onClick={() => {
              setDraft(form.custom)
              setModal('goal')
            }}
          >
            <PencilSimple />
            <span>{form.custom || t('自己写目标', 'Write my own goal')}</span>
          </button>
          <div className="picks">
            <Selector
              label={t('年龄段', 'Age group')}
              labels={en ? ['Ages 3–4', 'Ages 5–6'] : ['3–4 岁', '5–6 岁']}
              value={form.older}
              onChange={(older) => {
                ctx.setAge(older ? 5 : 3)
                change({ older })
              }}
            />
            <Selector
              label={t('课堂语言', 'Lesson language')}
              labels={en ? ['Chinese', 'English'] : ['中文', '英文']}
              value={form.en}
              onChange={(en) => change({ en })}
            />
          </div>
          {noGoal && (
            <p className="notice">{t('先选一个目标，或自己写一个。', 'Choose or write a goal first.')}</p>
          )}
          {ctx.owner.pending ? (
            <div
              className="skeleton generate"
              aria-label={t('正在检查可用选项', 'Checking available tools')}
              role="status"
            />
          ) : (
            <>
              {live && (
                <>
                  <Quota ctx={ctx} kind="plan" />
                  <label className="consentLine">
                    <input type="checkbox" checked={allow} onChange={(e) => consent(e.target.checked)} />
                    <span>
                      {t(
                        '确认只发送虚构主题和目标、年龄段与语言给 OpenAI。不含孩子的个人信息。',
                        'Send only the fictional topic, goal, age band and language to OpenAI. No personal details.',
                      )}
                    </span>
                  </label>
                  <p className="note">
                    {t(
                      '文字大纲通常需几十秒，完成后占 1 次。生成内容需家长核对。',
                      'Allow up to a minute. One successful outline uses one lesson. Review all AI output.',
                    )}
                  </p>
                </>
              )}
              <button
                className="primary generate"
                disabled={waiting || noGoal || (live && (!allow || !!planBlock || ctx.owner.unreachable))}
                onClick={() => generate(live)}
              >
                {live ? <Sparkle weight="fill" /> : <NotePencil />}
                {waiting
                  ? t('正在编写四幕大纲…', 'Creating outline…')
                  : live
                    ? t('AI 生成课程大纲', 'Create AI lesson')
                    : t('用模板备课', 'Use lesson template')}
              </button>
              {live ? (
                <div className="aiPlan">
                  <button className="link" disabled={waiting || noGoal} onClick={() => generate(false)}>
                    {t('用免费模板，不占名额', 'Use free template instead')}
                  </button>
                  {waiting && (
                    <p role="status">
                      {t('请留在本页，避免丢失这份大纲。', 'Stay on this page until the draft is saved.')}
                    </p>
                  )}
                  {ctx.owner.unreachable && (
                    <button className="link" onClick={ctx.owner.refresh}>
                      {t('网络暂不可用，重新连接', 'Connection lost. Retry')}
                    </button>
                  )}
                </div>
              ) : (
                <p className="note planNote">
                  {t(
                    '在本机按模板编排，可逐幕改写，不调用 AI。',
                    'Build and edit a template in this browser. No AI request.',
                  )}
                </p>
              )}
              <ErrorNote>{problem}</ErrorNote>
            </>
          )}
        </section>
      </div>
      {modal && (
        <Dialog
          t={t}
          title={modal === 'topic' ? t('换个主题', 'Choose a topic') : t('自己写目标', 'Set a learning goal')}
          close={() => setModal('')}
        >
          {modal === 'topic' && (
            <div className="themes">
              {topics.map((item, i) => (
                <button key={i} onClick={() => selectTopic(i)}>
                  <img src={image(item.image)} alt="" />
                  {say(en, item.name)}
                  <CaretRight />
                </button>
              ))}
            </div>
          )}
          <form onSubmit={apply}>
            <label>
              {modal === 'topic'
                ? t('自定义主题', 'Your own topic')
                : t('希望孩子能做到什么？', 'What will your child be able to do?')}
              <input
                data-first
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={en ? 110 : 42}
                placeholder={
                  modal === 'topic'
                    ? t('例如，小恐龙找朋友', 'e.g. A dinosaur makes a friend')
                    : t('例如，能说出两种不同的颜色', 'e.g. Name two different colors')
                }
              />
            </label>
            <p className="note">
              {t(
                '自定义主题沿用示例插图。请勿输入孩子的个人信息。',
                'Custom topics use sample artwork. Leave out personal information.',
              )}
            </p>
            <button className="primary" disabled={!draft.trim()}>
              {t('确定', 'Apply')}
            </button>
          </form>
        </Dialog>
      )}
    </main>
  )
}
function Heading({ ctx, back, label, title, children }) {
  return (
    <>
      <button className="back" onClick={back}>
        <ArrowLeft />
        {label}
      </button>
      <div className="spread">
        <h1>{title}</h1>
        {children}
      </div>
    </>
  )
}
export function Outline({ ctx, b }) {
  const { t, go, storeLesson } = ctx
  const [lines, setLines] = useState(b.lines)
  const [edit, setEdit] = useState(-1)
  const [draft, setDraft] = useState('')

  function save() {
    const changed = lines.map((x, j) => (j === edit ? draft.trim() : x))
    if (!storeLesson({ ...b, lines: changed, ready: false })) return
    setLines(changed)
    setEdit(-1)
  }
  function build() {
    go('preview', b.id)
  }
  return (
    <main className="sheet">
      <Heading
        ctx={ctx}
        label={t('修改主题与目标', 'Change topic or goal')}
        back={() => ctx.planAgain(b)}
        title={t('课程大纲', 'Lesson outline')}
      />
      <p className="subtitle">
        {topicOf(b)} · {b.older ? '5–6' : '3–4'} {t('岁', 'yrs')} · {b.en ? 'English' : '中文'}
      </p>
      {b.tasks && <h2>{titleOf(b)}</h2>}
      <p className="objective">
        <Plant weight="duotone" />
        {goalOf(b)}
      </p>
      <p className="note">
        {b.tasks
          ? t(
              'AI 生成 · 请核对问题、选项和答案，再交给孩子。',
              'AI-generated. Check the prompts, choices and answers before use.',
            )
          : b.topic || b.custom
            ? t(
                '亲子讨论课 · 使用本地模板和示例图，可修改引导语。',
                'Discussion lesson · Local template with sample art. Edit the prompts below.',
              )
            : t(
                '使用本地绘本和互动活动，点击铅笔可改写每一幕。',
                'This lesson uses a story and activities on this device. Edit each scene below.',
              )}
      </p>
      <div className="lines">
        {lines.map((line, i) => (
          <div className="scene" key={i}>
            {b.tasks ? (
              <Art name={b.illustration} />
            ) : (
              <img
                alt=""
                src={
                  i === 2 && !b.tasks && b.mode === 0 && !b.index && !b.custom && !b.topic
                    ? '/static/kb2-art/small/beans.webp'
                    : b.topic
                      ? spot(8)
                      : image(b.art[i])
                }
              />
            )}
            <div>
              <strong>
                {i + 1} · {say(ctx.en, sceneNames[i])}
              </strong>
              {edit === i ? (
                <div className="editable">
                  <textarea
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    aria-label={t('引导语', 'Prompt')}
                    maxLength={180}
                  />
                  <div className="actions">
                    <button className="secondary" disabled={!draft.trim()} onClick={save}>
                      {t('保存', 'Save')}
                    </button>
                    <button onClick={() => setEdit(-1)}>{t('取消', 'Cancel')}</button>
                  </div>
                </div>
              ) : (
                <>
                  <p>{line}</p>
                  {b.tasks?.[i - 1] && <TaskSummary task={b.tasks[i - 1]} t={t} />}
                </>
              )}
            </div>
            {edit < 0 && (
              <button
                className="ico"
                aria-label={t('编辑第 ' + (i + 1) + ' 幕', 'Edit scene ' + (i + 1))}
                onClick={() => {
                  setDraft(line)
                  setEdit(i)
                }}
              >
                <PencilSimple />
              </button>
            )}
          </div>
        ))}
      </div>
      <button className="primary" disabled={edit >= 0} onClick={build}>
        {t('确认大纲，试播课程', 'Preview lesson')}
        <ArrowRight />
      </button>
    </main>
  )
}
export function Preview({ ctx, b }) {
  const { go, t, en, storeLesson } = ctx
  const [i, set] = useState(0)
  return (
    <main className="sheet">
      <Heading
        ctx={ctx}
        label={t('调整大纲', 'Edit outline')}
        back={() => go('outline', b.id)}
        title={t('试播与审核', 'Review lesson')}
      />
      <p className="subtitle">
        {t(
          '确认内容适合孩子后再交给孩子。可以先试一试。',
          'Check the lesson before handing it over. Try the activities first.',
        )}
      </p>
      <div className="segments">
        {sceneNames.map((s, j) => (
          <button key={j} aria-pressed={i === j} onClick={() => set(j)}>
            {say(en, s)}
          </button>
        ))}
      </div>
      <section className="preview media">
        {b.tasks ? (
          <Art name={b.illustration} />
        ) : (
          <img
            src={
              i === 2 && !b.tasks && b.mode === 0 && !b.index && !b.custom && !b.topic
                ? '/static/kb2-art/small/beans.webp'
                : b.topic
                  ? spot(8)
                  : image(b.art[i])
            }
            alt={titleOf(b)}
          />
        )}
        <div>
          <h2>{b.lines[i]}</h2>
          {b.tasks?.[i - 1] && <TaskSummary task={b.tasks[i - 1]} t={t} />}
          <Voice line={b.lines[i]} en={b.en} t={t} />
          <SpeechNotice t={t} compact />
        </div>
      </section>
      <div className="actions">
        <button className="secondary" onClick={() => go('trial', b.id)}>
          <Play />
          {t('像孩子一样试一次', 'Try as a child')}
        </button>
        <button
          className="primary"
          onClick={() => {
            if (storeLesson({ ...b, ready: true })) go('play', b.id)
          }}
        >
          <CheckCircle />
          {t('审核好了，交给孩子', 'Approve & start')}
        </button>
      </div>
    </main>
  )
}
