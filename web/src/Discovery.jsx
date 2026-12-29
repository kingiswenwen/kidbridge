import { Button, Radio, RadioGroup, TextField } from './Controls'
import {
  BlockSpread,
  isBlockBoard,
  familyBlockComparison,
  blockHintNote,
  blockQuestion,
  audibleBlocks,
} from './BlockBoard'
import { blockPair } from '../../server/countLesson.mjs'
import { Dial } from './Workshop'
import { workshopCounters } from './learningTools'
import { motifs, arithmeticResult } from '../../server/taskBrief.mjs'
import { AttemptSummary } from './AttemptSummary'
import { recordAction, addMistake } from './answerStats'
import { progressKey, courseProgress, teachingState, readTeaching } from './courseProgress'
import { SaveReport } from './LearningReport'
import { reportFor, nextBrief, workshopReport, blockProfile } from './learning'
import { LessonCover } from './LessonCover'
import { usePosition, useCheckpoint, recapFromCursor } from './lessonPosition'
import { predictionLabel, shareReview, distributor, roleLine } from './shareReview'
import { inSetting, classroomTargets, storyReview } from './practiceSetting'
import { practiceBoard } from './practiceBoard'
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
import { AgePick, Dialog, Picture } from './Commons'
import { Voice, SpeechNotice, LessonAudioClue, useLessonFeedback } from './Voice'
import { stopSpeech, clipFor } from './speech'
import { Art, LessonArt, Play, TaskSummary, blockCorrection, quantityMiss } from './Play'
import mentor from './inline-art/fast-discovery.webp?inline'
import { matchQuestion, lessonPicture, sampleLesson, labBook } from './discoveries'
import { completionText, topicOf, titleOf, coachProgress, boardTitle, coachOverview } from './lessons'
import { consolidation, distinctSupport, moonTest } from './consolidation'
import { nextScene } from './experimentRules'
import {
  newAttempt,
  markAttempt,
  pathReason,
  needsSupport,
  pathMessage,
  sharePraise,
  challengeIntro,
  describeFirst,
  correctConclusions,
} from './coachSteps'
import { solution } from './gameRules'
import { featured, title } from './catalog'
import { topicGoal } from './discussions'
import { ShareSetup } from './ShareSetup'
import { Evidence } from './Experiments'

function ReflectionChoices({ labels, selected, choose, t, en, title }) {
  return (
    <RadioGroup className="reflection spokenChoices" aria-label={title}>
      {labels.map((label, i) => (
        <div key={label}>
          <Radio checked={selected === i} onClick={() => choose(i)}>
            {label}
          </Radio>
          <Voice compact className="speakSmall" t={t} en={en} line={label} />
        </div>
      ))}
    </RadioGroup>
  )
}
function Character() {
  return (
    <span className="mentorFace" aria-hidden="true">
      <img src={mentor} width="152" height="122" alt="" />
    </span>
  )
}
function SceneImage({ b }) {
  if (b.cover) return <LessonCover book={b} />
  if (b.tasks?.[0]?.lab === 'share') return <LessonArt b={b} />
  const src = lessonPicture(b)
  return src ? (
    <Picture className="curiousPicture" src={src} priority alt={topicOf(b)} />
  ) : (
    <div className="objectArt">
      <Art name={b.illustration} />
    </div>
  )
}
function PathNotes({ path, t, title }) {
  if (!path) return null
  return (
    <div className="pathAdvice">
      <b>{title || t('课后再问', 'Ask later')}</b>
      <p>{path.question}</p>
      <small>{path.goal}</small>
    </div>
  )
}

function BlockProof({ task, caption = task.feedback }) {
  return (
    <figure className="evidence lessonProof">
      <BlockSpread task={task} label={caption} />
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

function ResultScene({ evidence, b, t }) {
  if (!evidence) return <SceneImage b={b} />
  const { task, value } = evidence
  const board = task.workshop
  if (board && Object.hasOwn(workshopCounters, b.motif)) {
    const clock = board.type === 'clock'
    return (
      <figure className="evidence lessonProof storyProof">
        <span className="storyActor" aria-hidden="true">
          {b.motif === 'space' ? '🪐' : motifs[b.motif][2]}
        </span>
        {clock ? (
          <Dial hour={board.h} minute={board.m} t={t} />
        ) : (
          <div className="proofObjects" aria-hidden="true">
            {Array.from({ length: arithmeticResult(board) }, (_, i) => (
              <span key={i}>{workshopCounters[b.motif]}</span>
            ))}
          </div>
        )}
        <strong>{solution(task)}</strong>
        <figcaption>{task.feedback}</figcaption>
      </figure>
    )
  }
  if (task.kind === 'experiment') return <Evidence {...evidence} t={t} />
  if (isBlockBoard(task)) return <BlockProof task={task} />
  const rows =
    task.kind === 'compare' ? value : task.kind === 'count' || task.kind === 'build' ? [task.amount] : []
  return (
    <figure className="evidence lessonProof">
      {rows.length ? (
        <div className="proofGroups">
          {rows.map((n, i) => (
            <div key={i}>
              {Array.from({ length: n }, (_, j) => (
                <Art key={j} name={task.object} />
              ))}
              <span>{n}</span>
            </div>
          ))}
        </div>
      ) : (
        <strong>{solution(task)}</strong>
      )}
      <figcaption>{task.feedback}</figcaption>
    </figure>
  )
}

// Predictions use the original color order, independent of the shuffled trays.
function predictionValue(b, index) {
  if (!familyBlockComparison(b) || ![0, 1].includes(index)) return null
  return index === 0 ? b.tasks[0].a : b.tasks[0].b
}

function predictionReply(b, index) {
  const idea = b.coach.ideas[index]
  const picked = predictionValue(b, index)
  if (picked === null) return idea?.reply
  const task = b.tasks[0]
  return picked === Number(solution(task)) ? idea.reply : blockCorrection(task, picked, 0, b.en)
}

// Only the two concrete group choices answer the very same question as Try.
// Record them on selection, never on render, resume, or a non-graded guess.
export function predictionActions(b, index, t) {
  const picked = predictionValue(b, index)
  if (picked === null) return []
  const task = b.tasks[0]
  if (picked === Number(solution(task))) return [{ type: 'pass', predicted: true }]
  const [miss, hint] = quantityMiss(task, picked, false, t)
  return [{ ...miss, predicted: true }, hint]
}

export const blockPracticeLabel = ['分步练习（按需 1 题）', 'Practice (one question if needed)']

export function blockRouteNote(b, t) {
  if (!familyBlockComparison(b)) return null
  return (
    t(
      '第一题答错、用提示或跳过时，第 3 步只做 1 道分步练习。第一题不用提示、每次都选对，就跳过第 3 步，直接做独立验证。第 5 步回到第一题，看看最初的猜想。',
      'On the first question, a miss, a hint or a skip adds one practice question in step 3. Correct choices without hints skip step 3 and lead straight to the independent check. In step 5, revisit the first question and the original guess. ',
    ) + blockHintNote(t)
  )
}

// The independent check reverses the winning group. Revisit the board that
// prompted the prediction, even if the child skipped it or resumed later.
export function blockReflection(b) {
  const board = b.tasks[0]
  const pair = blockPair(board, b.en)
  const prompt = board.scene ? b.lines[3] : storyReview(b.motif, b.en, b.lines[3])
  const line = b.en ? 'Look back at ' + pair + '. ' + prompt : '再看看' + pair + '。' + prompt
  return { board, line }
}

function ExtraStep({ b, t, support = false }) {
  if (support && moonTest(b, support)) return <p>{b.lines[2]}</p>
  const extra = consolidation(b, support)
  if (extra?.transfer)
    return <p>{t('分步练习后，进入独立挑战。', 'The independent challenge follows guided practice.')}</p>
  return (
    extra && (
      <>
        <p>
          <b>{t('再动手验证', 'Then test it')}</b> · {extra.line}
        </p>
        <TaskSummary task={extra.task} t={t} />
      </>
    )
  )
}
export function CoachNotes({ b, t, showTransfer }) {
  const { coach } = b
  const blocks = familyBlockComparison(b)
  const practice = practiceBoard(b)
  const giver = distributor(b)
  return (
    <div className="coachNotes">
      <h2>{t('团团会怎么接话？', 'How will Tuantuan respond?')}</h2>
      {giver && <p>{roleLine(giver, b.tasks[0].shares ?? 2, b.en)}</p>}
      <p className="coachQuestion">{coach.question}</p>
      {coach.ideas.map((guess, i) => (
        <div className="guessLine" key={i}>
          <strong>{predictionLabel(b, i)}</strong>
          <ArrowRight aria-hidden />
          <span>
            {predictionReply(b, i)}
            {guess.revisit && (
              <small className="revisitNote">
                {t('实验后再问', 'After the activity')} · {guess.revisit}
              </small>
            )}
          </span>
        </div>
      ))}
      <div className="paths">
        <article>
          <h3>
            <Lightbulb weight="duotone" />
            {blocks ? t(...blockPracticeLabel) : t('分步练习（需要帮助时）', 'Guided practice if needed')}
          </h3>
          {practice.intro && <p className="beforeTask">{practice.intro}</p>}
          <p>{practice.line}</p>
          <TaskSummary task={practice.task} t={t} />
          <ExtraStep b={b} t={t} support />
          {!blocks && <PathNotes path={coach.paths?.practice} t={t} />}
        </article>
        <article>
          <h3>
            <Compass weight="duotone" />
            {t('独立验证', 'Independent check')}
          </h3>
          {coach.paths && (
            <p className="beforeTask">{challengeIntro(b.tasks[1], coach.paths.challenge.intro, b.en)}</p>
          )}
          {showTransfer && !b.tasks[0].workshop ? (
            <Button type="button" variant="link" onClick={showTransfer}>
              {t('查看独立验证', 'See the independent test')} <ArrowRight aria-hidden />
            </Button>
          ) : (
            <>
              <p>{b.lines[2]}</p>
              <TaskSummary task={b.tasks[1]} t={t} />
            </>
          )}
          <ExtraStep b={b} t={t} />
          {!blocks && <PathNotes path={coach.paths?.challenge} t={t} />}
        </article>
      </div>
      {blocks && coach.paths && (
        <details className="reviewPaths">
          <summary>{t('课后建议（不计入本课题量）', 'Follow-up ideas for after class only')}</summary>
          <PathNotes path={coach.paths.practice} t={t} title={t('再练一小步', 'Try a smaller step')} />
          <PathNotes path={coach.paths.challenge} t={t} title={t('换个情境挑战', 'Try a new situation')} />
        </details>
      )}
      <p>
        <b>{t('生活里试一试', 'Try at home')}</b>　{coach.home}
      </p>
      {!coach.paths && (
        <p>
          <b>{t('延伸问题', 'A follow-up')}</b>　{coach.next}
        </p>
      )}
      <p className="routingNote">
        {blockRouteNote(b, t) ||
          t(
            '猜想没有对错。第一次没对上，调整后完成，仍可挑战。要过提示、看过示范、多次尝试或跳过，就先分步练习。',
            'Guesses are open. A first try or a single correction leads to a challenge. Hints, demonstrations, repeated attempts or a skip lead to smaller steps.',
          )}
      </p>
    </div>
  )
}
export function Sample({ id, ctx, playing }) {
  const { t, en, go } = ctx
  const b = sampleLesson(id, en, ctx.lessonOlder)
  if (b && ctx.practice?.id === id) {
    b.firstTool = ctx.practice.issue
    if (b.tasks[0].lab === 'share') {
      b.lines = b.lines.map((line, index) => (index < 2 ? inSetting(ctx.practice.interest, en, line) : line))
    }
  }
  if (!b)
    return (
      <main className="sheet">
        <h1>{t('这节体验课找不到了', 'Lesson not found')}</h1>
        <Button variant="secondary" onClick={() => go('home')}>
          {t('回首页', 'Home')}
        </Button>
      </main>
    )
  // Authored young-reader samples formerly repeated the first answer.
  if (b.tasks[0].lab === 'share' && b.tasks[1].kind === 'choice') {
    const example = consolidation(b, false)
    b.lines[2] = example.line
    b.tasks[1] = example.task
    b.coach.paths.challenge.intro = example.intro
  }
  if (playing) return <CoachLesson key={id} b={b} ctx={ctx} />
  const deviceVoice = !clipFor(b.lines[0] + ' ' + b.coach.question, en)
  return (
    <main className="sheet inquiryBrief">
      <Button className="back" onClick={() => go('home')}>
        <ArrowLeft />
        {t('换个问题', 'Another question')}
      </Button>
      <div className="preflight">
        <SceneImage b={b} />
        <div>
          <p className="littleLabel">{t('家长先看 · 互动样课', 'Sample lesson for parents')}</p>
          <h1>{b.title}</h1>
          <p className="goalText">{b.goal}</p>
          <p className="note">
            {t(...coachOverview)}
            {!moonTest(b, false) && t('，需要分步练习时共 5 步。', '. With practice, there are 5 steps.')}
          </p>
          <AgePick ctx={ctx} />
          {b.tasks[0].lab === 'share' && <ShareSetup initial={b.tasks[0]} ctx={ctx} />}
          <p className="planStep">
            <HandPointing weight="duotone" />
            {b.lines[1]}
          </p>
          {deviceVoice && (
            <p className="note audioInfo">
              {t(
                '首次使用备用语音时，会下载本站语音包。',
                'The local backup voice downloads once on first use.',
              )}
            </p>
          )}
          <Button variant="primary" onClick={() => go('discover', id)}>
            <Start weight="fill" />
            {t('和孩子一起开始', 'Start together')}
          </Button>
        </div>
      </div>
      <details className="reviewPaths">
        <summary>
          {t('查看两种教法和亲子延伸活动', 'See both teaching paths and the family activity')}
        </summary>
        <CoachNotes b={b} t={t} />
      </details>
      <p className="note">
        {t(
          '这是预先编好的体验课，不联网生成。当前操作用于调整教法和生成当次回顾。仅记录最近打开的活动，均分摘要由家长选择保存在本机，不存逐题答案。',
          'This prepared sample uses your moves for feedback and the recap. Recent visits stay here. A guardian can save a sharing summary. No AI call or individual answers are stored.',
        )}
      </p>
      <Button variant="link" onClick={() => ctx.startTopic(b.topic, b.goal, b.older, b.en)}>
        <Sparkle />
        {t('用这个主题重新备课', 'Plan your own version')}
      </Button>
    </main>
  )
}
export function CoachLesson({ ctx, b, trial = false }) {
  const { go } = ctx
  const { coach, en } = b
  const comparingBlocks = familyBlockComparison(b)
  const speak = useLessonFeedback()
  const t = (a, c) => (en ? c : a)
  const [cursorKey] = useState(() => progressKey(b, ctx.learning.index, trial))
  const [page, turn, start] = usePosition('coach', cursorKey)
  const auto = !!(cursorKey && b.familyTrial)
  const [prior] = useState(() => {
    const ref = courseProgress(cursorKey)?.ref
    return ref && ctx.learning.records.find((r) => r.ref === ref)
  })
  const [attemptRef, newRef] = useState(() =>
    auto ? prior?.ref || courseProgress(cursorKey)?.ref || crypto.randomUUID() : null,
  )
  const [savedTeaching] = useState(() => {
    const tab = readTeaching(cursorKey)
    if (auto && !prior && start.page === 4) return { events: {}, challenge: null }
    if (!auto || !prior) return tab
    const events = Object.fromEntries((prior.steps || []).map(({ step, issue }) => [step, issue]))
    return {
      events: {
        ...events,
        stats: prior.stats,
        wrong: prior.wrong,
        idea: prior.idea,
        hints: prior.hints,
        help: prior.helped,
      },
      challenge: prior.challenge,
    }
  })
  const [events, log] = useState(savedTeaching.events)
  const [replay, replayTask] = useState(false)
  const [outcomes, record] = useState(start.outcomes)
  const [prediction, pick] = useState(savedTeaching.events.idea ?? null)
  const [leave, ask] = useState(false)
  const [firstTry, updateFirst] = useState(() => ({
    ...newAttempt(),
    misses: events.first
      ? Math.min(2, (events.stats?.first?.attempts || 1) - Number(events.stats?.first?.state === 'passed'))
      : 0,
    hint: start.page === 1 || comparingBlocks ? !!events.stats?.first?.hints : !!start.support,
  }))
  const [skipped, skip] = useState(start.outcomes.first === false)
  const [secondTry, updateSecond] = useState(() => ({
    ...newAttempt(),
    misses: events.test
      ? Math.min(2, (events.stats?.test?.attempts || 1) - Number(events.stats?.test?.state === 'passed'))
      : 0,
    hint: !!events.stats?.test?.hints,
  }))
  const [alt, swap] = useState(start.page >= 2 ? start.support : null)
  const [finished, finish] = useState(start.outcomes.test === true)
  const [reflection, reflect] = useState(null)
  const [retell, expand] = useState(false)
  const [selectedPath, choosePath] = useState(null)
  const [edits, editQuestions] = useState({})
  const stage = useRef(null)
  const guess = coach.ideas[prediction]
  const guessLabel = guess && predictionLabel(b, prediction).replaceAll('猜想想了想', '想了想')
  const reason = pathReason(firstTry, skipped)
  const didHelp = needsSupport(reason)
  const [applying, apply] = useState(!!start.applying)
  const [restored, forgetSaved] = useState(start.page === 4 ? prior : null)
  const [challenge, setChallenge] = useState(restored?.challenge ?? savedTeaching.challenge)
  React.useLayoutEffect(() => {
    if (!cursorKey) return
    try {
      if (!Object.keys(events).length && !challenge) sessionStorage.removeItem(cursorKey)
      else sessionStorage.setItem(cursorKey, JSON.stringify(teachingState(events, challenge)))
    } catch {
      /* Per-tab recovery is optional. */
    }
  }, [cursorKey, events, challenge])
  const [firstIssue, observeIssue] = useState(() => {
    if (b.tasks[0].lab !== 'share') return null
    const step = ['first', 'practice', 'test'].find((k) => ['compare', 'round', 'excess'].includes(events[k]))
    if (!step) return null
    return {
      step,
      type: events[step],
      task: step === 'first' ? b.tasks[0] : step === 'practice' ? practiceBoard(b).task : b.tasks[1],
    }
  })
  const [shareCheck, setShareCheck] = useState(null)
  const missedBoards = useRef(new Set())
  const pausedBoards = useRef(new Map())
  const canScaffold = distinctSupport(b)
  const support = canScaffold && (alt ?? didHelp)
  const scene = nextScene(b, page >= 2 ? 1 : 0, support, false)
  const probe = moonTest(b, support)
  const moon = page >= 2 && probe
  const extra = !probe && consolidation(b, support, trial)
  const applyingNow = page >= 2 && applying && extra
  const guided = moon
    ? { ...scene, task: b.tasks[1], line: b.lines[2] }
    : scene.support
      ? { ...scene, ...practiceBoard(b) }
      : scene
  const task = applyingNow ? { ...extra, support: !extra.transfer && scene.support } : guided
  useCheckpoint('coach', page, { support, applying, outcomes, attemptRef }, cursorKey)
  const phase = page <= 1 ? 'first' : extra && !applying ? 'practice' : 'test'
  function observe(event) {
    if (event.type === 'retry' || event.type === 'hint' || event.type === 'demo')
      log((prev) => ({
        ...prev,
        help: true,
        stats: recordAction(prev.stats, phase, event.type, event),
        ...(auto &&
          Number.isInteger(event.wrong) &&
          !(prev.stats?.[phase]?.firstCorrect === false && !prev.wrong?.[phase]) && {
            wrong: {
              ...prev.wrong,
              [phase]: addMistake(prev.wrong?.[phase], event.wrong),
            },
          }),
        hints: (prev.hints || 0) + Number(event.type === 'hint'),
        [phase]: prev[phase] || event.issue || (event.type === 'retry' ? 'retry' : undefined),
      }))
    const updateAttempt = phase === 'first' ? updateFirst : updateSecond
    updateAttempt((previous) => markAttempt(previous, event))
  }
  function chooseIdea(index) {
    log((prev) => ({ ...prev, idea: index }))
    for (const event of predictionActions(b, index, t)) {
      if (event.type === 'pass')
        log((prev) => ({ ...prev, stats: recordAction(prev.stats, 'first', event.type, event) }))
      else observe(event)
    }
    pick(index)
    advance(1)
  }
  const [evidence, remember] = useState(() =>
    recapFromCursor(start.outcomes, b.tasks[0], guided.task, moon ? moon.task : task.task),
  )
  const boardKey = page + String(task.support) + String(applying)
  const praise = shareCheck?.key === boardKey ? sharePraise(task.task, shareCheck, t) : null
  function checkSharing(result) {
    // Revisiting the same challenge after a smaller exercise isn't a first try.
    const role = page === 1 ? 'first' : task.support ? 'support' : 'challenge'
    if (result.issue)
      log((prev) => ({
        ...prev,
        [phase]: prev[phase] && prev[phase] !== 'retry' ? prev[phase] : result.issue,
      }))
    if (result.issue)
      observeIssue(
        (old) =>
          old || {
            type: result.issue,
            task: task.task,
            step: page === 1 ? 'first' : extra && !applying ? 'practice' : 'test',
          },
      )
    if (!result.solved) missedBoards.current.add(role)
    setShareCheck({ ...result, corrected: result.corrected || missedBoards.current.has(role), key: boardKey })
  }
  // Keep the five reviewed positions even when a child goes straight to Test.
  // The saved cursor still distinguishes a direct Test from one after Practice.
  const {
    name: stepName,
    number: stepNumber,
    active,
    stages,
  } = coachProgress(page, en, comparingBlocks || !!extra, phase === 'test')
  const subject = page < 3 ? boardTitle(task.task, en) : ''
  const stageTitle = [stepNumber, stepName].filter(Boolean).join(' ')
  const tabTitle = [
    stageTitle,
    subject || (b.sample && b.tasks[0].lab !== 'share' ? titleOf(b) : ''),
    'KidBridge',
  ]
    .filter(Boolean)
    .join(' · ')
  useEffect(() => {
    document.title = tabTitle
  }, [tabTitle])
  const source = b.book || labBook[b.tasks[0].lab]
  const book = featured.find((x) => x.id === source)
  const share = t('交给家长', 'Hand to a grown-up')
  const nav = t('休息一下', 'Take a break')
  const reply =
    predictionReply(b, prediction) ||
    t('还没想好也没关系，我们一起试试看。', 'Not sure yet? Let’s find out together.')
  const activeKey = task.support ? 'practice' : 'challenge'
  // Returning from guided practice must not erase help already used on the independent check.
  const testHint = secondTry.hint || (comparingBlocks && !!events.stats?.test?.hints)
  const secondReason = pathReason({ ...secondTry, hint: testHint }, !finished)
  const suggested = needsSupport(secondReason) || retell || scene.support ? 'practice' : activeKey
  const nextPath = selectedPath || suggested
  const chosen = coach.paths?.[nextPath]
  const workshop = b.tasks[0].workshop
  const skillReport = workshop && (restored || workshopReport(workshop, events, outcomes, challenge))
  const suggestedBrief = skillReport
    ? nextBrief(skillReport, en)
    : b.tasks[0].lab === 'share' && (!selectedPath || selectedPath === suggested)
      ? nextBrief(
          restored || {
            total: firstIssue?.task?.target ?? b.tasks[0].target,
            people: firstIssue?.task?.shares ?? b.tasks[0].shares ?? 2,
            recipient: b.tasks[0].recipient,
            issue: firstIssue?.type,
          },
          en,
        )
      : null
  const follow = edits[nextPath] ?? suggestedBrief?.topic ?? chosen?.question ?? coach.next
  const intro = task.intro ?? coach.paths?.[activeKey]?.intro
  const optional =
    page === 2 &&
    workshop &&
    !task.support &&
    !applyingNow &&
    !didHelp &&
    outcomes.first === true &&
    !Object.hasOwn(outcomes, 'practice')
      ? classroomTargets(b)[1]
      : null
  const bridge =
    comparingBlocks && page === 2 && !extra
      ? t('跳过第 3 步分步练习，直接试试新题。', 'We skipped practice in step 3. Try a new question.') +
        (task.task.scene ? ' ' + intro : '')
      : optional
        ? t(
            '上题已完成，跳过分步题 ' + optional + '，直接挑战新题。',
            'You finished the first activity. We skipped ' + optional + ' so you can try the new challenge.',
          )
        : task.support
          ? intro
          : challengeIntro(task.task, intro, en)
  // Keep the automatic prelude stable while the manual read button follows
  // the visible feedback. A check must not restart the opening narration.
  const cueLine = praise ? praise.heading + ' ' + praise.detail : page === 1 ? reply : bridge
  // Once the new problem has feedback, the previous transition is obsolete.
  const subtraction = workshop?.type === 'subtraction'
  const firstRow = events.stats?.first
  const justPredicted =
    page === 1 &&
    comparingBlocks &&
    firstRow?.predicted &&
    firstRow.attempts === 1 &&
    firstRow.state === 'pending' &&
    firstRow.hints === Number(!!firstRow.autoHint)
  const showCue =
    justPredicted ||
    (page !== 2 && !subtraction && !comparingBlocks) ||
    praise ||
    !(events.stats?.[phase] || events[phase])
  function cueHeading() {
    if (praise) return praise.heading
    if (page === 1)
      return guess
        ? t('你选了「' + guessLabel + '」', 'You chose “' + guessLabel + '”')
        : t('和团团一起找证据', 'Look for clues with me')
    if (applyingNow && extra.transfer && subtraction) return t('独立验证', 'Independent check')
    if (applyingNow)
      return extra.transfer
        ? t('换个例子，自己试一试', 'Try a new example on your own')
        : t('动手验证', 'Test it')
    if (alt !== null)
      return task.support
        ? t('一起拆成小步骤', 'Let’s try smaller steps')
        : t('来试试挑战', 'Let’s try a challenge')
    if (!task.support) return t('来试试新题吧。', 'Try a new example.')
    if (prediction === null) return t('接着试一试。', 'Let’s keep going.')
    return pathMessage(reason, t)
  }
  const theme =
    suggestedBrief?.topic === follow
      ? suggestedBrief.goal
      : chosen && follow.trim() === chosen.question
        ? chosen.goal
        : topicGoal(follow, b.en)
  const related = matchQuestion(follow)
  const canTry =
    related && related !== b.id && related.startsWith('share-') && related !== matchQuestion(topicOf(b))
  const revisit = guess?.revisit && evidence ? guess.revisit : null
  const conclusions = correctConclusions(evidence, t)
  const unsure = t('我还不确定', 'I’m not sure yet')
  const giver = distributor(b)
  const opening = [b.lines[0], roleLine(giver, b.tasks[0].shares ?? 2, en)].filter(Boolean).join(' ')
  const countBySight = comparingBlocks && !trial
  const question = countBySight ? blockQuestion(b.tasks[0], coach.question, en) : coach.question
  const shared = page === 3 && shareReview(evidence, en)
  const review = shared && {
    ...shared,
    question: storyReview(b.motif, en, shared.question, 'share'),
    spoken: storyReview(b.motif, en, shared.spoken, 'share'),
  }
  // Keep the illustrated example separate from completed work in the report.
  const comparison = comparingBlocks && blockReflection(b)
  const reviewEvidence = evidence?.second?.task.workshop ? evidence.second : evidence
  const reflectionQuestion = comparison
    ? comparison.line
    : workshop
      ? b.lines[3]
      : storyReview(b.motif, en, b.lines[3])
  const reviewClue = comparison
    ? outcomes.first
      ? comparison.board.feedback
      : comparison.board.hint
    : reviewEvidence?.task.feedback || (finished ? task.task.feedback : b.tasks[0].hint)
  const talk = retell ? reviewClue : reflectionQuestion
  const home = () => (trial ? ctx.endTrial(b.id) : b.sample ? go('home') : go('library'))
  function reflectNow(choice) {
    reflect(choice)
    if (revisit) speak(revisit, en)
  }
  function advance(n) {
    stopSpeech()
    turn(n)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    if (page) stage.current?.focus({ preventScroll: true })
    return stopSpeech
  }, [page])
  function retryActivity() {
    // Keep the child's prediction and unfinished board. Only an explicit reset starts over.
    reflect(null)
    expand(false)
    if (skipped && !evidence) {
      apply(false)
      swap(null)
      advance(1)
    } else advance(2)
  }
  const report =
    (restored?.activity ? null : restored) ||
    skillReport ||
    reportFor(
      firstIssue?.task || b.tasks[0],
      firstIssue?.type,
      firstTry.hint || firstTry.demo || firstTry.misses > 0,
      firstIssue && !Object.keys(outcomes).length ? { [firstIssue.step]: false } : outcomes,
      firstIssue?.step,
    )
  const observed =
    report ||
    (auto &&
      b.tasks[0].lab !== 'share' && {
        activity: b.id,
        ...blockProfile(b, events.stats),
        done: outcomes.first === true,
        transfer: outcomes.test === true,
        helped: !!events.help,
        issue: ['first', 'practice', 'test'].some((step) => events[step] === 'retry') ? 'retry' : null,
        steps: ['first', 'practice', 'test']
          .filter((step) => events[step] === 'retry')
          .map((step) => ({ step, issue: 'retry' })),
      })
  const summary =
    observed &&
    (restored || {
      ...observed,
      challenge,
      steps:
        observed.steps ||
        ['first', 'practice', 'test']
          .filter((k) => ['excess', 'compare', 'round'].includes(events[k]))
          .map((step) => ({ step, issue: events[step] })),
      stats: events.stats,
      ...(auto && {
        ref: attemptRef,
        trial,
        idea: prediction,
        hints: events.hints || 0,
        wrong: events.wrong,
        style: b.teachingStyle ?? 0,
        age: b.ageYears || ctx.age,
        ...(b.skipSavedInterest === true && { skipSavedInterest: true }),
      }),
    })
  // Upsert the same short summary on a mistake, on correction and on completion.
  // Do not recreate cleared summaries simply by reopening the end screen.
  const snapshot =
    auto &&
    summary &&
    !restored &&
    (summary.issue || page === 4 || (summary.stats && Object.keys(outcomes).length > 0))
      ? JSON.stringify(summary)
      : ''
  const previousSnapshot = useRef(start.page === 4 || prior ? snapshot : '')
  React.useLayoutEffect(() => {
    if (snapshot && snapshot !== previousSnapshot.current) ctx.learning.save(JSON.parse(snapshot))
    previousSnapshot.current = snapshot
  }, [snapshot])
  function reset() {
    if (auto) newRef(crypto.randomUUID())
    log({})
    forgetSaved(null)
    setChallenge(null)
    observeIssue(null)
    record({})
    pausedBoards.current.clear()
    apply(false)
    setShareCheck(null)
    missedBoards.current.clear()
    remember(null)
    pick(null)
    updateFirst(newAttempt())
    skip(false)
    updateSecond(newAttempt())
    swap(null)
    reflect(null)
    expand(false)
    finish(false)
    choosePath(null)
    editQuestions({})
    advance(0)
  }
  return (
    <main className="inquiry" ref={stage} tabIndex={-1}>
      <div className="lessonHead">
        <Button
          className="back"
          onClick={() => {
            stopSpeech()
            ask(true)
          }}
        >
          <ArrowLeft />
          {trial ? ctx.t('结束核对', 'Finish checking') : nav}
        </Button>
        <span className="lessonSource">
          {b.sample
            ? t('互动样课', 'Sample')
            : b.origin === 'adaptive'
              ? t('本机组课', 'On device')
              : t('AI 定制课', 'AI lesson')}
        </span>
        <span className="progressText" role="status" aria-atomic="true">
          {!stepNumber ? (
            stepName
          ) : (
            <>
              {stepNumber} <span className="stageLabel">{stepName}</span>
            </>
          )}
        </span>
        <div className="lessonVoice">
          <SpeechNotice t={t} compact />
        </div>
      </div>
      {page < 4 && <LessonAudioClue task={page < 3 ? task.task : null} t={t} en={en} />}
      {page < 4 && (
        <div aria-hidden className="stepsDots">
          {stages.map(([, name], i) => (
            <i key={name} className={i < active ? 'active' : ''} />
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
                line={opening + ' ' + question}
                auto
              />
            </div>
            <p className="opening">{opening}</p>
            <h1>{question}</h1>
            {countBySight && (
              <span className="srOnly">
                {[0, 1].map((side) => audibleBlocks(b.tasks[0], side, en)).join(en ? '. ' : '。')}
              </span>
            )}
            <div className="suggestedIdeas">
              {coach.ideas.map((idea, i) => (
                <div key={i}>
                  <Button className="think" onClick={() => chooseIdea(i)}>
                    {predictionLabel(b, i)}
                    <ArrowRight />
                  </Button>
                  <Voice line={predictionLabel(b, i)} t={t} en={en} compact className="speakSmall" />
                </div>
              ))}
              <div>
                <Button className="back" onClick={() => chooseIdea(-1)}>
                  <Question />
                  {unsure}
                </Button>
                <Voice line={unsure} t={t} en={en} compact className="speakSmall" />
              </div>
            </div>
          </div>
        </section>
      )}
      {(page === 1 || page === 2) && (
        <div className="workbench" key={page}>
          {showCue && (
            <div className="teacher cue" role="status">
              <Character />
              <div>
                <strong>{cueHeading()}</strong>
                {cueLine && <p>{praise?.detail ?? cueLine}</p>}
              </div>
              {cueLine && <Voice line={cueLine} en={en} t={t} compact className="speakSmall" />}
            </div>
          )}
          {page === 2 && evidence?.task.lab === 'share' && task.task.kind === 'choice' && (
            <Evidence {...evidence} t={t} hideAnswer />
          )}
          <Play
            key={boardKey}
            onShareCheck={checkSharing}
            interest={b.motif}
            firstTool={page === 1 ? b.firstTool : null}
            startWithFrame={subtraction && page === 1 && prediction === 1}
            moonTest={moon && { ...moon, guided: scene.support }}
            resume={pausedBoards.current.get(boardKey)}
            task={giver && task.task.lab === 'share' ? { ...task.task, giver } : task.task}
            en={en}
            trial={trial}
            line={
              giver && task.task.lab === 'share'
                ? [roleLine(giver, task.task.shares ?? 2, en), task.line].join(' ')
                : task.line
            }
            opening={page === 1 && b.sample ? prediction : null}
            prelude={page === 1 ? reply : bridge}
            onEvidence={(result) => remember((first) => (first ? { ...first, second: result } : result))}
            previouslyMissed={!!events[phase]}
            previouslyHinted={!!events.stats?.[phase]?.hints}
            justPredicted={justPredicted}
            onHelp={observe}
            onSolved={() => log((prev) => ({ ...prev, stats: recordAction(prev.stats, phase, 'pass') }))}
            next={(didSkip, progress) => {
              const activity = phase
              if (didSkip) log((prev) => ({ ...prev, stats: recordAction(prev.stats, phase, 'skip') }))
              if (activity === 'test')
                setChallenge(
                  didSkip
                    ? 'skipped'
                    : secondTry.demo || testHint || secondTry.misses > 1
                      ? 'supported'
                      : secondTry.misses
                        ? 'corrected'
                        : 'independent',
                )
              record((prev) => ({ ...prev, [activity]: !didSkip }))
              if (didSkip && progress) pausedBoards.current.set(boardKey, progress)
              else pausedBoards.current.delete(boardKey)
              if (page === 1) {
                skip(didSkip === true)
                advance(2)
              } else if (extra && !applying) {
                stopSpeech()
                apply(true)
                updateSecond(newAttempt())
                stage.current?.focus({ preventScroll: true })
                window.scrollTo(0, 0)
              } else {
                finish(didSkip !== true)
                advance(3)
              }
            }}
          />
          {page === 1 && (
            <Button type="button" variant="link" className="rethink" onClick={reset}>
              <ArrowCounterClockwise />
              {comparingBlocks && firstRow?.attempts
                ? t('重新开始', 'Start over')
                : t('重选猜想', 'Change guess')}
            </Button>
          )}
          {page === 2 && canScaffold && !applying && (
            <Button
              variant="link"
              className="changeWay"
              onClick={() => {
                stopSpeech()
                updateSecond(newAttempt())
                setShareCheck(null)
                apply(false)
                swap(!task.support)
                stage.current?.focus({ preventScroll: true })
                window.scrollTo(0, 0)
              }}
            >
              <ArrowCounterClockwise />
              {task.support ? t('想试试挑战', 'Try a challenge') : t('拆成小步骤', 'Make it simpler')}
            </Button>
          )}
        </div>
      )}
      {review && (
        <section className="shareReview">
          <p className="littleLabel">{t('这次你当小老师', 'Your turn to teach')}</p>
          <h1>{review.question}</h1>
          <div className="reviewBoards">
            {review.boards.map((row, i) => (
              <article key={i}>
                <strong>{row.amount}</strong>
                <span>{row.per}</span>
                <Evidence task={row.task} value={row.value} t={t} hideAnswer />
                <b>{row.left}</b>
                <span className="equation">{row.equation}</span>
              </article>
            ))}
          </div>
          <Voice
            t={t}
            en={en}
            auto
            line={review.spoken}
            label={t('听结果和验算', 'Hear the results and checks')}
          />
          <ReflectionChoices
            t={t}
            en={en}
            title={review.question}
            labels={[t('是', 'Yes'), t('否', 'No'), unsure]}
            selected={reflection}
            choose={(i) => {
              stopSpeech()
              reflect(i)
            }}
          />
          {reflection !== null && reflection !== 2 && (
            <p className="reflectionCue" role="status">
              {(reflection === 0) === review.yes
                ? t('答对了！', 'That’s right! ') + review.fact
                : t('再数一次，检查一下。', 'Count again and check.')}
            </p>
          )}
          {retell || reflection === 2 || (reflection !== null && (reflection === 0) !== review.yes) ? (
            <div className="reviewClueLine" role="status">
              {review.clue}
              <Voice t={t} en={en} line={review.clue} compact className="speakSmall" />
            </div>
          ) : (
            <Button variant="link" className="clue" onClick={() => expand(true)}>
              <Lightbulb />
              {t('给我一点线索', 'Give me a clue')}
            </Button>
          )}
          {!finished && (
            <Button variant="secondary" onClick={retryActivity}>
              {t('回去试试', 'Try again')}
            </Button>
          )}
          <Button variant="primary" onClick={() => advance(4)}>
            {share}
            <ArrowRight />
          </Button>
        </section>
      )}
      {page === 3 && !review && (
        <section className="askScene retellScene">
          {comparison ? (
            <BlockProof
              task={comparison.board}
              caption={outcomes.first ? comparison.board.feedback : coach.question}
            />
          ) : (
            <ResultScene evidence={reviewEvidence} b={b} t={t} />
          )}
          <div className="conversation">
            <p className="littleLabel">{t('这次你当小老师', 'Your turn to teach')}</p>
            {guess && (
              <p className="firstIdea">
                {comparingBlocks
                  ? t(
                      '第一题你猜「' + guessLabel + '」。再做第一题，你会怎么选？',
                      'You guessed “' +
                        guessLabel +
                        '” on the first question. Would you choose it again on that question?',
                    )
                  : t(
                      '刚才你猜「' + guessLabel + '」。现在呢？',
                      'Your first idea was “' + guessLabel + '”. What do you think now?',
                    )}
              </p>
            )}
            <h1>
              {evidence
                ? reflectionQuestion
                : t('先观察一下，你想回去试试吗？', 'Want to look again and try an activity?')}
            </h1>
            <p>
              {t('说给身边的大人听，或者用手比一比。', 'Tell your grown-up or show them with your hands.')}
            </p>
            {evidence && <Voice t={t} en={en} line={talk} auto />}
            {!finished && (
              <Button variant="secondary" onClick={retryActivity}>
                <ArrowCounterClockwise />
                {t('回去试试', 'Try again')}
              </Button>
            )}
            {evidence &&
              (retell ? (
                <p className="quoteClue">{talk}</p>
              ) : (
                <Button variant="link" className="clue" onClick={() => expand(true)}>
                  <Lightbulb />
                  {t('给我一点线索', 'Give me a clue')}
                </Button>
              ))}
            {guess && evidence && (
              <ReflectionChoices
                t={t}
                en={en}
                title={t('现在的想法', 'What do you think now?')}
                labels={[t('我改主意了', 'I changed my mind'), t('我还这么想', 'I still think so')]}
                selected={['change', 'same'].indexOf(reflection)}
                choose={(i) => reflectNow(i ? 'same' : 'change')}
              />
            )}
            <p className="reflectionCue" role="status">
              {reflection && revisit
                ? revisit
                : reflection === 'change'
                  ? t('哪一步让你改主意了？指给我看吧。', 'What changed your mind? Show me.')
                  : reflection === 'same'
                    ? t('把你看到的地方指给我看看吧。', 'Can you point to what you saw?')
                    : null}
            </p>
            <div className="actions">
              <Button variant="primary" onClick={() => advance(4)}>
                {share}
                <ArrowRight />
              </Button>
            </div>
          </div>
        </section>
      )}
      {page === 4 && (
        <section className="familyRecap">
          <p className="littleLabel">
            {trial
              ? t('家长操作回顾', 'Parent activity summary')
              : auto
                ? t('给家长 · 本机学习摘要', 'For grown-ups · Local summary')
                : report
                  ? t('给家长 · 可选择保存在本机', 'For grown-ups · Save locally if you wish')
                  : t('给家长 · 只在这一次显示', 'For grown-ups · This session only')}
          </p>
          {cursorKey && (
            <Button variant="link" onClick={reset}>
              {t('重新开始这节课', 'Restart lesson')}
            </Button>
          )}
          <h1>{t('把刚才的发现带回家', 'Take the discovery home')}</h1>
          <p role="status" className="lessonCompletion">
            {completionText(outcomes, en, trial)}
          </p>
          {report && (
            <SaveReport
              ctx={ctx}
              cursorKey={cursorKey}
              trial={trial}
              age={b.ageYears || ctx.age}
              interest={b.familyTrial ? b.motif || '' : undefined}
              report={summary}
              auto={auto}
              ideaLabel={guessLabel || (prediction === -1 ? unsure : null)}
            />
          )}
          {!report && (
            <section className="learningReport">
              <h2>{t('这节课的练习', 'Practice this lesson')}</h2>
              <p>
                {t('起始想法', 'Starting idea')} · {guessLabel || unsure}
              </p>
              {summary?.stats ? (
                <AttemptSummary report={summary} t={t} activity={b} />
              ) : (
                <p>
                  {t('提示次数', 'Hints used')} · {events.hints || 0}
                </p>
              )}
              {!summary?.stats &&
                ['first', 'practice', 'test']
                  .filter((k) => Object.hasOwn(outcomes, k))
                  .map((k) => (
                    <p key={k}>
                      {
                        {
                          first: t('起始题', 'First activity'),
                          practice: t('分步题', 'Guided practice'),
                          test: t('新题', 'Challenge'),
                        }[k]
                      }{' '}
                      ·{' '}
                      {events[k]
                        ? t('检查后有过调整', 'Needed a correction')
                        : t('本次未记录错法', 'No error recorded')}{' '}
                      · {outcomes[k] ? t('完成', 'Completed') : t('跳过', 'Skipped')}
                    </p>
                  ))}
              <div className="actions reportActions">
                {auto && (
                  <Button variant="link" onClick={() => ctx.go('family')}>
                    {t('查看本机学习档案', 'View local profile')}
                  </Button>
                )}
                <Button variant="primary" onClick={() => replayTask(true)}>
                  {t('直接练习推荐题', 'Play recommended activity')}
                </Button>
              </div>
              {replay && (
                <Dialog
                  className="personalDialog"
                  title={t('再练一次', 'Practice again')}
                  close={() => replayTask(false)}
                  t={t}
                >
                  <Play
                    task={suggested === 'practice' ? coach.support.task : b.tasks[1]}
                    line={suggested === 'practice' ? coach.support.line : b.lines[2]}
                    en={en}
                    next={() => replayTask(false)}
                  />
                </Dialog>
              )}
            </section>
          )}
          <div className="recapNote">
            <Character />
            <div>
              <h2>{titleOf(b)}</h2>
              {!trial && prediction !== null && (
                <p className="guessRecap">
                  {guess
                    ? t('最初选择「' + guessLabel + '」', 'First chose “' + guessLabel + '”')
                    : t('先观察，再判断。', 'Started by watching.')}
                  {reflection === 'change'
                    ? t('，后来改了主意。', ', then changed their mind.')
                    : reflection === 'same'
                      ? t('，仍保留原来的想法。', ', and kept that idea.')
                      : guess
                        ? t('。', '.')
                        : ''}
                </p>
              )}
              {conclusions.map((text) => (
                <p className="observed" key={text}>
                  <b>{text}</b>
                </p>
              ))}
              {trial && !conclusions.length && (
                <p>{t('家长这次没有完成题目。', 'No activities were completed during the parent check.')}</p>
              )}
              {!trial && prediction !== null && (
                <>
                  <p className="pathTrace">
                    {describeFirst(reason, t) + ' '}
                    {applyingNow && extra.transfer
                      ? t('分步练习后的独立挑战', 'Challenge after guided practice')
                      : task.support
                        ? t('分步练习', 'Small steps')
                        : t('新挑战', 'Challenge')}
                    {!finished
                      ? t('留到下次。', ' left for later.')
                      : needsSupport(secondReason)
                        ? t('在引导下完成。', ' completed with help.')
                        : t('已完成。', ' completed.')}
                  </p>
                  {revisit && (
                    <div className="askAgain">
                      <b>{t('可以追问', 'Ask together')}</b>
                      <p>{revisit}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
          <div className="nextQuestion">
            {coach.paths && (
              <>
                <h2>{t('下一步，怎么接着教？', 'Where should we go next?')}</h2>
                <RadioGroup className="followRoutes" aria-label={t('选择下一个目标', 'Choose the next goal')}>
                  {['practice', 'challenge'].map((key) => (
                    <Radio key={key} checked={key === nextPath} onClick={() => choosePath(key)}>
                      {key === 'practice' ? <Lightbulb weight="duotone" /> : <Compass weight="duotone" />}
                      <strong>
                        {key === 'practice'
                          ? t('再练一小步', 'Try a smaller step')
                          : comparingBlocks && coach.paths.practice.goal === coach.paths.challenge.goal
                            ? t('换道题挑战', 'Try a new question')
                            : t('换个情境挑战', 'Try a new situation')}
                      </strong>
                      {key === suggested && <small>{t('建议', 'Suggested')}</small>}
                      <span>
                        {comparingBlocks
                          ? key === 'practice'
                            ? t('一起逐个点数，再把两组配成对。', 'Count together, then match the items in pairs.')
                            : t('让孩子先判断，再用配对说明理由。', 'Ask your child to decide, then show why by matching.')
                          : suggestedBrief && key === suggested
                            ? suggestedBrief.goal
                            : coach.paths[key].goal}
                      </span>
                      {comparingBlocks && <span>{coach.paths[key].question}</span>}
                    </Radio>
                  ))}
                </RadioGroup>
              </>
            )}
            <label htmlFor="nextQuestion">{t('孩子还想知道什么？', 'What’s the next question?')}</label>
            <TextField
              id="nextQuestion"
              value={follow}
              maxLength={110}
              onChange={(e) => editQuestions({ ...edits, [nextPath]: e.target.value })}
            />
            <p className="note">
              {comparingBlocks
                ? t(
                    '下一课沿用本课年龄。可以先修改问题，不会带入孩子的作答。',
                    'The next lesson uses the same age. You can edit the question. No answers go with it.',
                  )
                : t(
                    '备课时只带入问题和目标，可先修改。不附带孩子的作答。',
                    'Edit the question before planning. No answers go with it.',
                  )}
            </p>
            {canTry && (
              <Button
                variant="secondary"
                onClick={() => {
                  go('inquiry', related)
                }}
              >
                <Start weight="fill" />
                {t('直接试下一课', 'Try the next sample')}
              </Button>
            )}
            <Button
              variant="primary"
              disabled={!follow.trim()}
              onClick={() =>
                ctx.continueLearning(summary, {
                  topic: follow.trim(),
                  goal: theme,
                  en: b.en,
                  ...(comparingBlocks && { age: b.ageYears }),
                  issue: suggestedBrief?.topic === follow ? suggestedBrief.issue : null,
                  workshop: suggestedBrief?.workshop,
                })
              }
            >
              <Sparkle />
              {ctx.live && !ctx.noLessons
                ? t('用 AI 备下一课', 'Plan the next AI lesson')
                : t('带着问题去备课', 'Plan the next lesson')}
            </Button>
          </div>
          <div className="offscreen">
            <Sun weight="duotone" />
            <div>
              <h2>{t('离开屏幕试一试', 'Try this away from the screen')}</h2>
              <p>{coach.home}</p>
            </div>
          </div>
          <div className="actions">
            {book && (
              <Button variant="secondary" onClick={() => go('stories', book.id)}>
                <BookOpen />
                {title(book, ctx.en)}
              </Button>
            )}
            <Button variant="secondary" onClick={reset}>
              <ArrowCounterClockwise />
              {t('换个猜想再试', 'Try a different guess')}
            </Button>
            <Button variant="link" onClick={home}>
              <House />
              {trial
                ? ctx.libraryTrial
                  ? ctx.t('回到我的内容', 'Back to my content')
                  : ctx.t('返回审核', 'Back to review')
                : b.sample
                  ? t('回首页', 'Home')
                  : t('我的内容', 'My content')}
            </Button>
          </div>
        </section>
      )}
      {leave && (
        <Dialog title={t('现在离开课堂？', 'Leave this lesson?')} t={t} close={() => ask(false)}>
          <p>
            {cursorKey
              ? t(
                  '保留进度和学习摘要。算术与钟表的错答对照只存本机。',
                  'Progress and summaries are saved. Exact arithmetic and clock mistakes stay on this device.',
                )
              : t('这次的作答不会保存。', 'These answers won’t be stored.')}
          </p>
          <div className="actions">
            <Button variant="secondary" onClick={home}>
              {t('离开', 'Leave')}
            </Button>
            <Button variant="primary" onClick={() => ask(false)}>
              {t('继续', 'Keep going')}
            </Button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
