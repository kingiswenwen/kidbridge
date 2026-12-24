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

const isEnglish =
  new URLSearchParams(location.search).get('lang') === 'en' || location.hostname === 'kidbridge.wynsunny.top'
const seed = { index: 0, topic: '', custom: '', mode: 0, older: false, en: isEnglish }
const lessonKey = 'kb-design-courses-1'
const logKey = 'kb-design-journal-1'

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
  function generate() {
    const b = createLesson(form)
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
            src={'/art/cover-' + (en ? 'en' : 'zh') + '.webp'}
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
        <button className="primary generate" disabled={!!form.topic && !form.custom} onClick={generate}>
          <Sparkle weight="fill" />
          {t('生成课程大纲', 'Create lesson outline')}
        </button>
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
                '自定义内容会生成亲子对话提纲，沿用团团的示例插画。请勿输入孩子的个人信息。',
                'Custom prompts use a family discussion template and sample art. Please leave out personal details.',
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
      <p className="objective">
        <Plant weight="duotone" />
        {goalOf(b)}
      </p>
      <p className="note">
        {b.topic || b.custom
          ? t(
              '自定义讨论课 · 本地模板与示例插画，可直接修改引导语。',
              'Discussion lesson · Local template with sample art. Edit the prompts below.',
            )
          : t(
              '本地样课 · 由已有绘本和互动模板组合，可逐幕改写。',
              'Local demo · This plan uses an existing book and activities. Edit each scene below.',
            )}
      </p>
      <div className="lines">
        {lines.map((line, i) => (
          <div className="scene" key={i}>
            <img
              alt=""
              src={
                i === 2 && b.mode === 0 && !b.index && !b.custom && !b.topic
                  ? '/art/beans.webp'
                  : image(b.art[i])
              }
            />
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
                <p>{line}</p>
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
          '确认内容适合孩子后再交给孩子。试播不计入学习档案。',
          'Check the lesson before handing it over. Trial runs stay out of the journal.',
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
        <img
          src={
            i === 2 && b.mode === 0 && !b.index && !b.custom && !b.topic ? '/art/beans.webp' : image(b.art[i])
          }
          alt={titleOf(b)}
        />
        <div>
          <h2>{b.lines[i]}</h2>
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
  const [miss, setMiss] = useState(0)
  const [hint, setHint] = useState(false)
  const [won, setWon] = useState(false)
  const [found, setFound] = useState([])
  const [first, setFirst] = useState('')
  const counting = b.mode === 1
  const sequence = b.mode === 2
  const seed = !b.index && !b.mode
  const n = b.older ? 5 : 3
  const count = n - (step === 2 ? 1 : 0)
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
  function pick(ok, label) {
    if (won) return
    if (!first) setFirst(label)
    if (!ok) {
      setMiss((m) => m + 1)
      help()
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
  function finish(skip) {
    onResult({
      status: skip ? 'skip' : step === 1 && counting ? 'guided' : hint ? 'help' : 'solo',
      miss,
      first,
    })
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
              {[count + 1, count - 1, count].map((m) => (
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
            src="/art/beans.webp"
            alt={t('两颗豆子分别放在干、湿纸巾上', 'Two beans on dry and damp paper towels')}
          />
          {[t('左边', 'Left'), t('右边', 'Right')].map((label, i) => (
            <button key={label} disabled={won} className={mark(i)} onClick={() => pick(i === 1, label)}>
              <span>{label}</span>
            </button>
          ))}
        </div>
      ) : b.index === 2 && b.mode === 0 && step === 1 ? (
        <div className="water">
          <img src={image(1)} alt={t('团团的围巾', 'Tuantuan’s scarf')} />
          <div className="answers">
            {[t('绿色', 'Green'), t('黄色', 'Yellow')].map((color, i) => (
              <button className={mark(i)} key={color} disabled={won} onClick={() => pick(i === 1, color)}>
                <Leaf color={i ? '#efb61c' : '#558b31'} weight="fill" />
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
                {[Drop, Shovel].map((I, i) => {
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
          {options.map((id, i) => (
            <button
              key={i}
              aria-label={caption(id, b.en)}
              disabled={won}
              className={mark(i)}
              onClick={() => pick(i === correct, caption(id, b.en))}
            >
              <img src={image(id)} alt={caption(id, b.en)} />
            </button>
          ))}
        </div>
      )}
      <p aria-live="polite" className="feedback">
        {won ? feedback : hint ? clue : ''}
      </p>
      {won ? (
        <button className="primary" onClick={() => finish(false)}>
          {t('继续', 'Continue')}
          <ArrowRight />
        </button>
      ) : (
        <div className="actions">
          <button onClick={help} className="secondary">
            <Lightbulb />
            {t('提示', 'Hint')}
          </button>
          <button className="link" onClick={() => finish(true)}>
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
  const [records, setRecords] = useState([])
  const [exit, setExit] = useState(false)
  const guided = !!(b.topic || b.custom)
  const line = b.lines[step]
  const part = b.mode === 2 && !guided
  function advance(answer) {
    window.speechSynthesis?.cancel()
    if (answer) setRecords([...records, answer])
    setStep(step + 1)
    window.scrollTo(0, 0)
  }
  function handOver() {
    if (trial) {
      go('preview', b.id)
      return
    }
    const entry = { id: crypto.randomUUID(), idBook: b.id, time: Date.now(), records }
    ctx.log(entry)
    go('recap', entry.id)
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
        !guided ? (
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
          ) : (
            <img src={image(b.art[step])} alt={caption(b.art[step], b.en)} />
          )}
          <div>
            <span className="tag">{say(b.en, sceneNames[step])}</span>
            <h2>{line}</h2>
            {step === 3 && b.older && !guided && b.mode === 0 && b.index === 0 && (
              <p>{t('你可以说“因为……所以……”', 'Try saying “because …”')}</p>
            )}
            {guided && step === 1 && <p>{goalOf(b)}</p>}
            <div className="actions">
              <Voice line={line} en={b.en} t={t} auto />
              <button
                className="primary"
                onClick={() =>
                  advance(guided && [1, 2].includes(step) ? { status: 'family', miss: 0 } : null)
                }
              >
                {step === 3 ? t('讲完啦', 'All done') : t('下一步', 'Next')}
                <ArrowRight />
              </button>
            </div>
          </div>
        </section>
      )}
      {exit && (
        <Pop title={t('现在离开课堂？', 'Leave this lesson?')} close={() => setExit(false)}>
          <p>{t('这次尝试不会记入档案。', 'This attempt will not be recorded.')}</p>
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
          <img src={image(topics[b.index].image)} alt="" />
          <div>
            <h2>{titleOf(b)}</h2>
            <p>{goalOf(b)}</p>
            <small>
              {b.ready ? t('已审核', 'Approved') : t('草稿', 'Draft')} · {b.en ? 'English' : '中文'} ·{' '}
              {b.older ? '5–6' : '3–4'}
            </small>
            <div className="actions">
              <button className="primary" onClick={() => go(b.ready ? 'play' : 'outline', b.id)}>
                {b.ready ? t('开始上课', 'Start lesson') : t('继续备课', 'Edit plan')}
                <ArrowRight />
              </button>
              {b.ready && !b.topic && !b.custom && (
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
        <Pop
          title={t('删除这节课和本课记录？', 'Delete lesson and its records?')}
          close={() => setRemove(null)}
        >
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
const labels = {
  help: ['提示后完成', 'With a hint'],
  solo: ['独立完成', 'Independently'],
  skip: ['跳过', 'Skipped'],
  family: ['亲子共练，未评分', 'Family activity, not graded'],
  guided: ['跟随示范', 'Guided practice'],
  assisted: ['家长帮忙', 'With a parent'],
  mistake: ['误触，不计入建议', 'Accidental tap, excluded'],
}
function Journal({ ctx, entry }) {
  const { go, logs, books, en, t } = ctx
  if (!entry)
    return (
      <main className="sheet">
        <h1>{t('学习档案', 'Learning journal')}</h1>
        {!logs.length && (
          <Blank
            ctx={ctx}
            message={t(
              '孩子体验完第一课，回顾会出现在这里。',
              'Once you finish a lesson, your recap will appear here.',
            )}
          />
        )}
        {logs.map((item) => {
          const b = books.find((x) => x.id === item.idBook)
          return (
            b && (
              <button key={item.id} className="scene item" onClick={() => go('recap', item.id)}>
                <img alt="" src={image(b.art[0])} />
                <div>
                  <strong>{titleOf(b)}</strong>
                  <p>{goalOf(b)}</p>
                  <small>{new Date(item.time).toLocaleString(en ? 'en-US' : 'zh-CN')}</small>
                </div>
                <CaretRight />
              </button>
            )
          )
        })}
      </main>
    )
  const b = books.find((x) => x.id === entry.idBook)
  const revisit = entry.records.findIndex((x) => ['help', 'skip', 'assisted'].includes(x.status))
  const unverifiable = entry.records.some((x) => ['mistake', 'family'].includes(x.status))
  const nextHint =
    b.topic || b.custom
      ? t('下次换一件生活里的物品，再试试同一个目标。', 'Bring a familiar object to the next discussion.')
      : b.mode === 1
        ? t(
            '用餐桌上的勺子再数一次，每碰一把只数一个数。',
            'Count spoons together, touching each one just once.',
          )
        : b.mode === 2
          ? t(
              '下次只看两幅画，先让孩子指出哪件事发生在前面。',
              'Use two pictures and ask what happened first.',
            )
          : [
              t(
                '下次给盆栽浇水前，问孩子哪一盆的土更干。',
                'Before watering a plant, ask which pot has drier soil.',
              ),
              t(
                '散步时找一片绿叶和一片黄叶，看看有什么不同。',
                'Look for one green and one yellow leaf on a walk.',
              ),
              t('一起找找家里和围巾颜色相同的物品。', 'Find an object at home that matches the scarf.'),
            ][b.index]
  function amend(i, status) {
    const records = entry.records.map((r, j) =>
      i === j ? { ...r, original: r.original || r.status, status: status || r.original } : r,
    )
    ctx.log({ ...entry, records })
  }
  return (
    <main className="sheet">
      <Heading
        ctx={ctx}
        label={t('学习档案', 'Learning journal')}
        back={() => go('journal')}
        title={t('这节课的发现', 'Today’s discoveries')}
      />
      <p className="objective">
        {titleOf(b)} · {goalOf(b)}
      </p>
      {entry.records.map((r, i) => (
        <div className="evidence" key={i}>
          <div className="spread">
            <strong>{say(en, sceneNames[i + 1])}</strong>
            <strong>{say(en, labels[r.status])}</strong>
          </div>
          <p>{b.lines[i + 1]}</p>
          {r.first && (
            <p className="note">
              {t('第一次选择', 'First choice')} · {r.first}
            </p>
          )}
          <label>
            {t('家长补充', 'Parent note')}{' '}
            <select
              aria-label={t('修正第 ' + (i + 1) + ' 次记录', 'Correct activity ' + (i + 1))}
              value={['assisted', 'mistake'].includes(r.status) ? r.status : ''}
              onChange={(e) => amend(i, e.target.value)}
            >
              <option value="">{t('按原记录', 'As recorded')}</option>
              <option value="assisted">{t('我帮忙了', 'I helped')}</option>
              <option value="mistake">{t('这次是误触', 'Accidental tap')}</option>
            </select>
          </label>
        </div>
      ))}
      <section className="next">
        <h2>{t('下次怎么陪孩子？', 'What could we try next?')}</h2>
        <p>
          {revisit >= 0
            ? nextHint
            : unverifiable
              ? t(
                  '独立尝试的记录还不够。可以换个场景，请孩子再讲一次。',
                  'Try in another setting before drawing conclusions.',
                )
              : t(
                  '孩子这次独立完成了新例子。下次可以换个目标，看看能否讲给家人听。',
                  'Your child tried the new example independently. Invite them to tell the story next time.',
                )}
        </p>
        <button
          className="primary"
          onClick={() =>
            ctx.planAgain(revisit >= 0 || unverifiable ? b : { ...b, mode: b.mode === 2 ? 0 : 2 })
          }
        >
          {t('按这次表现准备下一课', 'Plan the next lesson')}
          <ArrowRight />
        </button>
      </section>
      <button
        className="link"
        onClick={() => {
          if (window.confirm(t('仅删除本次记录？', 'Delete this record?'))) {
            ctx.erase(entry.id)
            go('journal')
          }
        }}
      >
        {t('删除本次记录', 'Delete this record')}
      </button>
    </main>
  )
}
export function App() {
  const [en, setEn] = useState(isEnglish)
  const [form, setForm] = useState(seed)
  const [books, setBooks] = useState(() => readData(lessonKey))
  const [logs, setLogs] = useState(() => readData(logKey))
  const [route, setRoute] = useState(() => location.hash.slice(1).split('/'))
  const [error, setError] = useState(false)
  const [view, id] = route
  const active = books.find((b) => b.id === id)
  const entry = logs.find((entry) => entry.id === id)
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
    document.title = t('彩虹桥 · 家长备课', 'KidBridge · Plan a lesson')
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
    books,
    logs,
    storeLesson(book) {
      write(lessonKey, [book, ...books.filter((b) => b.id !== book.id)], setBooks)
    },
    log(item) {
      write(
        logKey,
        [item, ...logs.filter((r) => r.id !== item.id)].sort((a, b) => b.time - a.time),
        setLogs,
      )
    },
    erase(key) {
      write(
        logKey,
        logs.filter((r) => r.id !== key),
        setLogs,
      )
    },
    drop(book) {
      write(
        lessonKey,
        books.filter((b) => b.id !== book.id),
        setBooks,
      )
      write(
        logKey,
        logs.filter((r) => r.idBook !== book.id),
        setLogs,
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
    ['journal', t('学习档案', 'Learning journal')],
  ]
  const selected = view === 'library' ? 'library' : ['journal', 'recap'].includes(view) ? 'journal' : 'plan'
  const child = active && (['trial'].includes(view) || (active.ready && ['play', 'read'].includes(view)))
  return (
    <div className={en ? 'app en' : 'app'}>
      {!child && (
        <header>
          <button className="brand" onClick={() => go('plan')}>
            <img alt="" src="/art/logo.svg" />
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
        </header>
      )}
      {error && (
        <p role="alert">
          {t('无法保存到本机，刷新将丢失这次更改。', 'Storage unavailable. Changes will be lost on reload.')}
        </p>
      )}
      <div key={route.join('/')}>
        {view === 'library' ? (
          <Library ctx={ctx} />
        ) : view === 'journal' || view === 'recap' ? (
          <Journal ctx={ctx} entry={entry} />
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
    </div>
  )
}
