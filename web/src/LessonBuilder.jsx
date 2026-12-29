import { Button, CheckField, Dropdown, Radio, RadioGroup, TextField } from './Controls'
import { classroomLesson, classroomTargets } from './practiceSetting'
import { BlockSpread, familyBlockComparison } from './BlockBoard'
import { checkedCountLesson } from '../../server/countLesson.mjs'
import { nextScene } from './experimentRules'
import { practiceBoard } from './practiceBoard'
import { solution } from './gameRules'
import { edition } from '../../server/taskBrief.mjs'
import {
  profile,
  planTopic,
  newBrief,
  localDraft,
  switchTopic,
  pickerTopics,
  topicLanguage,
  translatePlan,
} from './planning'
import { isLocal } from './contentPolicy'
import { LessonCover, PlanChoices } from './LessonCover'
import { usePosition, useCheckpoint } from './lessonPosition'
import { lessonBlocked } from './quotaText'
import { lessonAge, lessonAgeLabel } from './lessonAge'
import React, { useState } from 'react'
import { AgeNotice, Picture, Dialog, ErrorNote, CreationLinks } from './Commons'
import { Voice } from './Voice'
import { stopSpeech } from './speech'

import { Quota } from './Quota'
import { discussionArt, discussionInventory } from './discussions'
import { problemText } from './catalog'

import { CoachNotes, blockPracticeLabel, blockReflection, blockRouteNote } from './Discovery'
import { matchQuestion } from './discoveries'
import { LessonArt, TaskSummary, taskAnswer } from './Play'
import {
  PencilSimple,
  Lightbulb,
  Plant,
  ArrowsLeftRight,
  ChatCircleDots,
  ArrowCounterClockwise,
  Sparkle,
  ArrowRight,
  ArrowLeft,
  Play,
  CheckCircle,
  Check,
  NotePencil,
  CaretRight,
} from '@phosphor-icons/react'
import {
  say,
  image,
  sceneNames,
  coachStages,
  practiceStages,
  coachOverview,
  stepPrompt,
  stepLabel,
  topicOf,
  goalOf,
  titleOf,
} from './lessons'

function Selector({ value, onChange, labels, label }) {
  return (
    <label className="select">
      <Dropdown
        aria-label={label}
        value={Number(value)}
        onChange={(next) => onChange(!!next)}
        options={labels.map((x, i) => [i, x])}
      />
    </label>
  )
}
export function Plan({ ctx, form, setForm }) {
  const { en, t, go, storeLesson } = ctx
  const [modal, setModal] = useState('')
  const [draft, setDraft] = useState('')
  const size = (text) => [...text.trim().normalize('NFKC')].length
  const topic = planTopic(form)
  const kit = React.useMemo(() => profile(topic, form.en, form.older), [topic, form.en, form.older])
  const supported = kit.kind !== 'unavailable'
  const draftLanguage = draft.trim() === topic ? form.en : topicLanguage(draft, en)
  const match =
    modal === 'topic' && draft.trim() && size(draft) <= 110
      ? profile(draft.trim(), draftLanguage, form.older)
      : null
  const goalChoices = supported ? kit.goals : []
  const [previousGoal, hold] = useState('')
  const goal = form.custom.trim() || goalChoices[form.mode] || goalChoices[0] || ''
  const preview = supported && localDraft({ ...form, topic, custom: goal, ready: false }, kit)

  const change = (patch) => {
    if (!waiting) {
      warn('')
      setForm((prev) => ({ ...prev, ...patch, older: lessonAge(ctx.sampleBand, prev) }))
    }
  }
  function selectTopic(text, language = en) {
    if (!waiting && text.trim() !== topic) {
      hold(
        form.en === topicLanguage(text, language) && form.custom.trim() && !goalChoices.includes(form.custom)
          ? form.custom
          : '',
      )
      setForm((prev) => switchTopic(prev, text, language))
      warn('')
    }
    setModal('')
  }
  function apply(e) {
    e.preventDefault()
    if (draft.trim() && size(draft) <= 110) selectTopic(draft)
  }
  const live = ctx.live
  const sampleId = !supported || kit.subject ? null : matchQuestion(topic)
  const noGoal = !goal || size(goal) > 110 || size(topic) > 110
  const planBlock = lessonBlocked(ctx.owner.session?.quota)
  const unavailable =
    live &&
    (ctx.owner.session?.quota?.guidedLessons !== true ||
      ctx.owner.session?.quota?.planEdition !== edition ||
      !ctx.owner.session?.features?.jobs)
  // A running job was explicitly approved. Restoring it never submits a second POST.
  const waiting = ctx.generation.busy('plan')
  const [approved, consent] = useState(() => waiting)
  const allow = approved && live
  const freeOnly = live && !waiting && (planBlock || unavailable || ctx.owner.unreachable)
  const offerAI = live && !freeOnly
  const [problem, warn] = useState('')
  function generate(useModel = false) {
    if (
      waiting ||
      noGoal ||
      (!useModel && !supported) ||
      (useModel && (!ctx.age || !live || !allow || unavailable || planBlock || ctx.owner.unreachable))
    )
      return
    const b = newBrief(form, ctx.age)
    warn('')
    if (!useModel) {
      if (storeLesson(localDraft(b))) go('outline', b.id)
      return
    }
    try {
      ctx.generation.start(
        'plan',
        {
          edition,
          adaptive: true,
          guided: true,
          topic: topicOf(b),
          goal: goalOf(b),
          ageGroup: ctx.age === 7 ? '7' : b.older ? '5-6' : '3-4',
          en: b.en,
        },
        b,
      )
    } catch (e) {
      warn(problemText(e, t))
    }
  }
  return (
    <main className="planPage">
      <CreationLinks ctx={ctx} at="plan" />
      {!live && ctx.aiCapable && !ctx.owner.unreachable && (
        <aside className="aiAccess compactAccess">
          <div>
            <strong>{t('本机模板，无需登录', 'Local templates · No sign-in')}</strong>
            <Button
              variant="link"
              onClick={() => {
                ctx.setQuestion(topic)
                ctx.go('home')
              }}
            >
              {t('回首页定制专属课', 'Personalize on Home')}
            </Button>
          </div>
        </aside>
      )}
      {freeOnly && (
        <p className="templateMode">
          {ctx.owner.session.quota?.textRemaining === 0
            ? t('本月文字额度已用完。', 'No text requests left this month.')
            : t('AI 备课暂不可用。', 'AI lessons are unavailable.')}{' '}
          {t(
            '仍可用本机模板备课，内容只保存在这个浏览器。',
            'Local templates still work and stay in this browser.',
          )}
        </p>
      )}
      <div className="plan">
        <div className="book" inert={waiting}>
          <div className="coverPreview">
            {supported ? (
              <LessonCover book={preview} />
            ) : (
              <div className="noTemplate" role="status">
                <NotePencil weight="duotone" />
                <strong>{t('这个主题暂无本机模板', 'No local template for this topic')}</strong>
                <span>
                  {offerAI
                    ? t(
                        '请填写目标，确认后用 AI 定制课堂。',
                        'Write a goal and confirm to request a custom AI lesson.',
                      )
                    : t(
                        'AI 定制暂不可用。可点“换个主题”选择本机模板。',
                        'Custom AI lessons are unavailable. Choose a suggested topic instead.',
                      )}
                </span>
              </div>
            )}
            <small>
              {waiting
                ? t('AI 正在生成，封面待返回', 'Waiting for the AI cover design')
                : supported
                  ? t('模板封面 · 未调用 AI', 'Template cover · No AI used')
                  : t('尚未生成课程', 'No lesson created')}
            </small>
          </div>
          <Button
            className="swap"
            onClick={() => {
              setDraft('')
              setModal('topic')
            }}
          >
            {t('换个主题', 'Change topic')}
            <ArrowCounterClockwise />
          </Button>
        </div>
        <section className="builder">
          <h1>{t('想让孩子发现什么？', 'Pick a learning goal')}</h1>
          <p className="planIntro">
            {!supported
              ? t(
                  '自定义课堂需要可用的 AI 文字额度。',
                  'A custom lesson requires available AI text requests.',
                )
              : offerAI
                ? t(
                    '选好目标，生成后先核对孩子会遇到的两条路径。',
                    'Set a goal and review both paths before play.',
                  )
                : t(
                    '本机模板 · 选一个目标，展开查看本主题的内容。',
                    'Local template · Pick a goal and explore this topic.',
                  )}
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
            <Button
              onClick={() => {
                setDraft(topic)
                setModal('topic')
              }}
            >
              {topic}
              <PencilSimple />
            </Button>
          </div>
          {supported && (
            <div
              role="radiogroup"
              aria-label={t('学习目标', 'Learning goal')}
              className="goals"
              inert={waiting}
            >
              {goalChoices.map((choice, i) => {
                const Icon = [Lightbulb, ArrowsLeftRight, ChatCircleDots][i] ?? Lightbulb
                return (
                  <label className="goal" key={i}>
                    <CheckField
                      type="radio"
                      name="goal"
                      checked={goal === choice}
                      onChange={() => change({ mode: i, custom: '', goalPicked: true })}
                    />
                    <Icon className={'symbol c' + i} weight={i === 1 ? 'bold' : 'duotone'} />
                    <span>{choice}</span>
                  </label>
                )
              })}
            </div>
          )}
          <label className="ownGoal" inert={waiting}>
            <PencilSimple />
            <TextField
              type="text"
              aria-label={t('自己写目标', 'Write your own goal')}
              placeholder={t('也可以自己写一个目标', 'Or write a goal')}
              aria-invalid={size(form.custom) > 110}
              value={goalChoices.includes(form.custom) ? '' : form.custom}
              onChange={(e) => change({ custom: e.target.value, goalPicked: false })}
            />
          </label>
          <small className="inputCount">
            {size(goalChoices.includes(form.custom) ? '' : form.custom)} / 110{' '}
            {size(form.custom) > 110 && t('请缩短目标', 'Shorten the goal')}
          </small>
          {supported && form.custom.trim() && !goalChoices.includes(form.custom) && (
            <p className="note">
              {t(
                '手写目标作为家长备注保留。本机模板题目固定，按目标定制需要 AI 额度。',
                'Your written goal stays as a parent note. Template questions are fixed. Custom questions require AI credits.',
              )}
            </p>
          )}
          {previousGoal && (
            <Button
              variant="link"
              className="previousGoal"
              disabled={waiting}
              onClick={() => {
                change({ custom: previousGoal })
                hold('')
              }}
            >
              {t('沿用上次手写的目标', 'Reuse my last written goal')}
            </Button>
          )}
          <div className="picks" inert={waiting}>
            <label className="select">
              <Dropdown
                aria-label={t('年龄段', 'Age group')}
                value={ctx.age}
                disabled={waiting}
                onChange={(next) => ctx.setAge(next)}
                options={[
                  [0, t('全部年龄', 'All ages')],
                  ...[3, 4, 5, 6, 7].map((n) => [n, t(n + ' 岁', 'Age ' + n)]),
                ]}
              />
            </label>
            <Selector
              label={t('课堂语言', 'Lesson language')}
              labels={en ? ['Chinese', 'English'] : ['中文', '英文']}
              value={form.en}
              onChange={(en) => {
                consent(false)
                change(translatePlan(form, en, goalChoices))
                hold('')
              }}
            />
          </div>
          <AgeNotice ctx={ctx} />
          {offerAI && !ctx.age && !waiting && (
            <p className="notice">
              {t(
                'AI 备课前请选择具体年龄。本机模板可用全部年龄。',
                'Choose an age for AI planning. Local templates work for all ages.',
              )}
            </p>
          )}
          {noGoal && (supported || offerAI) && !form.custom.trim() && (
            <p className="notice">{t('先选一个目标，或自己写一个。', 'Choose or write a goal first.')}</p>
          )}
          {ctx.owner.pending ? (
            <div className="skeleton generate" role="status">
              {t('备课选项加载中……', 'Loading lesson options…')}
            </div>
          ) : (
            <>
              {supported && (
                <details key={topic} className="templatePreview">
                  <summary>{t('查看本机模板大纲和选项', 'See outline and choices')}</summary>
                  <strong>{preview.title}</strong>
                  {preview.lines.map((line, i) => (
                    <div key={i}>
                      <p>{line}</p>
                      <PlanChoices book={preview} index={i} t={(zh, english) => (form.en ? english : zh)} />
                    </div>
                  ))}
                </details>
              )}
              {offerAI && (
                <>
                  <p className="note">
                    {t(
                      '确认后 AI 将重新设计标题、四步大纲、互动和封面。封面使用站内图材合成，不占插画额度。',
                      'After confirmation, AI designs a new title, outline, activities and cover. The cover uses site artwork and no illustration credits.',
                    )}
                  </p>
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
                    <CheckField
                      type="checkbox"
                      disabled={waiting || unavailable}
                      checked={allow}
                      onChange={(e) => consent(e.target.checked)}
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
                      '超时不重复发送。失败释放课名额，已用文字请求不退。结果暂存约一小时，本机保存后清除暂存。',
                      'No replay on timeout. Failed lessons release the slot, but used text requests still count. Results are buffered for up to an hour or until saved.',
                    )}
                  </p>
                </>
              )}
              {!live ? (
                <Button
                  variant="primary"
                  className="generate"
                  disabled={waiting}
                  onClick={() => {
                    ctx.setQuestion(topic)
                    ctx.go('home')
                  }}
                >
                  <Sparkle />
                  {ctx.familyTrial.state === 'ready'
                    ? t('去首页定制 AI 课', 'Create an AI lesson on Home')
                    : t('去首页按难点组课', 'Plan by difficulty on Home')}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  className="generate modelAction quotaLocked"
                  disabled={
                    !offerAI ||
                    waiting ||
                    noGoal ||
                    !ctx.age ||
                    !allow ||
                    !!planBlock ||
                    unavailable ||
                    ctx.owner.unreachable
                  }
                  onClick={() => generate(true)}
                >
                  <Sparkle weight="fill" />
                  {waiting
                    ? t('AI 正在设计课堂……', 'Creating AI lesson…')
                    : freeOnly
                      ? ctx.owner.session?.quota?.textRemaining === 0
                        ? t('AI 不可用 · 本月文字剩余 0 次', 'AI unavailable · 0 text requests left')
                        : t('AI 备课暂不可用', 'AI lessons unavailable')
                      : t('AI 生成全新课堂', 'Create new AI lesson')}
                </Button>
              )}{' '}
              <Button
                variant="secondary"
                className="generate localAction"
                disabled={waiting || (supported && noGoal)}
                onClick={() => {
                  if (supported) generate(false)
                  else {
                    setDraft(topic)
                    setModal('topic')
                  }
                }}
              >
                <NotePencil />
                {!supported
                  ? t('选择有本机模板的主题', 'Browse local templates')
                  : t('用模板备课 · 不调用 AI', 'Use lesson template · No AI')}
              </Button>
              {offerAI ? (
                <div className="aiPlan">
                  {waiting && (
                    <p role="status">
                      {t(
                        '本标签页刷新后会自动续查，完成后存入我的内容。',
                        'Refresh this tab to resume. Your draft goes to My content.',
                      )}
                    </p>
                  )}
                  {(ctx.owner.unreachable || unavailable) && (
                    <Button variant="link" onClick={ctx.owner.refresh}>
                      {t('重新检查服务', 'Check service again')}
                    </Button>
                  )}
                </div>
              ) : freeOnly ? (
                <details className="pausedPlan">
                  <summary>{t('AI 备课暂不可用 · 查看额度', 'AI lessons unavailable · View limits')}</summary>
                  <Quota ctx={ctx} kind="plan" />
                </details>
              ) : (
                <p className="note planNote">
                  {t(
                    '本机模板可编辑。家庭专属课请从首页开始。',
                    'Edit templates here. Start personal lessons on Home.',
                  )}
                </p>
              )}
              {sampleId && !waiting && (
                <Button
                  type="button"
                  variant="link"
                  className="seeSample"
                  onClick={() => {
                    go('inquiry', sampleId)
                  }}
                >
                  {t('另看相关互动样课', 'See a related sample lesson')}
                  <ArrowRight />
                </Button>
              )}
              <ErrorNote>{problem}</ErrorNote>
            </>
          )}
          {live && !waiting ? (
            <details className="howAIWorks">
              <summary>{t('团团会怎样教？', 'How the AI lesson adapts')}</summary>
              <p>
                {t(
                  'AI 备好两种教法和各自的追问，家长都能查看。团团只在本机根据操作换路，不上传作答。',
                  'AI prepares two paths and follow-up questions for you to review. The device chooses a path without uploading your child’s answers.',
                )}
              </p>
            </details>
          ) : null}
        </section>
      </div>
      {modal && (
        <Dialog
          t={t}
          title={modal === 'topic' ? t('换个主题', 'Choose a topic') : t('自己写目标', 'Set a learning goal')}
          close={() => setModal('')}
        >
          <form onSubmit={apply}>
            <p className="templateScope" id="topicScope">
              {t(
                '本机模板仅覆盖部分主题，题目固定。',
                'Local templates cover selected topics and have fixed questions.',
              )}{' '}
              {offerAI
                ? t(
                    '其他主题可填写目标后用 AI 定制。',
                    'For other topics, write a goal to request an AI lesson.',
                  )
                : t(
                    'AI 定制暂不可用。可从下方选题。',
                    'Custom AI lessons are unavailable. Choose a topic below.',
                  )}
            </p>
            <label>
              {modal === 'topic'
                ? t('自定义主题', 'Your own topic')
                : t('希望孩子能做到什么？', 'What will your child be able to do?')}
              <TextField
                data-first
                aria-describedby="topicScope topicMatch"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-invalid={size(draft) > 110}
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
                'Use a fictional topic or character. Leave out personal details.',
              )}
            </p>
            <div id="topicMatch" className="topicMatch" role="status">
              {match &&
                (match.kind === 'unavailable' ? (
                  t(
                    '没有匹配的本机模板，不会生成示例课。',
                    'No matching template. No sample lesson will be created.',
                  )
                ) : (
                  <>
                    <strong>
                      {t('匹配模板', 'Matching template')} · {match.title}
                    </strong>
                    <span>{match.goals[0]}</span>
                  </>
                ))}
              <span>
                {lessonAgeLabel({ allAges: !ctx.age, ageYears: ctx.age }, en)} ·{' '}
                {draftLanguage ? t('英文授课', 'Taught in English') : t('中文授课', 'Taught in Mandarin')}
              </span>
            </div>
            <small className="inputCount">
              {size(draft)} / 110 {size(draft) > 110 && t('请缩短主题', 'Shorten the topic')}
            </small>
            <Button type="submit" variant="primary" disabled={!draft.trim() || size(draft) > 110}>
              {match?.kind === 'unavailable' && !offerAI
                ? t('保留主题，不生成', 'Keep topic only')
                : t('确定', 'Apply')}
            </Button>
          </form>
          {modal === 'topic' && (
            <div className="themes">
              {pickerTopics.map((item, i) => {
                const name = say(form.en, item)
                return (
                  <Button key={i} onClick={() => selectTopic(name, form.en)}>
                    <LessonCover lang={form.en} compact book={profile(name, form.en, form.older)} />
                    {name}
                    <CaretRight />
                  </Button>
                )
              })}
            </div>
          )}
        </Dialog>
      )}
    </main>
  )
}
function Heading({ ctx, back, label, title, children }) {
  return (
    <>
      <Button className="back" onClick={back}>
        <ArrowLeft />
        {label}
      </Button>
      <div className="spread">
        <h1>{title}</h1>
        {children}
      </div>
    </>
  )
}
function focusTransfer() {
  const scene = document.getElementById('transferScene')
  scene?.focus({ preventScroll: true })
  scene?.scrollIntoView({ block: 'center' })
}
// Stored lessons have four authored lines. Project the optional practice board
// into its own position for review without modifying what is saved or synced.
function reviewSteps(b, lines = b.lines) {
  if (!familyBlockComparison(b))
    return lines.map((line, i) => ({
      stage: (b.coach ? coachStages : sceneNames)[i],
      line: stepPrompt(line, i),
      task: b.tasks?.[i - 1],
    }))
  const [first, check] = b.tasks
  return [
    { line: lines[0] + ' ' + b.coach.question, question: b.coach.question, board: first },
    { line: lines[1], task: first, board: first },
    { ...practiceBoard(b), board: b.coach.support.task },
    { line: lines[2], task: check, board: check },
    blockReflection(b),
  ].map((step, i) => ({
    ...step,
    stage: i === 2 ? blockPracticeLabel : practiceStages[i],
  }))
}

function LessonSequence({ b, t, steps, review = false }) {
  const targets = classroomTargets(b)
  const blockRoute = blockRouteNote(b, t)
  if (blockRoute) {
    return (
      <section className="lessonSequence">
        <h3>{t('题目与答案', 'Questions and answers')}</h3>
        {steps.map(({ stage, question, line, task }, i) => (
          <p key={i}>
            <span className="sceneNumber">{stepLabel(i, steps, b.en)}</span>{' '}
            <strong>{say(b.en, stage)}</strong>{' '}
            · {question || line}
            {task && (
              <>
                <br />
                {t('答案', 'Answer')} · {taskAnswer(task, t)}
              </>
            )}
          </p>
        ))}
        <p>{blockRoute}</p>
      </section>
    )
  }
  if (!targets.length && !review) return null
  const labels = [
    t('起始题', 'First activity'),
    t('可选分步题', 'Optional practice'),
    t('独立验证', 'Independent check'),
  ]
  if (!targets.length) {
    const playback = { ...b, lines: b.lines.map(stepPrompt) }
    const rows = [
      nextScene(playback, 0, false, false),
      practiceBoard(playback),
      nextScene(playback, 1, false, false),
    ]
    return (
      <section className="lessonSequence">
        <h3>{t('题目与答案', 'Questions and answers')}</h3>
        {rows.map(({ task, line, intro }, i) => (
          <p key={i}>
            <strong>{labels[i]}</strong> · {task.initialEach ? intro + ' ' : ''}
            {line}
            <br />
            {t('答案', 'Answer')} · {taskAnswer(task, t)}
          </p>
        ))}
      </section>
    )
  }
  const tasks = [b.tasks[0], b.coach.support.task, b.tasks[1]]
  return (
    <section className="lessonSequence">
      <h3>{t('这节课会做哪些题？', 'Questions in this lesson')}</h3>
      <ol>
        {targets.map((value, i) => (
          <li key={i}>
            <span>{labels[i]}</span>
            <b>{review && tasks[i].workshop.type !== 'clock' ? value + ' = ' + solution(tasks[i]) : value}</b>
          </li>
        ))}
      </ol>
      <p>
        {t(
          '首答正确或只错一次就自己改对，会跳过 ' +
            targets[1] +
            '，直接做 ' +
            targets[2] +
            '。用提示、看示范、答错两次或跳过起始题，才会先做分步题。',
          'A correct first try or one self-correction skips ' +
            targets[1] +
            ' and goes straight to ' +
            targets[2] +
            '. A hint, a demonstration, two misses or skipping the first activity adds the practice step.',
        )}
      </p>
    </section>
  )
}
function ConfirmStart({ ctx, source, t, disabled }) {
  return (
    <Button
      variant="primary"
      disabled={disabled}
      onClick={() => {
        if (ctx.storeLesson({ ...source, ready: true })) ctx.go('play', source.id)
      }}
    >
      <CheckCircle />
      {t('确认并开始上课', 'Confirm & start lesson')}
    </Button>
  )
}
export function Outline({ ctx, b: source }) {
  const b = classroomLesson(source)
  const family = b.familyTrial && b.origin === 'model'
  const { go, storeLesson } = ctx
  const t = (zh, en) => (b.en ? en : zh)
  const [lines, setLines] = useState(b.lines)
  const [edit, setEdit] = useState(-1)
  const [draft, setDraft] = useState('')

  const changed = lines.map((x, j) => (j === edit ? draft.trim() : x))
  const blocks = familyBlockComparison(b)
  // Older comparison drafts only stored the combined brief. Their checked
  // practice goal retains the requested counting limit without the parent note.
  const checkedGoal = blocks && b.coach?.paths?.practice?.goal
  const objective =
    (family && typeof b.teachingGoal === 'string' && b.teachingGoal) ||
    (checkedGoal && !b.custom?.endsWith(checkedGoal) && checkedGoal) ||
    goalOf(b)
  const steps = reviewSteps(b, lines)
  const testIndex = steps.length - 2
  const invalidOpening = blocks && edit === 0 && !checkedCountLesson({ ...source, lines: changed })
  function save() {
    if (invalidOpening) return
    if (!storeLesson({ ...source, lines: changed, ready: false })) return
    setLines(changed)
    setEdit(-1)
  }
  function build() {
    go('preview', b.id)
  }
  const heading = (
    <>
      <Heading
        ctx={ctx}
        label={t('修改主题与目标', 'Change topic or goal')}
        back={() => ctx.planAgain(b)}
        title={t('课程大纲', 'Lesson outline')}
      />
      <p className="subtitle">
        {topicOf(b)} · {lessonAgeLabel(b, b.en)} · {t('中文', 'English')}
      </p>
      <div className="outlineCover">
        <LessonCover book={b} />
        <div>
          <h2>{titleOf(b)}</h2>
          <p>
            {b.origin === 'adaptive'
              ? t('本机智能组课 · 按练习重点编排', 'On-device planning · Tailored to the selected focus')
              : isLocal(b)
                ? t('本机模板 · 未调用 AI', 'Local template · No AI used')
                : b.tasks?.[0]?.lab === 'share'
                  ? t(
                      'AI 设计课题与情境 · 题量、答案和分步由程序验算',
                      'AI lesson design · Sharing steps and results use verified arithmetic',
                    )
                  : t('AI 生成 · 封面为模型选材排版', 'AI lesson · Cover designed with site artwork')}
          </p>
        </div>
      </div>
      {b.oneSentence && <strong>{t('本次教学目标', 'Your teaching goal')}</strong>}
      <p className="objective">
        <Plant weight="duotone" />
        {objective}
      </p>
      {family && b.skipSavedInterest === true && (
        <p className="note">
          {t('本课未使用档案里的兴趣和兴趣目标。', 'This lesson did not use saved interests or interest goals.')}
        </p>
      )}
    </>
  )
  const details = (
    <>
      <p className="note">
        {b.origin === 'adaptive'
          ? t(
              '本机生成，请先核对题量、问题和提示。',
              'Compiled on device. Review quantities, prompts and hints.',
            )
          : !isLocal(b) && b.tasks
            ? t(
                'AI 生成 · 请核对问题、选项和答案，再交给孩子。',
                'AI-generated. Check the prompts, choices and answers before use.',
              )
            : b.prompts
              ? t(
                  '亲子讨论课 · 使用本地模板和示例图，可修改引导语。',
                  'Discussion lesson · Local template with sample art. Edit the prompts below.',
                )
              : t('本机互动模板，点击铅笔可改写每一步。', 'Local activities. Edit each step below.')}
      </p>
      {b.coach && !blocks && (
        <p className="note">
          {t(...coachOverview)}
          {t('，需要分步练习时共 5 步。', '. With practice, there are 5 steps.')}
        </p>
      )}
      {!family && <LessonSequence b={b} t={t} steps={steps} />}
      {b.coach && <CoachNotes b={b} t={t} showTransfer={focusTransfer} />}
      <div className="lines" lang={b.en ? 'en' : 'zh-CN'}>
        {steps.map(({ stage, line, board, question, task }, i) => (
          <div
            className="scene"
            key={i}
            tabIndex={i === testIndex ? -1 : undefined}
            id={i === testIndex ? 'transferScene' : undefined}
          >
            {board ? (
              <BlockSpread task={board} label={question || line} />
            ) : b.cover && !b.tasks ? (
              <LessonCover compact book={b} />
            ) : b.tasks || discussionInventory(b, i) ? (
              <LessonArt b={b} index={i} />
            ) : (
              <Picture
                priority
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
                <span className="sceneNumber">{stepLabel(i, steps, b.en)}</span> {say(b.en, stage)}
              </strong>
              {edit === i ? (
                <div className="editable">
                  {task && (
                    <>
                      <p className="note">
                        {t(
                          '这里只修改引导语，题目的数量、选项和答案保持不变。',
                          'This changes the wording only. Check it against the existing task and answer.',
                        )}
                      </p>
                      <TaskSummary task={task} t={t} />
                    </>
                  )}
                  <TextField
                    multiline
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    aria-label={t('引导语', 'Prompt')}
                    maxLength={180}
                  />
                  {invalidOpening && (
                    <p role="alert">
                      {b.tasks[0].scene
                        ? t(
                            '开场要提到题里的两种物品，先不说数量和答案。',
                            'Name both items in the opening. Leave out counts and answers.',
                          )
                        : t(
                            '开场只写小兔带来积木的情境，题目和数量由课堂提供。',
                            'Keep the opening about Bunny bringing blocks. The lesson supplies the question and counts.',
                          )}
                    </p>
                  )}
                  <div className="actions">
                    <Button variant="secondary" disabled={!draft.trim() || invalidOpening} onClick={save}>
                      {t('保存', 'Save')}
                    </Button>
                    <Button onClick={() => setEdit(-1)}>{t('取消', 'Cancel')}</Button>
                  </div>
                </div>
              ) : (
                <>
                  <p>{line}</p>
                  <PlanChoices book={b} index={i} t={t} />
                  {task && <TaskSummary task={task} t={t} />}
                </>
              )}
            </div>
            {edit < 0 && !b.tasks?.[0]?.workshop && (!blocks || i === 0) && (
              <Button
                variant="ico"
                aria-label={t('编辑第 ' + (i + 1) + ' 步', 'Edit step ' + (i + 1))}
                onClick={() => {
                  setDraft(lines[i])
                  setEdit(i)
                }}
              >
                <PencilSimple />
              </Button>
            )}
          </div>
        ))}
      </div>
    </>
  )
  return (
    <main className="sheet">
      {heading}
      {family ? (
        <section>
          <h2>{t('家长确认', 'Parent review')}</h2>
          <LessonSequence b={b} t={t} steps={steps} review />
          <details className="reviewPaths">
            <summary>
              {edit >= 0
                ? t('请先保存或取消编辑', 'Save or cancel your changes first')
                : t('查看完整步骤、提示和分支', 'See all steps, hints and both paths')}
            </summary>
            {details}
          </details>
          <div className="actions">
            <ConfirmStart ctx={ctx} source={source} t={t} disabled={edit >= 0} />
            <Button variant="secondary" disabled={edit >= 0} onClick={build}>
              {t('逐步预览', 'Preview each step')}
              <ArrowRight />
            </Button>
          </div>
        </section>
      ) : (
        <>
          {details}
          <Button variant="primary" disabled={edit >= 0} onClick={build}>
            {t('下一步 · 家长确认', 'Continue to parent review')}
            <ArrowRight />
          </Button>
        </>
      )}
    </main>
  )
}
export function Preview({ ctx, b: source }) {
  const b = classroomLesson(source)
  const { go } = ctx
  const en = b.en
  const t = (zh, english) => (en ? english : zh)
  const blocks = familyBlockComparison(b)
  const steps = reviewSteps(b)
  // Four-step previews use different indices for Test and Reflect.
  const cursor = blocks ? 'blockPreview' : 'preview'
  const [i, set] = usePosition(cursor)
  useCheckpoint(cursor, i)
  const { stage, line, question, board, task } = steps[i]
  const stageName = say(en, stage)
  const tabTitle =
    stepLabel(i, steps, en) + ' ' + stageName + ' · ' + t('家长确认', 'Parent review') + ' · KidBridge'
  React.useEffect(() => {
    document.title = tabTitle
  }, [tabTitle])
  // Also cover replacing a scene or unmounting without a hash transition.
  React.useLayoutEffect(() => stopSpeech, [b.id, i])
  return (
    <main className="sheet">
      <Heading
        ctx={ctx}
        label={t('调整大纲', 'Edit outline')}
        back={() => go('outline', b.id)}
        title={t('家长确认', 'Parent review')}
      />
      <p className="subtitle">
        {t(
          (b.origin === 'adaptive' ? '本机组课。' : isLocal(b) ? '本机模板 · 未调用 AI。' : 'AI 生成。') +
            '请核对题目和答案。家长先做的记录不计入孩子的学习进度。',
          (b.origin === 'adaptive'
            ? 'On-device lesson. '
            : isLocal(b)
              ? 'Local template · No AI used. '
              : 'AI generated. ') +
            'Check the questions and answers. Your attempts are kept separate from your child’s progress.',
        )}
      </p>
      {b.coach && !blocks && (
        <p className="note">
          {t(...coachOverview)}
          {t('，需要分步练习时共 5 步。', '. With practice, there are 5 steps.')}
        </p>
      )}
      <LessonSequence b={b} t={t} steps={steps} />
      {b.coach && (
        <details className="reviewPaths">
          <summary>{t('核对猜想、提示和分支', 'Review predictions and both paths')}</summary>
          <CoachNotes
            b={b}
            t={t}
            showTransfer={(e) => {
              e.currentTarget.closest('details').open = false
              set(steps.length - 2)
              requestAnimationFrame(focusTransfer)
            }}
          />
        </details>
      )}
      <RadioGroup aria-label={t('家长确认步骤', 'Review steps')} className="segments">
        {steps.map(({ stage }, j) => (
          <Radio key={j} checked={i === j} onClick={() => set(j)}>
            {say(en, blocks ? practiceStages[j] : stage)}
          </Radio>
        ))}
      </RadioGroup>
      <section className="preview media" tabIndex={-1} id="transferScene">
        {(i === 0 || !b.tasks) && b.cover ? (
          <LessonCover book={b} />
        ) : board ? (
          <BlockSpread task={board} label={question || line} />
        ) : b.tasks || discussionInventory(b, i) ? (
          <LessonArt b={b} index={i} />
        ) : (
          <Picture
            priority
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
          <p className="littleLabel">
            {stepLabel(i, steps, b.en)} · {stageName}
          </p>
          <h2>{line}</h2>
          <PlanChoices book={b} index={i} t={t} />
          {task && <TaskSummary task={task} t={t} />}
          <Voice preview line={line} en={b.en} t={t} />
        </div>
      </section>
      <div className="actions">
        <Button variant="secondary" onClick={() => go('trial', b.id)}>
          <Play />
          {t('家长先做一遍', 'Check the activities')}
        </Button>
        <ConfirmStart ctx={ctx} source={source} t={t} />
      </div>
    </main>
  )
}

export default function Builder({ view, ...props }) {
  if (view === 'plan') return <Plan {...props} />
  if (view === 'outline') return <Outline {...props} />
  return <Preview {...props} />
}
