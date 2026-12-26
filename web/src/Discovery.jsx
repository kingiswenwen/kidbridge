import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowCounterClockwise,
  BookOpen,
  Lightbulb,
  Play as Start,
  Sparkle,
  House,
  Compass,
  Question,
  HandPointing,
  Sun,
} from '@phosphor-icons/react'
import { Dialog, Picture } from './Commons'
import { Voice, SpeechNotice } from './Voice'
import { stopSpeech } from './speech'
import { Art, Play, TaskSummary } from './Play'
import { matchQuestion, artPath, lessonPicture, sampleLesson, labBook } from './discoveries'
import { topicOf, goalOf, titleOf } from './lessons'
import { nextScene } from './experimentRules'
import { featured, title } from './catalog'
import { topicGoal } from './discussions'
import { ShareSetup } from './ShareSetup'
import { Evidence } from './Experiments'
import { olderBand } from './guide'

function Character() {
  return <img className="mentorFace" src={artPath('1')} alt="" />
}
function SceneImage({ b }) {
  const src = lessonPicture(b)
  return src ? (
    <Picture className="curiousPicture" src={src} priority alt={topicOf(b)} />
  ) : (
    <div className="objectArt">
      <Art name={b.illustration} />
    </div>
  )
}
export function CoachNotes({ b, t }) {
  const { coach } = b
  return (
    <div className="coachNotes">
      <h2>{t('团团会怎么接话？', 'How will Tuantuan respond?')}</h2>
      <p className="coachQuestion">{coach.question}</p>
      {coach.ideas.map((guess, i) => (
        <div className="guessLine" key={i}>
          <strong>{guess.label}</strong>
          <ArrowRight aria-hidden />
          <span>{guess.reply}</span>
        </div>
      ))}
      <div className="paths">
        <article>
          <h3>
            <Lightbulb weight="duotone" />
            {t('如果需要帮忙', 'With a little help')}
          </h3>
          <p>{coach.support.line}</p>
          <TaskSummary task={coach.support.task} t={t} />
        </article>
        <article>
          <h3>
            <Compass weight="duotone" />
            {t('如果独立完成', 'After an independent try')}
          </h3>
          <p>{b.lines[2]}</p>
          <TaskSummary task={b.tasks[1]} t={t} />
        </article>
      </div>
      <p>
        <b>{t('生活里试一试', 'Try at home')}</b>　{coach.home}
      </p>
      <p>
        <b>{t('延伸问题', 'A follow-up')}</b>　{coach.next}
      </p>
    </div>
  )
}
export function Sample({ id, ctx, playing }) {
  const { t, en, age, go } = ctx
  const selected = ctx.sampleBand?.id === id
  const b = sampleLesson(id, en, selected ? ctx.sampleBand.older : olderBand(age))
  if (!b)
    return (
      <main className="sheet">
        <h1>{t('这节体验课找不到了', 'Lesson not found')}</h1>
        <button className="secondary" onClick={() => go('home')}>
          {t('回首页', 'Home')}
        </button>
      </main>
    )
  if (playing) return <CoachLesson b={b} ctx={ctx} />
  return (
    <main className="sheet inquiryBrief">
      <button className="back" onClick={() => go('home')}>
        <ArrowLeft />
        {t('换个问题', 'Another question')}
      </button>
      <div className="preflight">
        <SceneImage b={b} />
        <div>
          <p className="littleLabel">{t('家长先看 · 互动样课', 'Parent preview · Sample lesson')}</p>
          <h1>{b.title}</h1>
          <p className="goalText">{b.goal}</p>
          <div className="band" role="group" aria-label={t('孩子的年龄', 'Age group')}>
            {[
              [3, '3–4'],
              [5, '5–6'],
            ].map(([year, range]) => (
              <button
                key={year}
                aria-pressed={b.older === (year === 5)}
                onClick={() => ctx.chooseBand(id, year === 5)}
              >
                {range} {t('岁', 'yrs')}
              </button>
            ))}
          </div>
          {!age && !selected && (
            <p className="note">
              {t(
                '未选年龄时，先按 3–4 岁体验。',
                'Without an age selected, this preview starts at ages 3–4.',
              )}
            </p>
          )}
          {b.tasks[0].lab === 'share' && <ShareSetup initial={b.tasks[0]} initialId={id} ctx={ctx} />}
          <p className="planStep">
            <HandPointing weight="duotone" />
            {b.lines[1]}
          </p>
          <button className="primary" onClick={() => go('discover', id)}>
            <Start weight="fill" />
            {t('和孩子一起开始', 'Start together')}
          </button>
        </div>
      </div>
      <details className="reviewPaths">
        <summary>
          {t('预览两种教法和亲子延伸活动', 'Preview both teaching paths and the family activity')}
        </summary>
        <CoachNotes b={b} t={t} />
      </details>
      <p className="note">
        {t(
          '这是已编好的体验课。根据这次的操作选择下一步，不联网生成，也不记录作答。',
          'This prepared sample adapts to this session. No AI call or answer history.',
        )}
      </p>
      <button className="link" onClick={() => ctx.startTopic(b.topic, b.goal, b.older, b.en)}>
        <Sparkle />
        {t('用这个主题重新备课', 'Plan your own version')}
      </button>
    </main>
  )
}
export function CoachLesson({ ctx, b, trial = false }) {
  const { go } = ctx
  const { coach, en } = b
  const t = (a, c) => (en ? c : a)
  const [page, turn] = useState(0)
  const [prediction, pick] = useState(null)
  const [leave, ask] = useState(false)
  const [assisted, help] = useState(false)
  const [skipped, skip] = useState(false)
  const [secondHelp, second] = useState(false)
  const [alt, swap] = useState(null)
  const [finished, finish] = useState(false)
  const [reflection, reflect] = useState(null)
  const [retell, expand] = useState(false)
  const [follow, change] = useState(coach.next)
  const [evidence, remember] = useState(null)
  const stage = useRef(null)
  const guess = coach.ideas[prediction]
  const didHelp = assisted || skipped
  const task = nextScene(b, page >= 2 ? 1 : 0, alt ?? didHelp, false)
  const source = b.book || labBook[b.tasks[0].lab]
  const book = featured.find((x) => x.id === source)
  const share = t('交给家长', 'Hand to a grown-up')
  const nav = t('休息一下', 'Take a break')
  const names = [
    t('说说猜想', 'Make a guess'),
    t('动手试试', 'Try it'),
    t('再试一次', 'Try again'),
    t('教教团团', 'Teach me'),
  ]
  const reply =
    guess?.reply || t('还没想好也没关系，我们一起试试看。', 'Not sure yet? Let’s find out together.')
  const theme = topicGoal(follow, b.en)
  const related = matchQuestion(follow)
  const canTry =
    related && related !== b.id && related.startsWith('share-') && related !== matchQuestion(topicOf(b))
  const talk = retell
    ? evidence?.task.feedback || (finished ? task.task.feedback : b.tasks[0].hint)
    : b.lines[3]
  const home = () => (trial ? go('preview', b.id) : b.sample ? go('home') : go('library'))
  function advance(n) {
    stopSpeech()
    turn(n)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    if (page) stage.current?.focus({ preventScroll: true })
    return stopSpeech
  }, [page])
  function reset() {
    remember(null)
    pick(null)
    help(false)
    skip(false)
    second(false)
    swap(null)
    reflect(null)
    expand(false)
    finish(false)
    change(coach.next)
    advance(0)
  }
  return (
    <main className="inquiry" ref={stage} tabIndex={-1}>
      <div className="lessonHead">
        <button
          className="back"
          onClick={() => {
            stopSpeech()
            ask(true)
          }}
        >
          <ArrowLeft />
          {trial ? ctx.t('返回试播', 'End trial') : nav}
        </button>
        <span className="lessonSource">
          {b.sample ? t('互动样课', 'Sample') : t('AI 定制课', 'AI lesson')}
        </span>
        <span className="progressText">
          {page === 4 ? (
            t('亲子时间', 'Family time')
          ) : (
            <>
              <span className="stageLabel">{names[page]} </span>
              {page + 1}/4
            </>
          )}
        </span>
        <div className="lessonVoice">
          <SpeechNotice t={t} compact />
        </div>
      </div>
      {page === 1 && (
        <button type="button" className="link rethink" onClick={reset}>
          <ArrowCounterClockwise />
          {t('重选猜想', 'Change guess')}
        </button>
      )}
      {page < 4 && (
        <div aria-hidden className="stepsDots">
          {names.map((name, i) => (
            <i key={name} className={page >= i ? 'active' : ''} />
          ))}
        </div>
      )}
      {page === 0 && (
        <section className="askScene">
          <SceneImage b={b} />
          <div className="conversation">
            <div className="teacher">
              <Character />
              <strong>{t('团团想知道', 'Tuantuan wonders')}</strong>
              <Voice
                t={t}
                en={en}
                compact
                className="speakSmall"
                line={b.lines[0] + ' ' + coach.question}
                auto
              />
            </div>
            <p className="opening">{b.lines[0]}</p>
            <h1>{coach.question}</h1>
            <div className="suggestedIdeas">
              {coach.ideas.map((idea, i) => (
                <div key={i}>
                  <button
                    className="think"
                    onClick={() => {
                      pick(i)
                      advance(1)
                    }}
                  >
                    {idea.label}
                    <ArrowRight />
                  </button>
                  <Voice line={idea.label} t={t} en={en} compact className="speakSmall" />
                </div>
              ))}
            </div>
            <button
              className="back"
              onClick={() => {
                pick(-1)
                advance(1)
              }}
            >
              <Question />
              {t('我还不确定', 'I’m not sure yet')}
            </button>
          </div>
        </section>
      )}
      {(page === 1 || page === 2) && (
        <div className="workbench" key={page}>
          <div className="teacher cue" role="status">
            <Character />
            <div>
              <strong>
                {page === 1
                  ? guess
                    ? t('你选了「' + guess.label + '」', 'You chose “' + guess.label + '”')
                    : t('和团团一起找证据', 'Look for clues with me')
                  : task.support
                    ? t('我们换个更简单的办法', 'Let’s break it down')
                    : t('换个地方也能用吗？', 'Can you use it somewhere new?')}
              </strong>
              {page === 1 && <p>{reply}</p>}
            </div>
            {page === 1 && <Voice line={reply} en={en} t={t} compact className="speakSmall" />}
          </div>
          {page === 2 && b.sample && b.id === 'moon' && !task.support && (
            <Picture
              className="transferPic"
              priority
              src={artPath('luna/6')}
              alt={t('灯照着一个小球', 'A lamp shines on a ball')}
            />
          )}
          <Play
            key={String(task.support)}
            task={task.task}
            en={en}
            line={task.line}
            opening={page === 1 && b.sample ? prediction : null}
            prelude={page === 1 ? reply : undefined}
            onEvidence={(result) => remember((first) => (first ? { ...first, second: result } : result))}
            onHelp={() => (page === 1 ? help(true) : second(true))}
            next={(didSkip) => {
              if (page === 1) {
                skip(didSkip === true)
                advance(2)
              } else {
                finish(didSkip !== true)
                advance(3)
              }
            }}
          />
          {page === 2 && (
            <button
              className="link changeWay"
              onClick={() => {
                stopSpeech()
                second(false)
                swap(!task.support)
                stage.current?.focus({ preventScroll: true })
                window.scrollTo(0, 0)
              }}
            >
              <ArrowCounterClockwise />
              {task.support ? t('想试试挑战', 'Try a challenge') : t('拆成小步骤', 'Make it simpler')}
            </button>
          )}
        </div>
      )}
      {page === 3 && (
        <section className="askScene retellScene">
          {evidence ? <Evidence {...evidence} t={t} /> : <SceneImage b={b} />}
          <div className="conversation">
            <p className="littleLabel">{t('这次你当小老师', 'Your turn to teach')}</p>
            {guess && (
              <p className="firstIdea">
                {t(
                  '刚才你猜「' + guess.label + '」。现在呢？',
                  'Your first idea was “' + guess.label + '”. What do you think now?',
                )}
              </p>
            )}
            <h1>{b.lines[3]}</h1>
            <p>
              {t('说给身边的大人听，或者用手比一比。', 'Tell your grown-up or show them with your hands.')}
            </p>
            <Voice t={t} en={en} line={talk} auto />
            {retell ? (
              <p className="quoteClue">{talk}</p>
            ) : (
              <button className="link clue" onClick={() => expand(true)}>
                <Lightbulb />
                {t('给我一点线索', 'Give me a clue')}
              </button>
            )}
            {guess && (
              <div className="reflection" role="group" aria-label={t('现在的想法', 'What do you think now?')}>
                <button aria-pressed={reflection === 'change'} onClick={() => reflect('change')}>
                  {t('我改主意了', 'I changed my mind')}
                </button>
                <button aria-pressed={reflection === 'same'} onClick={() => reflect('same')}>
                  {t('我还这么想', 'I still think so')}
                </button>
              </div>
            )}
            <p className="reflectionCue" role="status">
              {reflection === 'change'
                ? t('哪一步让你改主意了？指给我看吧。', 'What changed your mind? Show me.')
                : reflection === 'same'
                  ? t('你看到了什么，让你更确定了？', 'What did you see that made you sure?')
                  : null}
            </p>
            <div className="actions">
              <button className="primary" onClick={() => advance(4)}>
                {share}
                <ArrowRight />
              </button>
            </div>
          </div>
        </section>
      )}
      {page === 4 && (
        <section className="familyRecap">
          <p className="littleLabel">{t('给家长 · 只在这一次显示', 'For grown-ups · This session only')}</p>
          <h1>{t('把刚才的发现带回家', 'Take the discovery home')}</h1>
          <div className="recapNote">
            <Character />
            <div>
              <h2>{titleOf(b)}</h2>
              <p>
                {guess
                  ? t(
                      '孩子一开始选了「' + guess.label + '」。',
                      'Your child first chose “' + guess.label + '”. ',
                    )
                  : t('孩子先选择了观察。', 'Your child chose to observe first. ')}
              </p>
              {reflection && (
                <p>
                  {reflection === 'change'
                    ? t(
                        '孩子后来改了主意。可以问问「哪一步让你这样想？」',
                        'Your child changed their mind. Ask what made the difference.',
                      )
                    : t(
                        '孩子保留了最初的想法。请他指一指支持这个想法的线索。',
                        'Your child kept the original idea. Invite them to show what supports it.',
                      )}
                </p>
              )}
              <p>
                {skipped
                  ? t('第一步跳过了，建议一起再试一次。', 'The first activity was skipped. Try it together.')
                  : assisted
                    ? t(
                        '第一步用过提示，接下来安排了更小的步骤。',
                        'The first activity used a hint, so we offered a smaller step.',
                      )
                    : t(
                        '第一步独立完成，接下来安排了新情境。',
                        'The first activity was completed without a hint, so we offered a new situation.',
                      )}
              </p>
              <p>
                {alt !== null && (
                  <>
                    {task.support
                      ? t('你们选了分步练习。', 'You chose smaller steps. ')
                      : t('你们选了挑战题。', 'You chose the challenge. ')}
                  </>
                )}
                {!finished
                  ? t(
                      '最后一步没有做完。可以先把问题留到生活里。',
                      'The last activity was left open. Take the question into everyday life.',
                    )
                  : t('可以接着问「' + task.line + '」', 'Try asking again. ' + task.line)}
              </p>
              {(secondHelp || retell) && (
                <p>
                  {t(
                    '可以先做给孩子看，再让孩子教回来。',
                    'Show it once, then invite your child to teach it back.',
                  )}
                </p>
              )}
            </div>
          </div>
          <div className="offscreen">
            <Sun weight="duotone" />
            <div>
              <h2>{t('离开屏幕试一试', 'Try this away from the screen')}</h2>
              <p>{coach.home}</p>
            </div>
          </div>
          <div className="nextQuestion">
            <label htmlFor="nextQuestion">{t('孩子还想知道什么？', 'What’s the next question?')}</label>
            <input
              id="nextQuestion"
              value={follow}
              maxLength={110}
              onChange={(e) => change(e.target.value)}
            />
            <p className="note">
              {t(
                '家长可以改写下一个问题。只带入主题和目标，不附带孩子的选择。',
                'Edit the next question. Only the topic and goal continue, never the child’s choices.',
              )}
            </p>
            {canTry && (
              <button className="secondary" onClick={() => go('inquiry', related)}>
                <Start weight="fill" />
                {t('直接试下一课', 'Try the next sample')}
              </button>
            )}
            <button
              className="primary"
              disabled={!follow.trim()}
              onClick={() => ctx.startTopic(follow, theme, b.older, b.en)}
            >
              <Sparkle />
              {ctx.live
                ? t('用 AI 备下一课', 'Plan the next AI lesson')
                : t('带着问题去备课', 'Plan the next lesson')}
            </button>
          </div>
          <div className="actions">
            {book && (
              <button className="secondary" onClick={() => go('stories', book.id)}>
                <BookOpen />
                {title(book, ctx.en)}
              </button>
            )}
            <button className="secondary" onClick={reset}>
              <ArrowCounterClockwise />
              {t('换个猜想再试', 'Try a different guess')}
            </button>
            <button className="link" onClick={home}>
              <House />
              {trial
                ? ctx.t('返回审核', 'Back to review')
                : b.sample
                  ? t('回首页', 'Home')
                  : t('我的内容', 'My content')}
            </button>
          </div>
        </section>
      )}
      {leave && (
        <Dialog title={t('现在离开课堂？', 'Leave this lesson?')} t={t} close={() => ask(false)}>
          <p>{t('这次的作答不会保存。', 'These answers won’t be stored.')}</p>
          <div className="actions">
            <button className="secondary" onClick={home}>
              {t('离开', 'Leave')}
            </button>
            <button className="primary" onClick={() => ask(false)}>
              {t('继续', 'Keep going')}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
