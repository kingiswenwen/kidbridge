import { usePosition, useCheckpoint } from './lessonPosition'
import { lessonBlocked } from './quotaText'
import { useDecodedImage } from './imageCache'
import { lessonAge } from './lessonAge'
import React, { useState } from 'react'
import { AgeNotice, Picture, Dialog, ErrorNote, CreationLinks } from './Commons'
import { Voice } from './Voice'
import { stopSpeech } from './speech'

import { Quota, PublicLimits } from './Quota'
import { discussionArt, discussionInventory, topicGoal } from './discussions'
import { problemText } from './catalog'

import { CoachNotes } from './Discovery'
import { matchQuestion, sampleLesson, lessonPicture } from './discoveries'
import { LessonArt, TaskSummary } from './Play'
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
import {
  topics,
  say,
  image,
  goalInstructions,
  sceneNames,
  coachStages,
  coachOverview,
  stepPrompt,
  stepLabel,
  topicOf,
  goalOf,
  titleOf,
  createLesson,
  outline,
} from './lessons'

function Selector({ value, onChange, labels, label }) {
  return (
    <label className="select">
      <select
        autoComplete="off"
        aria-label={label}
        value={Number(value)}
        onChange={(e) => onChange(!!Number(e.target.value))}
      >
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
function PlanCover({ en, t, alt }) {
  const file = 'cover-' + (en ? 'en' : 'zh') + '.webp'
  const [src, retry] = useDecodedImage(
    '/static/kb2-art/' + (matchMedia('(max-width: 800px)').matches ? 'small/' : '') + file,
    true,
  )
  return src ? (
    <img className="hero" width="1165" height="1350" src={src} alt={alt} />
  ) : (
    <div className="hero coverWait" role="status">
      {src === null ? (
        <button className="link" onClick={retry}>
          {t('重新加载封面', 'Retry cover')}
        </button>
      ) : (
        t('封面加载中……', 'Loading cover…')
      )}
    </div>
  )
}
export function Plan({ ctx, form, setForm }) {
  const { en, t, go, storeLesson } = ctx
  const [modal, setModal] = useState('')
  const [draft, setDraft] = useState('')
  const size = (text) => [...text.trim().normalize('NFKC')].length
  const topic = topics[form.index]
  const change = (patch) => {
    if (!waiting) {
      warn('')
      setForm((prev) => ({ ...prev, ...patch, older: lessonAge(ctx.sampleBand, prev) }))
    }
  }
  const preservedGoal = () => form.custom || (!form.topic && form.goalPicked ? goalOf(form) : '')
  const selectTopic = (index) => {
    change({ index, topic: '', custom: preservedGoal(), mode: 0, remix: false })
    setModal('')
  }
  function apply(e) {
    e.preventDefault()
    if (!draft.trim() || size(draft) > 110) return
    if (modal === 'topic') {
      const index = topics.findIndex((item) => item.name.includes(draft.trim()))
      if (index >= 0) return selectTopic(index)
      change({ topic: draft.trim(), custom: preservedGoal(), mode: 0, remix: false })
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
  const noGoal = (!!form.topic && !form.custom.trim()) || size(form.custom) > 110 || size(form.topic) > 110
  const planBlock = lessonBlocked(ctx.owner.session?.quota)
  const unavailable = live && ctx.owner.session?.quota?.guidedLessons !== true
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
      (useModel && (!ctx.age || !live || !allow || unavailable || planBlock || ctx.owner.unreachable))
    )
      return
    const b = createLesson({ ...form, allAges: !ctx.age, custom: form.custom.trim() })
    warn('')
    if (!useModel) {
      if (storeLesson(b)) go('outline', b.id)
      return
    }
    try {
      ctx.generation.start(
        'plan',
        {
          adaptive: true,
          guided: true,
          topic: topicOf(b),
          goal: goalOf(b),
          ageGroup: b.older ? '5-6' : '3-4',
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
            <strong>{t('免费模板，无需登录', 'Free templates · No sign-in')}</strong>
            <button className="link" disabled={ctx.owner.pending} onClick={() => ctx.owner.showLogin(true)}>
              {t('站长登录', 'Owner sign-in')}
            </button>
          </div>
          <details>
            <summary>{t('AI 备课和绘本内测 · 查看额度', 'AI lessons and stories · Beta limits')}</summary>
            <p>
              {t(
                '站长可预览两条教学路线，并逐页审核双语绘本。',
                'Owners can preview both learning paths and review bilingual books page by page.',
              )}
            </p>
            <PublicLimits t={t} />
          </details>
        </aside>
      )}
      {freeOnly && (
        <p className="templateMode">
          {ctx.owner.session.quota?.textRemaining === 0
            ? t('本月文字额度已用完。', 'No text requests left this month.')
            : t('AI 备课暂不可用。', 'AI lessons are unavailable.')}{' '}
          {t(
            '仍可用免费模板备课，内容只保存在这个浏览器。',
            'Free templates still work and stay in this browser.',
          )}
        </p>
      )}
      <div className="plan">
        <div className="book" inert={waiting}>
          {form.index === 0 && !form.topic ? (
            <PlanCover key={String(en)} en={en} t={t} alt={say(en, topic.title)} />
          ) : (
            <figure className={form.topic ? 'topicCover' : ''}>
              {form.topic && sample && !sampleImage ? (
                <LessonArt b={sample} />
              ) : (
                <Picture
                  priority
                  alt=""
                  src={
                    form.topic ? sampleImage || '/static/kb2-art/small/discovery.webp' : image(topic.image)
                  }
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
            {offerAI
              ? t(
                  '选好目标，生成后先核对孩子会遇到的两条路径。',
                  'Set a goal and review both paths before play.',
                )
              : guided
                ? goalInstructions(goalChoices, en)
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
              const Icon = [Plant, form.topic ? Lightbulb : NumberThree, ChatCircleDots][i] ?? Lightbulb
              return (
                <label className="goal" key={i}>
                  <input
                    type="radio"
                    name="goal"
                    checked={form.topic ? form.custom === choice : !form.custom && form.mode === i}
                    onChange={() =>
                      change(form.topic ? { custom: choice } : { mode: i, custom: '', goalPicked: true })
                    }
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
              aria-invalid={size(form.custom) > 110}
              value={form.topic && goalChoices.includes(form.custom) ? '' : form.custom}
              onChange={(e) => change({ custom: e.target.value, goalPicked: false })}
            />
          </label>
          <small className="inputCount">
            {size(form.topic && goalChoices.includes(form.custom) ? '' : form.custom)} / 110{' '}
            {size(form.custom) > 110 && t('请缩短目标', 'Shorten the goal')}
          </small>
          <div className="picks" inert={waiting}>
            <label className="select">
              <select
                autoComplete="off"
                aria-label={t('年龄段', 'Age group')}
                value={ctx.age}
                disabled={waiting}
                onChange={(e) => ctx.setAge(+e.target.value)}
              >
                <option value={0}>{t('全部年龄', 'All ages')}</option>
                {[3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {t(n + ' 岁', 'Age ' + n)}
                  </option>
                ))}
              </select>
              <CaretDown />
            </label>
            <Selector
              label={t('课堂语言', 'Lesson language')}
              labels={en ? ['Chinese', 'English'] : ['中文', '英文']}
              value={form.en}
              onChange={(en) => {
                consent(false)
                change({ en })
              }}
            />
          </div>
          <AgeNotice ctx={ctx} />
          {offerAI && !ctx.age && !waiting && (
            <p className="notice">
              {t(
                'AI 备课前请选择具体年龄。免费模板可用全部年龄。',
                'Choose an age for AI planning. Free templates work for all ages.',
              )}
            </p>
          )}
          {noGoal && !form.custom.trim() && (
            <p className="notice">{t('先选一个目标，或自己写一个。', 'Choose or write a goal first.')}</p>
          )}
          {ctx.owner.pending ? (
            <div className="skeleton generate" role="status">
              {t('备课选项加载中……', 'Loading lesson options…')}
            </div>
          ) : (
            <>
              {offerAI && (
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
              <button
                className="primary generate"
                disabled={
                  waiting ||
                  noGoal ||
                  (offerAI && (!ctx.age || !allow || !!planBlock || unavailable || ctx.owner.unreachable))
                }
                onClick={() => generate(offerAI)}
              >
                {offerAI ? <Sparkle weight="fill" /> : <NotePencil />}
                {waiting
                  ? t('正在设计问题和两条学习路线……', 'Creating outline…')
                  : offerAI
                    ? t('AI 生成分支课堂', 'Create AI lesson')
                    : guided
                      ? t('制作亲子提问卡', 'Make a discussion card')
                      : t('用模板备课', 'Use lesson template')}
              </button>
              {offerAI ? (
                <div className="aiPlan">
                  <button className="link" disabled={waiting || noGoal} onClick={() => generate(false)}>
                    {t('改用本机模板，不占名额', 'Use free template instead')}
                  </button>
                  {waiting && (
                    <p role="status">
                      {t(
                        '本标签页刷新后会自动续查，完成后存入我的内容。',
                        'Refresh this tab to resume. Your draft goes to My content.',
                      )}
                    </p>
                  )}
                  {(ctx.owner.unreachable || unavailable) && (
                    <button className="link" onClick={ctx.owner.refresh}>
                      {t('重新检查服务', 'Check service again')}
                    </button>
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
                    '本机模板可免费编辑，AI 创作限站长内测。',
                    'Free local template. AI creation is in a private owner beta.',
                  )}
                </p>
              )}
              {sampleId && !waiting && (
                <button
                  type="button"
                  className="link seeSample"
                  onClick={() => {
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
                  'AI 备好两种教法和各自的追问，家长都能预览。团团只在本机根据操作换路，不上传作答。',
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
          {modal === 'topic' && (
            <div className="themes">
              {topics.map((item, i) => (
                <button key={i} onClick={() => selectTopic(i)}>
                  <Picture src={image(item.image)} alt="" />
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
                'Custom topics use sample artwork. Leave out personal information.',
              )}
            </p>
            <small className="inputCount">
              {size(draft)} / 110 {size(draft) > 110 && t('请缩短主题', 'Shorten the topic')}
            </small>
            <button className="primary" disabled={!draft.trim() || size(draft) > 110}>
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
function focusTransfer() {
  const scene = document.getElementById('transferScene')
  scene?.focus({ preventScroll: true })
  scene?.scrollIntoView({ block: 'center' })
}
export function Outline({ ctx, b }) {
  const { go, storeLesson } = ctx
  const t = (zh, en) => (b.en ? en : zh)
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
        {topicOf(b)} · {b.allAges ? t('全部年龄', 'All ages') : (b.older ? '5–6' : '3–4') + t(' 岁', ' yrs')}{' '}
        · {t('中文', 'English')}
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
                '使用本地绘本和互动活动，点击铅笔可改写每一步。',
                'This lesson uses a story and activities on this device. Edit each step below.',
              )}
      </p>
      {b.coach && (
        <p className="note">
          {t(...coachOverview)}
          {t('，需要分步练习时共 5 步。', '. With practice, there are 5 steps.')}
        </p>
      )}
      {b.coach && <CoachNotes b={b} t={t} showTransfer={focusTransfer} />}
      <div className="lines" lang={b.en ? 'en' : 'zh-CN'}>
        {lines.map((line, i) => (
          <div
            className="scene"
            key={i}
            tabIndex={i === 2 ? -1 : undefined}
            id={i === 2 ? 'transferScene' : undefined}
          >
            {b.tasks || discussionInventory(b, i) ? (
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
                <span className="sceneNumber">{stepLabel(i, lines, b.en)}</span>{' '}
                {say(b.en, (b.coach ? coachStages : sceneNames)[i])}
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
                  <p>{stepPrompt(line, i)}</p>
                  {b.tasks?.[i - 1] && <TaskSummary task={b.tasks[i - 1]} t={t} />}
                </>
              )}
            </div>
            {edit < 0 && (
              <button
                className="ico"
                aria-label={t('编辑第 ' + (i + 1) + ' 步', 'Edit step ' + (i + 1))}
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
  const { go, storeLesson } = ctx
  const en = b.en
  const t = (zh, english) => (en ? english : zh)
  const [i, set] = usePosition('preview')
  useCheckpoint('preview', i)
  const stageName = say(en, (b.coach ? coachStages : sceneNames)[i])
  const tabTitle = stepLabel(i, b.lines, en) + ' ' + stageName + ' · ' + t('试播', 'Preview') + ' · KidBridge'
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
        title={t('试播与审核', 'Review lesson')}
      />
      <p className="subtitle">
        {t(
          '确认内容适合孩子后再交给孩子。可以先试一试。',
          'Check the lesson before handing it over. Try the activities first.',
        )}
      </p>
      {b.coach && (
        <p className="note">
          {t(...coachOverview)}
          {t('，需要分步练习时共 5 步。', '. With practice, there are 5 steps.')}
        </p>
      )}
      {b.coach && (
        <details className="reviewPaths">
          <summary>{t('核对猜想、提示和分支', 'Review predictions and both paths')}</summary>
          <CoachNotes
            b={b}
            t={t}
            showTransfer={(e) => {
              e.currentTarget.closest('details').open = false
              set(2)
              requestAnimationFrame(focusTransfer)
            }}
          />
        </details>
      )}
      <div className="segments">
        {(b.coach ? coachStages : sceneNames).map((s, j) => (
          <button key={j} aria-pressed={i === j} onClick={() => set(j)}>
            {say(en, s)}
          </button>
        ))}
      </div>
      <section className="preview media" tabIndex={-1} id="transferScene">
        {b.tasks || discussionInventory(b, i) ? (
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
            {stepLabel(i, b.lines, b.en)} · {stageName}
          </p>
          <h2>{stepPrompt(b.lines[i], i)}</h2>
          {b.tasks?.[i - 1] && <TaskSummary task={b.tasks[i - 1]} t={t} />}
          <Voice preview line={stepPrompt(b.lines[i], i)} en={b.en} t={t} />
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

export default function Builder({ view, ...props }) {
  if (view === 'plan') return <Plan {...props} />
  if (view === 'outline') return <Outline {...props} />
  return <Preview {...props} />
}
