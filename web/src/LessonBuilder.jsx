import React, { useState, useEffect, useRef } from 'react'
import { Picture, Dialog, ErrorNote, CreationLinks } from './Commons'
import { Voice, SpeechNotice } from './Voice'

import { Quota } from './Quota'
import { discussionArt, topicGoal } from './discussions'
import { validLesson } from './guide'
import { problemText, reasonText, request } from './catalog'

import { CoachNotes } from './Discovery'
import { matchQuestion, sampleLesson, lessonPicture } from './discoveries'
import { Art, TaskSummary } from './Play'
import {
  PencilSimple,
  Lightbulb,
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
  const change = (patch) => {
    if (!pending.current) {
      warn('')
      setForm({ ...form, ...patch })
    }
  }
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
    }
    setModal('')
  }
  const live = ctx.live
  const guided = !!(form.topic || form.custom?.trim())
  const sampleId = form.topic
    ? matchQuestion(form.topic)
    : !form.index && !form.mode && !form.custom
      ? 'seed'
      : null
  const sample = sampleId ? sampleLesson(sampleId, form.en, form.older) : null
  const sampleImage = sample && lessonPicture(sample)
  const goalChoices = form.topic
    ? [
        topicGoal(form.topic, form.en) ||
          sample?.goal ||
          t('找一个能亲手验证的原因', 'Test one possible explanation'),
        t('从生活中找一个相似的例子', 'Find another example in everyday life'),
        t('用自己的话把发现讲出来', 'Explain the discovery in your own words'),
      ]
    : topic.goals.map((pair) => say(en, pair))
  const noGoal = !!form.topic && !form.custom.trim()
  const planBlock = ctx.owner.session?.quota?.planReason
  const unavailable = live && ctx.owner.session?.quota?.guidedLessons !== true
  const [approvedForm, consent] = useState(null)
  const allow = approvedForm === form && live
  const [waiting, wait] = useState(false)
  const [problem, warn] = useState('')
  const pending = useRef(false)
  const mounted = useRef(true)
  const latestForm = useRef(form)
  latestForm.current = form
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
      (useModel && (!live || !allow || unavailable || planBlock || ctx.owner.unreachable))
    )
      return
    const b = createLesson({ ...form, custom: form.custom.trim() })
    if (useModel) {
      pending.current = true
      wait(true)
      warn('')
      try {
        const quota = await request('quota')
        if (quota.guidedLessons !== true) throw new Error('incompatible')
        if (quota.planReason) {
          warn(reasonText(quota.planReason, t))
          return
        }
        if (!mounted.current || !ctx.stillSigned() || latestForm.current !== form) return
        const data = await request(
          'plan',
          {
            adaptive: true,
            guided: true,
            topic: topicOf(b),
            goal: goalOf(b),
            ageGroup: b.older ? '5-6' : '3-4',
            en: b.en,
          },
          125000,
        )
        if (!ctx.stillSigned()) return
        if (
          !data.coach?.paths ||
          !validLesson({
            ...b,
            coach: data.coach,
            lines: data.lines,
            tasks: data.tasks,
            title: data.title,
            illustration: data.illustration,
          })
        )
          throw new Error('incompatible')
        b.coach = data.coach
        b.lines = data.lines
        b.tasks = data.tasks
        b.title = data.title
        b.illustration = data.illustration
      } catch (e) {
        warn(
          e.message === 'incompatible'
            ? t('本站还未启用分支课程，请更新服务后再试。', 'This site needs an updated lesson service.')
            : problemText(e, t),
        )
        return
      } finally {
        ctx.owner.refresh()
        pending.current = false
        if (mounted.current) wait(false)
      }
    }
    if (!mounted.current && (!useModel || !ctx.stillSigned())) return
    if (storeLesson(b) && mounted.current) {
      if (latestForm.current !== form)
        warn(
          t(
            '原来的大纲已存入「我的内容」，当前修改保留。',
            'The previous draft is in My content. Your changes are still here.',
          ),
        )
      else go('outline', b.id)
    }
  }
  return (
    <main className="planPage">
      <CreationLinks ctx={ctx} at="plan" />
      <div className="plan">
        <div className="book" inert={waiting}>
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
            <figure className={form.topic ? 'topicCover' : ''}>
              {form.topic && sample && !sampleImage ? (
                <Art name={sample.illustration} />
              ) : (
                <Picture
                  priority
                  alt=""
                  src={form.topic ? sampleImage || '/static/kb2-art/discovery.webp' : image(topic.image)}
                />
              )}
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
          <h1>{t('想让孩子发现什么？', 'Pick a learning goal')}</h1>
          <p className="planIntro">
            {live
              ? t(
                  '选好目标，生成后先核对孩子会遇到的两条路径。',
                  'Set a goal and review both paths before play.',
                )
              : guided
                ? t('亲子提问卡 · 4 步和孩子一起探索。', 'Four questions to explore together.')
                : t('本机模板 · 搭配现成的故事和活动。', 'A ready-made story and activity.')}
          </p>
          {form.remix && (
            <p className="notice">
              {t('改编会另存一份。沿用原课语言', 'A remix makes a new copy. Original language')} ·{' '}
              {form.en ? t('英语', 'English') : t('中文', 'Chinese')}
              {t('，可在下方切换。', '. Change it below.')}
            </p>
          )}
          <div className="topic" inert={waiting}>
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
          <div
            role="radiogroup"
            aria-label={t('学习目标', 'Learning goal')}
            className="goals"
            inert={waiting}
          >
            {goalChoices.map((choice, i) => {
              const Icon = [Plant, form.topic ? Lightbulb : NumberThree, ChatCircleDots][i]
              return (
                <label className="goal" key={i}>
                  <input
                    type="radio"
                    name="goal"
                    checked={form.topic ? form.custom === choice : !form.custom && form.mode === i}
                    onChange={() => change(form.topic ? { custom: choice } : { mode: i, custom: '' })}
                  />
                  <Icon className={'symbol c' + i} weight={i === 1 ? 'bold' : 'duotone'} />
                  <span>{choice}</span>
                </label>
              )
            })}
          </div>
          <label className="ownGoal" inert={waiting}>
            <PencilSimple />
            <input
              type="text"
              aria-label={t('自己写目标', 'Write your own goal')}
              placeholder={t('也可以自己写一个目标', 'Or write a goal')}
              maxLength={110}
              value={form.topic && goalChoices.includes(form.custom) ? '' : form.custom}
              onChange={(e) => change({ custom: e.target.value })}
            />
          </label>
          <div className="picks" inert={waiting}>
            <Selector
              label={t('年龄段', 'Age group')}
              labels={en ? ['Ages 3–4', 'Ages 5–6'] : ['3–4 岁', '5–6 岁']}
              value={form.older}
              onChange={(older) => change({ older })}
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
                  {unavailable && (
                    <p className="notice" role="status">
                      {t(
                        '本站的分支课堂服务还未更新，没有发送生成请求。可以先使用本机模板。',
                        'The adaptive lesson service needs an update. No generation request was sent. Templates are available.',
                      )}
                    </p>
                  )}
                  <label className="consentLine">
                    <input
                      type="checkbox"
                      disabled={waiting || unavailable}
                      checked={allow}
                      onChange={(e) => consent(e.target.checked ? form : null)}
                    />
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
                disabled={
                  waiting ||
                  noGoal ||
                  unavailable ||
                  (live && (!allow || !!planBlock || ctx.owner.unreachable))
                }
                onClick={() => generate(live)}
              >
                {live ? <Sparkle weight="fill" /> : <NotePencil />}
                {waiting
                  ? t('正在设计问题和两条学习路线…', 'Creating outline…')
                  : live
                    ? t('AI 生成分支课堂', 'Create AI lesson')
                    : guided
                      ? t('制作亲子提问卡', 'Make a discussion card')
                      : t('用模板备课', 'Use lesson template')}
              </button>
              {live ? (
                <div className="aiPlan">
                  <button className="link" disabled={waiting || noGoal} onClick={() => generate(false)}>
                    {t('改用本机模板，不占名额', 'Use free template instead')}
                  </button>
                  {waiting && (
                    <p role="status">
                      {t('请留在本页，避免丢失这份大纲。', 'Stay on this page until the draft is saved.')}
                    </p>
                  )}
                  {(ctx.owner.unreachable || unavailable) && (
                    <button className="link" onClick={ctx.owner.refresh}>
                      {t('重新检查服务', 'Check service again')}
                    </button>
                  )}
                </div>
              ) : (
                <p className="note planNote">
                  {t('保存在本机，可逐步改写，不调用 AI。', 'Saved on this device. Editable, no AI call.')}
                </p>
              )}
              {sampleId && !waiting && (
                <button
                  type="button"
                  className="link seeSample"
                  onClick={() => {
                    ctx.chooseBand(sampleId, form.older)
                    go('inquiry', sampleId)
                  }}
                >
                  {t('另看相关互动样课', 'See a related sample lesson')}
                  <ArrowRight />
                </button>
              )}
              <ErrorNote>{problem}</ErrorNote>
            </>
          )}
          {live && !waiting ? (
            <details className="howAIWorks">
              <summary>{t('团团会怎样教？', 'How the AI lesson adapts')}</summary>
              <p>
                {t(
                  'GPT 备好两种教法和各自的追问，家长都能预览。团团只在本机根据操作换路，不上传作答。',
                  'GPT prepares two paths and follow-up questions for you to review. The device chooses a path without uploading your child’s answers.',
                )}
              </p>
            </details>
          ) : null}
          {!live && !ctx.owner.pending && (
            <section className="howAIWorks">
              <strong>
                <Sparkle weight="fill" />
                {t('站长专用 · AI 定制课', 'AI lessons for the site owner')}
              </strong>
              <p>
                {ctx.aiCapable
                  ? t(
                      '站长可用 GPT 生成猜想、动手任务和提示，审核后再交给孩子。',
                      'The owner can generate predictions, activities and hints with GPT, then review both paths.',
                    )
                  : t('本机预览未连接 GPT。', 'GPT is not connected in this preview.')}
              </p>
              {ctx.aiCapable && !ctx.owner.session && (
                <button className="link" type="button" onClick={() => ctx.owner.showLogin(true)}>
                  {t('站长登录', 'Owner sign-in')}
                </button>
              )}
            </section>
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
                '请描述问题或虚构角色，勿输入孩子的个人信息。',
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
      {b.tasks && titleOf(b) !== topicOf(b) && <h2>{titleOf(b)}</h2>}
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
      {b.coach && <CoachNotes b={b} t={t} />}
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
                    : b.topic || b.custom
                      ? discussionArt(b, i)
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
                  {b.tasks?.[i - 1] && (
                    <>
                      <p className="note">
                        {t(
                          '这里只修改引导语，题目的数量、选项和答案保持不变。',
                          'This changes the wording only. Check it against the existing task and answer.',
                        )}
                      </p>
                      <TaskSummary task={b.tasks[i - 1]} t={t} />
                    </>
                  )}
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
      {b.coach && (
        <details className="reviewPaths">
          <summary>{t('核对猜想、提示和分支', 'Review predictions and both paths')}</summary>
          <CoachNotes b={b} t={t} />
        </details>
      )}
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
                : b.topic || b.custom
                  ? discussionArt(b, i)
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
