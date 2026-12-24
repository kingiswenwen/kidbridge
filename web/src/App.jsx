import { shuffled } from './gameRules'
import { Art, Play as PlayTask, TaskSummary } from './Play'
import { OwnerMenu, useOwner } from './Owner'
import { request, aiEnabled } from './catalog'
import { Subjects } from './Subjects'
import { Stories } from './Stories'
import React, { useState, useEffect, useRef } from 'react'
import {
  Globe,
  PencilSimple,
  Plant,
  NumberThree,
  ChatCircleDots,
  ArrowCounterClockwise,
  CaretDown,
  Sparkle,
  X,
  ArrowRight,
  ArrowLeft,
  Play,
  BookOpen,
  Trash,
  CheckCircle,
  Check,
  NotePencil,
  SpeakerHigh,
  Lightbulb,
  Drop,
  Shovel,
  Leaf,
  Acorn,
  CaretRight,
} from '@phosphor-icons/react'
import {
  topics,
  say,
  image,
  caption,
  sceneNames,
  topicOf,
  goalOf,
  titleOf,
  choose,
  createLesson,
  readData,
  speak,
} from './lessons'

const defaultLang =
  import.meta.env.MODE === 'international' || location.hostname === 'kidbridge.wynsunny.top' ? 'en' : 'zh'
const isEnglish = (new URLSearchParams(location.search).get('lang') || defaultLang) === 'en'
const seed = { index: 0, topic: '', custom: '', mode: 0, older: false, en: isEnglish }
const lessonKey = 'kidbridge-family-courses-v1'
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
function Pop({ title, close, children }) {
  const node = useRef(null)
  useEffect(() => {
    const dlg = node.current
    dlg.showModal()
    return () => dlg.close()
  }, [])
  return (
    <dialog ref={node} onCancel={close} aria-label={title}>
      <div className="spread">
        <h2>{title}</h2>
        <button className="ico" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}

function Plan({ ctx, form, setForm }) {
  const { en, t, go, storeLesson } = ctx
  const [modal, setModal] = useState('')
  const [draft, setDraft] = useState('')
  const topic = topics[form.index]
  const change = (patch) => setForm({ ...form, ...patch })
  const selectTopic = (index) => {
    change({ index, topic: '', custom: '', mode: 0 })
    setModal('')
  }
  function apply(e) {
    e.preventDefault()
    if (!draft.trim()) return
    if (modal === 'topic') {
      const index = topics.findIndex((item) => item.name.includes(draft.trim()))
      if (index >= 0) return selectTopic(index)
      change({ topic: draft.trim(), custom: '', mode: 0 })
    } else change({ custom: draft.trim() })
    setModal('')
  }
  const live = aiEnabled && ctx.owner.session?.ai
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
  async function generate(useModel = false) {
    if (waiting || pending.current) return
    const b = createLesson(form)
    if (useModel) {
      pending.current = true
      wait(true)
      warn('')
      try {
        const quota = await request('quota')
        if (quota.planReason) throw new Error(quota.planReason)
        const data = await request('plan', {
          topic: topicOf(b),
          goal: goalOf(b),
          ageGroup: b.older ? '5-6' : '3-4',
          en: b.en,
        })
        b.lines = data.lines
        b.tasks = data.tasks
        b.title = data.title
        b.illustration = data.illustration
      } catch (e) {
        warn(
          en
            ? 'AI planning is unavailable. You can use the offline plan.'
            : e.message === 'offline'
              ? '服务暂不可用，可使用本地课程。'
              : e.message,
        )
        return
      } finally {
        pending.current = false
        if (mounted.current) wait(false)
      }
    }
    if (!mounted.current) return
    storeLesson(b)
    go('outline', b.id)
  }
  return (
    <main className="plan">
      <div className="book">
        {form.index === 0 && !form.topic ? (
          <img
            className="hero"
            alt={say(en, topic.title)}
            src={'/static/kb2-art/cover-' + (en ? 'en' : 'zh') + '.webp'}
          />
        ) : (
          <figure>
            <img alt="" src={image(topic.image)} />
            <figcaption>{form.topic || say(en, topic.title)}</figcaption>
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
            onChange={(older) => change({ older })}
          />
          <Selector
            label={t('课堂语言', 'Lesson language')}
            labels={en ? ['Chinese', 'English'] : ['中文', '英文']}
            value={form.en}
            onChange={(en) => change({ en })}
          />
        </div>
        <button
          className="primary generate"
          disabled={waiting || (!!form.topic && !form.custom)}
          onClick={() => generate(!!live)}
        >
          <Sparkle weight="fill" />
          {waiting
            ? t('正在生成专属课…', 'Creating…')
            : live
              ? t('用 GPT 生成专属课', 'Create lesson with GPT')
              : t('用模板备课', 'Use lesson template')}
        </button>
        {ctx.owner.session && (
          <div className="aiPlan">
            {live ? (
              <>
                <button
                  className="link"
                  disabled={waiting || (!!form.topic && !form.custom)}
                  onClick={() => generate(false)}
                >
                  {t('改用本地模板', 'Use a local template')}
                </button>
                <p className="note">
                  {t(
                    '仅限站长 · 主题与目标会发送给 OpenAI，不要输入个人信息。',
                    'Private test · Topics and goals are sent to OpenAI. Omit personal information.',
                  )}
                </p>
              </>
            ) : (
              <p className="note">
                {t(
                  '站长已登录。本站实时生成未开放，当前使用本地模板。',
                  'Signed in. This site uses local templates. Live AI is off.',
                )}
              </p>
            )}
            <p role="alert">{problem}</p>
          </div>
        )}
      </section>
      {modal && (
        <Pop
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
                '本地模板使用示例插图；GPT 定制须站长登录并开通。请勿输入个人信息。',
                'Local templates reuse sample art. Private AI requires access. Omit personal details.',
              )}
            </p>
            <button className="primary" disabled={!draft.trim()}>
              {t('确定', 'Apply')}
            </button>
          </form>
        </Pop>
      )}
    </main>
  )
}
function Voice({ line, en, t, auto = false }) {
  const [failed, setFailed] = useState(false)
  function play() {
    setFailed(!speak(line, en))
  }
  useEffect(() => {
    if (auto) play()
    return () => window.speechSynthesis?.cancel()
  }, [line, en])
  return (
    <button className="secondary listen" onClick={play}>
      <SpeakerHigh weight="duotone" />
      {failed ? t('请看字幕', 'Read along') : t('朗读', 'Listen')}
    </button>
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
function Outline({ ctx, b }) {
  const { t, go, storeLesson } = ctx
  const [lines, setLines] = useState(b.lines)
  const [edit, setEdit] = useState(-1)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  function save() {
    const changed = lines.map((x, j) => (j === edit ? draft.trim() : x))
    setLines(changed)
    storeLesson({ ...b, lines: changed, ready: false })
    setEdit(-1)
  }
  function build() {
    setBusy(true)
    timer.current = setTimeout(() => go('preview', b.id), 450)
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
                    ? '/static/kb2-art/beans.webp'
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
      <button className="primary" disabled={busy || edit >= 0} onClick={build}>
        {busy
          ? t('正在准备场景…', 'Preparing scenes…')
          : t('确认大纲，制作课程', 'Create lesson from outline')}
        <ArrowRight />
      </button>
    </main>
  )
}
function Preview({ ctx, b }) {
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
                ? '/static/kb2-art/beans.webp'
                : image(b.art[i])
            }
            alt={titleOf(b)}
          />
        )}
        <div>
          <h2>{b.lines[i]}</h2>
          {b.tasks?.[i - 1] && <TaskSummary task={b.tasks[i - 1]} t={t} />}
          <Voice line={b.lines[i]} en={b.en} t={t} />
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
            storeLesson({ ...b, ready: true })
            go('play', b.id)
          }}
        >
          <CheckCircle />
          {t('审核好了，交给孩子', 'Approve & start')}
        </button>
      </div>
    </main>
  )
}

function Challenge({ b, step, onResult }) {
  const t = (zh, en) => choose(b, zh, en)
  const [hint, setHint] = useState(false)
  const [won, setWon] = useState(false)
  const [found, setFound] = useState([])
  const counting = b.mode === 1
  const sequence = b.mode === 2
  const seed = !b.index && !b.mode
  const n = b.older ? 5 : 3
  const count = n - (step === 2 ? 1 : 0)
  const [order] = useState(() => shuffled([0, 1]))
  const [nums] = useState(() => shuffled([count + 1, count - 1, count]))
  const [missed, miss] = useState(false)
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
  function help() {
    setHint(true)
    speak(clue, b.en)
  }
  function pick(ok) {
    if (won) return
    if (!ok) {
      miss(true)
      speak(clue, b.en)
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
    onResult()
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
                <button
                  disabled={found.includes(k)}
                  key={k}
                  onClick={() => collect(k)}
                  aria-label={t('第 ' + (k + 1) + ' 个', 'Item ' + (k + 1))}
                >
                  {found.includes(k) ? <Check /> : <Unit weight="duotone" />}
                </button>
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
            <div className="answers">
              {nums.map((m) => (
                <button
                  key={m}
                  disabled={won}
                  className={hint && m === count ? 'target' : ''}
                  onClick={() => pick(m === count, String(m))}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : seed && step === 2 ? (
        <div className="experiment">
          <img
            style={{ transform: order[0] ? 'scaleX(-1)' : 'none' }}
            src="/static/kb2-art/beans.webp"
            alt={t('两颗豆子分别放在干、湿纸巾上', 'Two beans on dry and damp paper towels')}
          />
          {[t('左边', 'Left'), t('右边', 'Right')].map((label, i) => (
            <button
              key={label}
              disabled={won}
              className={mark(order[i])}
              onClick={() => pick(order[i] === 1)}
            >
              <span>{label}</span>
            </button>
          ))}
        </div>
      ) : b.index === 2 && b.mode === 0 && step === 1 ? (
        <div className="water">
          <img src={image(1)} alt={t('团团的围巾', 'Tuantuan’s scarf')} />
          <div className="answers">
            {order
              .map((i) => [t('绿色', 'Green'), t('黄色', 'Yellow')][i])
              .map((color, i) => (
                <button
                  className={mark(order[i])}
                  key={color}
                  disabled={won}
                  onClick={() => pick(order[i] === 1)}
                >
                  <Leaf color={order[i] ? '#efb61c' : '#558b31'} weight="fill" />
                  {color}
                </button>
              ))}
          </div>
        </div>
      ) : seed ? (
        <div className="water">
          {won ? (
            <img src={image(4)} alt={t('小芽', 'A sprout')} />
          ) : (
            <>
              <img src={image(2)} alt={t('种下种子', 'A planted seed')} />
              <div className="answers">
                {order.map((i) => {
                  const I = [Drop, Shovel][i]
                  const label = i ? t('铲子', 'Shovel') : t('水滴', 'Water')
                  return (
                    <button className={mark(i)} key={i} onClick={() => pick(i === correct, label)}>
                      <I weight="duotone" />
                      {label}
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="photos">
          {order
            .map((i) => options[i])
            .map((id, i) => (
              <button
                key={i}
                aria-label={caption(id, b.en)}
                disabled={won}
                className={mark(order[i])}
                onClick={() => pick(order[i] === correct)}
              >
                <img src={image(id)} alt={caption(id, b.en)} />
              </button>
            ))}
        </div>
      )}
      <p aria-live="polite" className="feedback">
        {won ? feedback : hint || missed ? clue : ''}
      </p>
      {won ? (
        <button className="primary" onClick={() => finish()}>
          {t('继续', 'Continue')}
          <ArrowRight />
        </button>
      ) : (
        <div className="actions">
          <button onClick={help} className="secondary">
            <Lightbulb />
            {t('提示', 'Hint')}
          </button>
          <button className="link" onClick={() => finish()}>
            {t('先跳过', 'Skip for now')}
          </button>
        </div>
      )}
    </section>
  )
}
function Lesson({ ctx, b, trial }) {
  const { go } = ctx
  const t = (zh, en) => choose(b, zh, en)
  const [step, setStep] = useState(0)
  const [exit, setExit] = useState(false)
  const guided = !b.tasks && !!(b.topic || b.custom)
  const line = b.lines[step]
  const part = !b.tasks && b.mode === 2 && !guided
  function advance() {
    window.speechSynthesis?.cancel()
    setStep(step + 1)
    window.scrollTo(0, 0)
  }
  function handOver() {
    if (trial) {
      go('preview', b.id)
      return
    }
    go('library')
  }
  return (
    <main className="child">
      <div className="spread">
        <button className="back" onClick={() => setExit(true)}>
          <ArrowLeft />
          {trial ? ctx.t('返回试播', 'End trial') : t('休息一下', 'Take a break')}
        </button>
        <strong>{step < 4 ? step + 1 + ' / 4' : t('完成', 'All done')}</strong>
      </div>
      {step === 4 ? (
        <section className="center">
          <img className="end" src={image(8)} alt="" />
          <h1>{t('谢谢你陪我一起玩！', 'Thanks for playing with me!')}</h1>
          <button className="primary" onClick={handOver}>
            {trial ? ctx.t('返回审核', 'Back to review') : t('交还家长', 'Hand back to a grown-up')}
            <ArrowRight />
          </button>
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
                <img src={image(id)} key={id} alt={caption(id, b.en)} />
              ))}
            </div>
          ) : b.tasks ? (
            <Art name={b.illustration} />
          ) : (
            <img src={image(b.art[step])} alt={caption(b.art[step], b.en)} />
          )}
          <div>
            <span className="tag">{say(b.en, sceneNames[step])}</span>
            <h2>{line}</h2>
            {step === 3 && !b.tasks && b.older && !guided && b.mode === 0 && b.index === 0 && (
              <p>{t('你可以说“因为……所以……”', 'Try saying “because …”')}</p>
            )}
            {guided && step === 1 && <p>{goalOf(b)}</p>}
            <div className="actions">
              <Voice line={line} en={b.en} t={t} auto />
              <button className="primary" onClick={() => advance()}>
                {step === 3 ? t('讲完啦', 'All done') : t('下一步', 'Next')}
                <ArrowRight />
              </button>
            </div>
          </div>
        </section>
      )}
      {exit && (
        <Pop title={t('现在离开课堂？', 'Leave this lesson?')} close={() => setExit(false)}>
          <div className="actions">
            <button className="secondary" onClick={() => go(trial ? 'preview' : 'library', b.id)}>
              {t('离开', 'Leave')}
            </button>
            <button className="primary" onClick={() => setExit(false)}>
              {t('继续', 'Keep going')}
            </button>
          </div>
        </Pop>
      )}
    </main>
  )
}

function Library({ ctx }) {
  const { books, en, t, go } = ctx
  const [remove, setRemove] = useState(null)
  return (
    <main className="sheet">
      <div className="spread">
        <h1>{t('我的课', 'My lessons')}</h1>
        <button className="secondary" onClick={() => go('plan')}>
          <NotePencil />
          {t('备新课', 'Plan a lesson')}
        </button>
      </div>
      <p className="note">
        {t('家庭课程保存在当前浏览器中。', 'Your family lessons are stored in this browser.')}
      </p>
      {books.length === 0 && (
        <Blank
          ctx={ctx}
          message={t('第一节课，从孩子喜欢的主题开始。', 'Start with something your child loves.')}
        />
      )}
      {books.map((b) => (
        <article className="lessonItem" key={b.id}>
          {b.tasks ? <Art name={b.illustration} /> : <img src={image(topics[b.index].image)} alt="" />}
          <div>
            <h2>{titleOf(b)}</h2>
            <p>{goalOf(b)}</p>
            <small>
              {b.tasks ? 'GPT · ' : t('模板 · ', 'Template · ')}
              {b.ready ? t('已审核', 'Approved') : t('草稿', 'Draft')} · {b.en ? 'English' : '中文'} ·{' '}
              {b.older ? '5–6' : '3–4'}
            </small>
            <div className="actions">
              <button className="primary" onClick={() => go(b.ready ? 'play' : 'outline', b.id)}>
                {b.ready ? t('开始上课', 'Start lesson') : t('继续备课', 'Edit plan')}
                <ArrowRight />
              </button>
              {b.ready && !b.topic && !b.custom && !b.tasks && (
                <button className="secondary" onClick={() => go('read', b.id)}>
                  <BookOpen />
                  {t('只听故事', 'Story only')}
                </button>
              )}
              <button className="link" onClick={() => ctx.planAgain(b)}>
                {t('改编', 'Remix')}
              </button>
            </div>
          </div>
          <button className="ico" onClick={() => setRemove(b)} aria-label={t('删除', 'Delete')}>
            <Trash />
          </button>
        </article>
      ))}
      {remove && (
        <Pop title={t('删除这节课？', 'Delete this lesson?')} close={() => setRemove(null)}>
          <p>{titleOf(remove)}</p>
          <div className="actions">
            <button className="secondary" onClick={() => setRemove(null)}>
              {t('取消', 'Cancel')}
            </button>
            <button
              className="primary"
              onClick={() => {
                ctx.drop(remove)
                setRemove(null)
              }}
            >
              {t('删除', 'Delete')}
            </button>
          </div>
        </Pop>
      )}
    </main>
  )
}
function Blank({ ctx, message }) {
  return (
    <div className="empty center">
      <img src={image(4)} alt="" />
      <h2>{message}</h2>
      <button className="primary" onClick={() => ctx.go('plan')}>
        {ctx.t('去备课', 'Plan a lesson')}
        <ArrowRight />
      </button>
    </div>
  )
}
function Reader({ ctx, b }) {
  const [n, setN] = useState(1)
  const [en, setEn] = useState(b.en)
  const { t } = ctx
  return (
    <main className="child">
      <div className="spread">
        <button className="back" onClick={() => ctx.go('library')}>
          <ArrowLeft />
          {t('我的课', 'My lessons')}
        </button>
        <strong>{n} / 8</strong>
        <button className="link" onClick={() => setEn(!en)}>
          <Globe />
          {en ? '中文' : 'English'}
        </button>
      </div>
      <div className="media play">
        <img src={image(n)} alt={caption(n, en)} />
        <div>
          <p className="tag">{say(en, topics[0].title)}</p>
          <h2>{caption(n, en)}</h2>
          <Voice auto line={caption(n, en)} en={en} t={(zh, eng) => (en ? eng : zh)} />
          <div className="actions">
            <button disabled={n === 1} onClick={() => setN(n - 1)} className="secondary">
              <ArrowLeft />
              {en ? 'Back' : '上一页'}
            </button>
            <button className="primary" onClick={() => setN((n % 8) + 1)}>
              {n === 8 ? (en ? 'Again' : '再读一次') : en ? 'Next' : '下一页'}
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </main>
  )
}
export function App() {
  const owner = useOwner()
  const [en, setEn] = useState(isEnglish)
  const [form, setForm] = useState(seed)
  const wasOwner = useRef(false)
  useEffect(() => {
    if (wasOwner.current && !owner.session) {
      setForm({ ...seed, en })
      window.speechSynthesis?.cancel()
    }
    wasOwner.current = !!owner.session
  }, [owner.session, en])
  const [books, setBooks] = useState(() => readData(lessonKey))
  const [route, setRoute] = useState(() => location.hash.slice(1).split('/'))
  const [error, setError] = useState(false)
  const [view, id] = route
  const visibleBooks = books.filter((b) => !b.tasks || owner.session)
  const active = visibleBooks.find((b) => b.id === id)
  const t = (zh, eng) => (en ? eng : zh)
  function go(page, ref) {
    const hash = page + (ref ? '/' + ref : '')
    if (location.hash.slice(1) === hash) window.scrollTo(0, 0)
    else location.hash = hash
  }
  useEffect(() => {
    function nav() {
      window.speechSynthesis?.cancel()
      setRoute(location.hash.slice(1).split('/'))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', nav)
    return () => window.removeEventListener('hashchange', nav)
  }, [])
  useEffect(() => {
    document.documentElement.lang = en ? 'en' : 'zh-CN'
    document.title = t('彩虹桥 · 亲子互动课堂', 'KidBridge · Interactive lessons for families')
  }, [en])
  function write(key, items, update) {
    try {
      localStorage.setItem(key, JSON.stringify(items))
    } catch {
      setError(true)
    }
    update(items)
  }
  const ctx = {
    t,
    en,
    go,
    books: visibleBooks,
    owner,
    storeLesson(book) {
      write(lessonKey, [book, ...books.filter((b) => b.id !== book.id)], setBooks)
    },
    drop(book) {
      write(
        lessonKey,
        books.filter((b) => b.id !== book.id),
        setBooks,
      )
    },
    planAgain(b) {
      setForm({ topic: b.topic, custom: b.custom, mode: b.mode, older: b.older, index: b.index, en: b.en })
      go('plan')
    },
  }
  function lang() {
    const url = new URL(location.href)
    url.searchParams.set('lang', en ? 'zh' : 'en')
    history.replaceState(null, '', url)
    setEn(!en)
    setForm({ ...form, en: !en })
  }
  const nav = [
    ['plan', t('备课', 'Plan')],
    ['library', t('我的课', 'My lessons')],
    ['subjects', t('学科乐园', 'Subjects')],
    ['stories', t('绘本馆', 'Stories')],
    ['activities', t('互动课件', 'Activities')],
  ]
  const selected = ['math', 'pinyin', 'english'].includes(view)
    ? 'subjects'
    : nav.some(([key]) => key === view)
      ? view
      : 'plan'
  const child = active && (['trial'].includes(view) || (active.ready && ['play', 'read'].includes(view)))
  return (
    <div className={en ? 'app en' : 'app'}>
      {!child && !(view === 'stories' && id && id !== 'new') && (
        <header>
          <button className="brand" onClick={() => go('plan')}>
            <img alt="" src="/static/kb2-art/logo.svg" />
            {t('彩虹桥 KidBridge', 'KidBridge')}
          </button>
          <nav>
            {nav.map(([key, title]) => (
              <button aria-current={key === selected ? 'page' : undefined} key={key} onClick={() => go(key)}>
                {title}
              </button>
            ))}
          </nav>
          <button className="lang" onClick={lang}>
            <Globe />
            {t('EN', '中文')}
          </button>
          <OwnerMenu ctx={ctx} />
        </header>
      )}
      {error && (
        <p role="alert">
          {t('无法保存到本机，刷新将丢失这次更改。', 'Storage unavailable. Changes will be lost on reload.')}
        </p>
      )}
      <div key={route.join('/') + Boolean(owner.session)}>
        {view === 'library' ? (
          <Library ctx={ctx} />
        ) : ['subjects', 'math', 'pinyin', 'english', 'activities'].includes(view) ? (
          <Subjects ctx={ctx} view={view} id={id} />
        ) : view === 'stories' ? (
          <Stories ctx={ctx} id={id} />
        ) : active && view === 'outline' ? (
          <Outline b={active} ctx={ctx} />
        ) : active && view === 'preview' ? (
          <Preview ctx={ctx} b={active} />
        ) : child ? (
          view === 'read' ? (
            <Reader ctx={ctx} b={active} />
          ) : (
            <Lesson ctx={ctx} b={active} trial={view === 'trial'} />
          )
        ) : (
          <Plan ctx={ctx} form={form} setForm={setForm} />
        )}
      </div>
      {!child && !id && (
        <footer className="familyFooter">
          <span>{t('课程清单保存在本机浏览器', 'Your lesson list is saved in this browser')}</span>
          <a href="mailto:wenchengliang@wynsunny.cn">wenchengliang@wynsunny.cn</a>
        </footer>
      )}
    </div>
  )
}
