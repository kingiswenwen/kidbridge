import { Button, Dropdown, TextField } from './Controls'
import { CaretDown, Notebook } from '@phosphor-icons/react'
import { directions, learners } from './learning'
import { topicLanguage } from './lessonLanguage'
import { subjectOf } from './topicSubjects'
import { homeChoice } from './access'
import { thumbnail } from './artPreviews'
import { reasonText } from './catalog'
import { readingAction } from './readingProgress'
import { BookImage, coverFor } from './BookImage'
import React from 'react'

import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Play,
  Sparkle,
  Shuffle,
  PencilSimple,
} from '@phosphor-icons/react'
import { AgeNotice, Picture, SubjectCards } from './Commons'
import { Voice } from './Voice'
import { ShareSetup } from './ShareSetup'
import { FamilyJobNotice } from './Generation'
import { shareQuestion, topicsToTry, matchQuestion, sampleLesson, artPath } from './discoveries'
import { featured, title } from './catalog'
import { recording } from './narration'

// Match the native image preload. A failed or stalled primary request can
// never replace a successful alternate, even when events arrive out of order.
const heroSources = [artPath('fast/discovery'), artPath('small/discovery')]
function HeroArt({ t }) {
  const [attempt, retry] = React.useState(0)
  return <HeroAttempt key={attempt} attempt={attempt} t={t} retry={() => retry((n) => n + 1)} />
}
function HeroAttempt({ t, attempt, retry }) {
  const [winner, show] = React.useState(null)
  const [alternate, startAlternate] = React.useState(false)
  const [errors, mark] = React.useState(0)
  const [stalled, timeout] = React.useState(false)
  React.useEffect(() => {
    if (winner !== null) return
    const hedge = setTimeout(() => startAlternate(true), 2500)
    const manual = setTimeout(() => timeout(true), 16000)
    return () => {
      clearTimeout(hedge)
      clearTimeout(manual)
    }
  }, [winner])
  return (
    <>
      {heroSources.map((src, i) => {
        if (winner !== null ? winner !== i : i && !alternate) return null
        return (
          <img
            key={src}
            src={attempt ? src + '?retry=' + attempt : src}
            width={680}
            height={545}
            fetchPriority="high"
            hidden={winner !== i}
            onLoad={() => show((previous) => previous ?? i)}
            onError={() => {
              mark((previous) => previous | (1 << i))
              startAlternate(true)
            }}
            alt={t('团团从绿皮书里探出头，用放大镜观察小芽', 'Tuantuan examines a sprout on a pop-up book')}
          />
        )
      })}
      {winner === null && (
        <div className="heroPending" role="status">
          <img src={thumbnail(heroSources[0])} alt="" width="680" height="545" />
          {errors === 3 || stalled ? (
            <Button type="button" variant="link" onClick={retry}>
              {t('重新加载插画', 'Retry illustration')}
            </Button>
          ) : (
            <span className="offscreen">{t('插画加载中……', 'Loading illustration…')}</span>
          )}
        </div>
      )}
    </>
  )
}

const PersonalLesson = React.lazy(() =>
  import('./PersonalLesson').then((m) => ({ default: m.PersonalLesson })),
)
const DeviceLesson = React.lazy(() => import('./PersonalLesson').then((m) => ({ default: m.DeviceLesson })))
const TutorDemo = React.lazy(() => import('./PersonalLesson').then((m) => ({ default: m.TutorDemo })))
const topicsForAge = (age) =>
  topicsToTry.filter((topic) => !age || (featured.find((b) => b.id === topic.book)?.age ?? 3) <= age)
function QuestionDesk({ ctx }) {
  const { t, en, go, age, live } = ctx
  const suggestions = topicsForAge(age)
  const [panel, openPanel] = React.useState('')
  const questionField = React.useRef(null)
  const submittedHere = React.useRef(false)
  const [editOptions, setEditOptions] = React.useState(ctx.familyRequest?.options.editOptions ?? false)
  const latest = ctx.learning.records[0]
  const busy = ctx.generation.busy('plan')
  const generating = ctx.familyRequest?.state === 'running'
  // Reveal new feedback only for a submission made on this visit. Polls,
  // restored tickets and a parent who has scrolled away must not move the page.
  React.useLayoutEffect(() => {
    if (!submittedHere.current || !ctx.familyRequest) return
    if (ctx.familyRequest.state === 'failed') submittedHere.current = false
    const form = questionField.current?.form
    const button = form?.querySelector('.quickGenerate')?.getBoundingClientRect()
    const notice = form?.querySelector('.familyJob')
    if (!notice || !button || button.bottom <= 0 || button.top >= window.innerHeight) return
    if (notice.getBoundingClientRect().bottom > window.innerHeight)
      notice.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [ctx.familyRequest?.id, ctx.familyRequest?.state])
  const question =
    ctx.question ??
    (age && age < 5
      ? t('5 个苹果分给 2 位朋友，剩下的怎么办？', 'How can two friends share five apples?')
      : t('8 根香蕉分给 3 位朋友，剩下的也要分吗？', 'How can 3 friends share 8 bananas equally?'))
  const set = ctx.setQuestion
  // Keep even the first displayed question stable when the family changes age elsewhere.
  React.useEffect(() => {
    if (ctx.question == null) set(question)
  }, [ctx.question, question])
  const value = question.trim()
  const size = [...value.normalize('NFKC')].length
  const match = size <= 110 && matchQuestion(value)
  const ref = match && (!subjectOf(value) || match.startsWith('share-')) && match
  const needCounts =
    !ref &&
    shareQuestion(value) &&
    /[0-9０-９零一二三四五六七八九十两]|苹果|草莓|香蕉|花朵|橙子|树叶|分盘|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|apples?|oranges?|strawberr(?:y|ies)|bananas?|flowers?|leaves|leaf)\b/i.test(
      value,
    )
  const sample = ref && sampleLesson(ref, en, ctx.lessonOlder)
  const active = suggestions.findIndex((o) => o.name.includes(value))
  const tailored = !!sample && (active >= 0 || ref.startsWith('share-'))
  const quota = ctx.owner.session?.quota
  const state = ctx.familyTrial.state
  const family = !ctx.owner.session && (state === 'ready' || busy || !!ctx.familyRequest)
  const checking = ctx.aiCapable && !ctx.owner.session && state === 'checking'
  const [slowAccess, setSlowAccess] = React.useState(false)
  React.useEffect(() => {
    if (!checking) {
      setSlowAccess(false)
      return
    }
    const timer = setTimeout(() => setSlowAccess(true), 1600)
    return () => clearTimeout(timer)
  }, [checking])
  const canPlan = ref && ref.startsWith('share-')
  const blocked = ctx.noLessons
  const blockMessage =
    blocked &&
    (ctx.owner.unreachable || !quota
      ? t('暂时无法核对可用名额。', 'Availability could not be checked.')
      : quota.textRemaining === 0
        ? t('本月文字额度已用完。', 'No text requests left this month.')
        : reasonText(quota.planReason, t) ||
          (quota.planRemaining === 0
            ? t('今日备课名额已用完。', 'No lesson slots left today.')
            : t('AI 备课暂不可用。', 'AI lessons unavailable.')))
  const action = homeChoice({ live: live || family || checking, blocked, tailored })
  const inline = action === 'ai' && !ctx.owner.session && (!busy || generating)
  React.useEffect(() => {
    if (inline || checking || busy || panel) return
    if (ctx.recommendation?.topic === value && (family || (live && !blocked))) openPanel('ai')
  }, [ctx.recommendation, checking, busy, value, panel, family, live, blocked, inline])
  const direct = action === 'sample' && (!canPlan || blocked)
  const prompt = t('孩子卡在哪一步？', 'Where does your child get stuck?')
  const teaching = topicLanguage(value, en)
  const [lookup, setLookup] = React.useState(null)
  const checkTemplate = !!value && size <= 110 && !tailored && !canPlan && action !== 'ai'
  React.useEffect(() => {
    if (!checkTemplate || lookup) return
    let active = true
    import('./planning')
      .then(({ profile }) => {
        if (active) setLookup(() => profile)
      })
      .catch(() => {
        if (active) setLookup(() => () => ({ kind: 'offline' }))
      })
    return () => {
      active = false
    }
  }, [checkTemplate, lookup])
  const matched = checkTemplate && lookup ? lookup(value, teaching, ctx.lessonOlder) : null
  const missing = matched?.kind === 'unavailable' || matched?.kind === 'offline'
  function matchHint() {
    if (!value) return t('写下一个想探索的问题。', 'Type a question to begin.')
    if (size > 110) return t('请先缩短问题。', 'Shorten the question first.')
    if (needCounts && action !== 'ai')
      return t('分盘需选择物品、总数和人数。', 'Choose the item, total and number of friends below.')
    if (checkTemplate && !matched) return t('正在查找模板……', 'Checking templates…')
    if (matched?.kind === 'offline')
      return t(
        '模板加载失败，请检查网络后刷新。',
        'Templates could not load. Check your connection and refresh.',
      )
    if (missing)
      return t('暂无匹配模板。AI 定制暂不可用。', 'No matching template. Custom AI lessons are unavailable.')
    if (matched) return t('本机模板', 'Local template') + ' · ' + matched.title
    if (checking) return ''
    if (canPlan) return t('本机组课，可反复练习', 'Local planning and replay')
    if (direct)
      return blocked
        ? t('样课不占额度', 'Samples do not count toward limits')
        : active >= 0
          ? t('互动样课 · 无需登录', 'Sample lesson · No sign-in')
          : t('本机匹配 · ', 'Local match · ') + sample.title
    return t('请家长先核对内容', 'Review the lesson before starting')
  }
  const open = () =>
    ctx.startTopic(
      value,
      tailored ? sampleLesson(ref, teaching, ctx.lessonOlder).goal : '',
      ctx.lessonOlder,
      teaching,
    )
  return (
    <section className="wonderHero">
      <div className="storybook">
        <HeroArt t={t} />
        <Voice
          t={t}
          en={en}
          label={t('听团团说', 'Meet Tuantuan')}
          line={t(
            '你好呀，我是团团！你先猜一猜，我们再一起动手找答案。',
            'Hi, I’m Tuantuan! Make a guess, then let’s find out together.',
          )}
          className="meetBunny"
        />
      </div>
      <div className="askDesk">
        <div className="littleLabel">
          <Sparkle weight="fill" />{' '}
          {action === 'ai'
            ? t('AI 专属课', 'Personal AI lesson')
            : blocked
              ? t('AI 专属课 · 暂不可用', 'AI lessons · Unavailable')
              : t('家庭专属课', 'Personal lessons')}
        </div>
        <h1>{prompt}</h1>
        <p>
          {t(
            action === 'ai'
              ? '写一句困惑，AI 设计练习和两种教法。请勿填写孩子的姓名或隐私。'
              : '写下分什么、多少个、几个人。本机按难点组课，答错就换个教法。',
            action === 'ai'
              ? 'Describe one difficulty. AI designs an activity and two paths. Leave out personal details.'
              : 'Tell us what to share, how many and with whom. The lesson adapts to mistakes on this device.',
          )}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            // Only the explicit guardian button may send the inline request.
            if (inline || !value || size > 110) return
            if (action === 'ai') {
              if (!busy) openPanel('ai')
              return
            }
            if (canPlan && !direct) openPanel('device')
            else if (direct) go('inquiry', ref)
            else open()
          }}
          className="askPaper"
        >
          <div className="questInput">
            <PencilSimple aria-hidden className="editQuestion" />
            <TextField
              ref={questionField}
              multiline
              rows="2"
              value={question}
              readOnly={generating}
              onChange={(e) => set(e.target.value)}
              onFocus={(e) => {
                if (active >= 0 || tailored) e.currentTarget.select()
              }}
              aria-invalid={size > 110}
              aria-label={t('孩子的提问', 'Child’s question')}
              aria-describedby="homeMatch"
              placeholder={t(
                '比如，7 个草莓，两个人怎么分？',
                'How can two friends share seven strawberries?',
              )}
            />
            <Button
              type="button"
              aria-label={t('换个问题', 'Another question')}
              disabled={generating}
              className="shuffleQuestion"
              onClick={() => set(t(...suggestions[(active + 1) % suggestions.length].name))}
            >
              <Shuffle weight="bold" />
              {t('换一个', 'Shuffle')}
            </Button>
            <small className="inputCount" aria-live="polite">
              {size} / 110 {size > 110 && t('请缩短问题', 'Shorten the question')}
            </small>
          </div>
          <div className="questActions">
            <label className="kidAge">
              <Dropdown
                aria-label={t('孩子的年龄', 'Child’s age')}
                value={age}
                disabled={generating}
                onChange={(next) => ctx.setAge(next)}
                options={[
                  [0, t('全部年龄', 'All ages')],
                  ...[3, 4, 5, 6, 7].map((n) => [n, t(n + ' 岁', 'Age ' + n)]),
                ]}
              />
            </label>
            {inline ? (
              <Button variant="link" aria-expanded={editOptions} onClick={() => setEditOptions(!editOptions)}>
                {t(...learners[ctx.learning.index])} · {t('教法与兴趣目标', 'Style & interests')}
                <CaretDown />
              </Button>
            ) : (
              <Button
                loading={busy}
                type="submit"
                variant="primary"
                disabled={busy || !value || size > 110}
                aria-describedby={blocked ? 'homeLimit' : undefined}
              >
                {busy ? (
                  t('AI 设计中……', 'Creating…')
                ) : direct ? (
                  <>
                    <Play weight="fill" />
                    {t('体验互动样课', 'Explore sample')}
                  </>
                ) : (
                  <>
                    <Sparkle weight="fill" />
                    {family || checking
                      ? t('定制 AI 课', 'Create AI lesson')
                      : canPlan && action !== 'ai'
                        ? t('本机智能组课', 'Plan on device')
                        : checkTemplate && (!matched || missing)
                          ? t('查看可用主题', 'View topics')
                          : blocked
                            ? t('使用本机模板', 'Local template')
                            : live
                              ? t('设计 AI 专属课', 'Design AI lesson')
                              : t('设置学习目标', 'Set a goal')}
                  </>
                )}
                <ArrowRight />
              </Button>
            )}
          </div>
          {inline && (
            <React.Suspense fallback={<p role="status">{t('正在准备……', 'Getting ready…')}</p>}>
              <fieldset className="homeSettings" disabled={generating}>
                <PersonalLesson
                  key={ctx.learning.index}
                  ctx={ctx}
                  topic={size <= 110 ? value : ''}
                  close={() => {
                    submittedHere.current = true
                    ctx.clearRecommendation()
                  }}
                  inline
                  editOptions={editOptions}
                />
              </fieldset>
            </React.Suspense>
          )}
          <FamilyJobNotice ctx={ctx} edit={() => questionField.current?.focus()} />
        </form>
        {checking && (
          <div className="familyOffer waitingAccess" aria-live="polite">
            <span>
              {slowAccess &&
                t('连接较慢，可以先写问题。', 'The connection is slow. You can enter a question now.')}
            </span>
          </div>
        )}
        {!ctx.owner.session && !checking && !generating && (
          <div className="familyOffer">
            <span role="status" data-ready={state === 'ready' ? '' : undefined}>
              {{
                ready: ctx.familyTrial.acceptance
                  ? t('AI 备课可用 · 无需登录，可反复生成。', 'AI ready · Create lessons without signing in.')
                  : t(
                      'AI 备课可用 · 免登录，每 28 天可生成 1 节课。',
                      'AI ready · One lesson every 28 days. No sign-in needed.',
                    ),
                used: t(
                  '本期 AI 课已生成。可在“我的内容”反复上课。',
                  'Lesson created. Replay your lesson in My content.',
                ),
                limited: ctx.familyTrial.acceptance
                  ? t(
                      '提交较密集，请在最后一次提交 1 分钟后重新检查。',
                      'Check again one minute after the last request.',
                    )
                  : t(
                      '当前浏览器或网络暂时无法继续生成，请稍后再试。',
                      'Browser or network limit reached. Try again later.',
                    ),
                running: t('AI 课生成中，请在原标签页查看。', 'Generating. Check the original tab.'),
                busy: t('AI 备课繁忙，请稍后再试。', 'AI lessons are busy. Try later.'),
                offline: t(
                  '暂时无法连接云端 AI，仍可本机练习。',
                  'AI is currently unavailable. Local practice is available.',
                ),
              }[state] ||
                t(
                  '云端 AI 暂不可用。本机组课不限次。',
                  'Cloud AI is unavailable. Local lessons are unlimited.',
                )}
            </span>
            {family && !canPlan && !busy && (
              <span>
                {t(
                  '本机智能组课目前仅支持平均分。',
                  'On-device planning currently supports equal sharing only.',
                )}
              </span>
            )}
            {family && canPlan && (
              <Button variant="link" onClick={() => openPanel('device')}>
                {t('也可本机组课', 'Plan locally')}
              </Button>
            )}
            {state === 'used' && (
              <Button variant="link" onClick={() => go('library')}>
                {t('打开我的内容', 'My content')}
              </Button>
            )}
            {['offline', 'busy', 'running', 'limited'].includes(state) && (
              <Button variant="link" onClick={ctx.familyTrial.refresh}>
                {t('重新检查', 'Check again')}
              </Button>
            )}
          </div>
        )}
        <div className="parentEntry">
          <Button className="demoEntry" onClick={() => openPanel('demo')}>
            <span className="pairGlyph" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>
              <strong>{t('平均分，错法不同怎么教？', 'Try adaptive sharing')}</strong>
              <small>{t('30 秒互动演示 · 不调用 AI', '30-second demo · No AI call')}</small>
            </span>
            <ArrowRight />
          </Button>
          <Button className="openProfiles" onClick={() => go('family')}>
            <Notebook weight="duotone" />
            {t('学习档案', 'Profiles')}
          </Button>
        </div>
        {latest && (
          <Button variant="link" className="resumeFocus" onClick={() => go('family')}>
            {t('上次建议', 'Last suggestion')} ·{' '}
            {latest.block
              ? t('配对比较积木', 'Compare blocks in pairs')
              : latest.issue
                ? t(...directions[latest.issue])
                : t('再练平均分', 'Practise sharing')}{' '}
            <ArrowRight />
          </Button>
        )}
        {panel && (
          <React.Suspense fallback={<p role="status">{t('正在准备……', 'Getting ready…')}</p>}>
            {panel === 'device' ? (
              <DeviceLesson ctx={ctx} topic={value} close={() => openPanel('')} />
            ) : panel === 'demo' ? (
              <TutorDemo topic={value} ctx={ctx} close={() => openPanel('')} />
            ) : (
              <PersonalLesson
                ctx={ctx}
                topic={value}
                close={() => {
                  ctx.clearRecommendation()
                  openPanel('')
                }}
              />
            )}
          </React.Suspense>
        )}
        <AgeNotice ctx={ctx} />
        <div className="modeHint">
          <span aria-live="polite" id="homeMatch">
            {matchHint()}
          </span>
          {sample && (
            <Button type="button" variant="link" onClick={() => (!direct ? go('inquiry', ref) : open())}>
              {!direct ? <Play weight="fill" /> : <Sparkle weight="fill" />}
              {!direct
                ? t('体验互动样课', 'Explore sample')
                : blocked
                  ? t('使用本机模板', 'Local template')
                  : t('家长备课', 'Plan a lesson')}
              <ArrowUpRight />
            </Button>
          )}
        </div>
        {blocked && canPlan && (
          <Button variant="link" onClick={() => openPanel('device')}>
            {t('本机智能组课', 'Plan on device')}
          </Button>
        )}
        {blocked && (
          <div id="homeLimit" className="aiUnavailable">
            <Button type="button" disabled>
              <Sparkle />
              {t('AI 备课', 'Plan with AI')}
            </Button>
            <span role="status">{blockMessage}</span>
          </div>
        )}
        {needCounts && action !== 'ai' && <ShareSetup key={value} ctx={ctx} />}
      </div>
    </section>
  )
}
export function Home({ ctx }) {
  const { t, en, go } = ctx
  const labels = {
    moon: t('转动月历', 'Move the Moon'),
    paint: t('混合颜料', 'Mix paints'),
    share: t('公平分配', 'Share equally'),
    seed: t('对比实验', 'Compare seeds'),
    shadow: t('光影剧场', 'Shadow theater'),
  }
  return (
    <main className="landing curiosityHome">
      <QuestionDesk key={String(en)} ctx={ctx} />
      <div className="familyShortcut">
        <Button variant="link" onClick={() => go('about')}>
          <BookOpen />
          <span>{t('家长指南 · 怎样陪孩子玩？', 'Family guide · How to play together')}</span>
          <ArrowRight />
        </Button>
      </div>
      <section className="questionShelf">
        <div className="sectionBar">
          <h2>{t('还想知道什么？', 'More to explore')}</h2>
          <Button className="more" onClick={() => go('activities')}>
            {t('全部实验', 'All activities')}
            <ArrowRight />
          </Button>
        </div>
        <div className="questionGrid">
          {topicsForAge(ctx.age).map((o, i) => (
            <Button
              className={'questionCard topic-' + o.id}
              key={o.id}
              onClick={() => go('inquiry', matchQuestion(t(...o.name)))}
            >
              <Picture
                priority={i < 2}
                src={artPath('fast/' + o.image.replace('/', '-'))}
                width={460}
                height={460}
              />
              <span className="shelfCopy">
                <small>{labels[o.id]}</small>
                <strong>
                  {en
                    ? o.name[1]
                    : o.name[0].split(/(?<=，)/u).map((part, index) => <span key={index}>{part}</span>)}
                </strong>
              </span>
              <ArrowUpRight />
            </Button>
          ))}
        </div>
      </section>
      <section className="quickStart">
        <div className="sectionBar">
          <h2>{t('选一门，直接玩', 'Pick a subject')}</h2>
          <Button className="more" onClick={() => go('subjects')}>
            {t('全部学科', 'All subjects')}
            <ArrowRight />
          </Button>
        </div>
        <SubjectCards ctx={ctx} />
      </section>
      <section className="homeStories">
        <div className="sectionBar">
          <h2>{t('和故事里的朋友一起读', 'Read with a friend')}</h2>
          <Button className="more" onClick={() => go('stories')}>
            {t('绘本馆', 'All stories')}
            <ArrowRight />
          </Button>
        </div>
        <div className="booksQuick">
          {featured
            .filter((b) => (!ctx.age || b.age <= ctx.age) && recording(b.id, 0, en))
            .slice(0, 3)
            .map((book) => {
              const { id } = book
              return (
                <article key={id}>
                  <Button aria-label={title(book, en)} onClick={() => go('stories', id)}>
                    <BookImage src={coverFor(book)} alt="" width={225} height={225} />
                  </Button>
                  <div>
                    <h3>{title(book, en)}</h3>
                    <Button variant="link" onClick={() => go('stories', id)}>
                      {readingAction(book, true, t)}
                    </Button>
                    <Button
                      variant="link"
                      aria-label={t('听绘本', 'Listen') + ' · ' + title(book, en)}
                      onClick={() => ctx.listenBook(id)}
                    >
                      <BookOpen />
                      {t('听绘本', 'Listen')}
                    </Button>
                  </div>
                </article>
              )
            })}
        </div>
      </section>
    </main>
  )
}
