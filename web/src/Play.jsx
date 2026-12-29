import { Button, Radio, RadioGroup } from './Controls'
import { blockName, blockUnit } from '../../server/countLesson.mjs'
import { Block, BlockSpread, BlockBaskets, blockOption, blockQuestion, isBlockBoard } from './BlockBoard'
import { Workshop } from './Workshop'
import { TopicArt } from './TopicArt'
import { subjectOf } from './topicSubjects'
import './activityArt'
import { discussionInventory } from './discussions'
import { portion } from './discoveries'
import { goalName, phaseType } from './experimentRules'
import { Experiment, Grape, Moon, Swatches } from './Experiments'
import { Voice, speakStep, ManualNarration, useLessonFeedback } from './Voice'
import { phoneticClip, stopSpeech } from './speech'
import { pinyinReading } from '../../server/pinyinLesson.mjs'
import { Picture } from './Commons'
import React, { useState, useEffect } from 'react'
import {
  ArrowRight,
  Lightbulb,
  Lamp,
  ProjectorScreen,
  Check,
  Star,
  Planet,
  Rocket,
  Heart,
  PawPrint,
  Train,
  Egg,
  ArrowCounterClockwise,
} from '@phosphor-icons/react'
import { words, choices } from './materials'
import { shuffled, scramble, orderedPick, matchPick, solution } from './gameRules'

export function Art({ name, alt = '' }) {
  if (name === 'grape') return <Grape className="lessonPic" />
  if (name === 'block') return <Block />
  const symbol = { cookie: '🍪', dinosaur: '🦕', rocket: '🚀' }[name]
  if (symbol)
    return (
      <span className="lessonSymbol" aria-label={alt}>
        {symbol}
      </span>
    )
  const item = words.find((w) => w.en === name)
  const Icon =
    { train: Train, planet: Planet, star: Star, rocket: Rocket, heart: Heart, paw: PawPrint, egg: Egg }[
      name
    ] || Star
  return item ? (
    <Picture priority className="lessonPic" alt={alt} src={item.pic} />
  ) : (
    <Icon aria-label={alt} className="lessonSymbol" weight="duotone" />
  )
}
// Show the actual inventory before the child chooses a method. No plate groups yet.
export function LessonArt({ b, index = 0 }) {
  const recap = index === 3 && b.familyTrial && b.tasks?.[1]?.kind === 'compare' && isBlockBoard(b.tasks[1])
  const task = b.tasks?.[recap ? 1 : Math.max(0, index - 1)]
  if (isBlockBoard(task)) return <BlockSpread task={task} label={b.lines[index] || b.title} />
  const inventory = task?.lab === 'share' ? task : discussionInventory(b, index)
  const subject = subjectOf(b.topic)
  if (!inventory && subject) return <TopicArt subject={subject} en={b.en} />
  if (!inventory) return <Art name={b.illustration} />
  const { target, object } = inventory
  return (
    <div
      className="countedArt"
      role="img"
      aria-label={portion(target, object, b.en)}
      style={{ '--items-across': target <= 4 ? target : Math.ceil(target / 2) }}
    >
      {Array.from({ length: target }, (_, i) => (
        <Art key={i} name={object} />
      ))}
    </div>
  )
}
export function taskAnswer(task, t) {
  const answer = task.kind === 'experiment' ? goalName(task, t) : solution(task)
  if (task.kind !== 'compare' || !isBlockBoard(task)) return answer
  return blockOption(task, Number(answer), t)
}
export function TaskSummary({ task, t }) {
  const name = task.workshop
    ? task.workshop.type === 'clock'
      ? t('拨动钟面', 'Set the clock')
      : task.workshop.type === 'subtraction'
        ? t('数轴与十格框', 'Number line and ten-frame')
        : t('数轴跳步', 'Number line')
    : {
        experiment: t('动手实验', 'Experiment'),
        order: t('按序排列', 'Put in order'),
        pair: t('配对', 'Match pairs'),
        count: t('数一数', 'Count'),
        build: t('动手摆放', 'Fill a basket'),
        compare: t('比较数量', 'Compare amounts'),
      }[task.kind] || t('选择', 'Choose')
  return (
    <small className="taskSummary">
      {name} · {t('答案', 'Answer')} {taskAnswer(task, t)}
      <br />
      {t('提示', 'Hint')} · {task.hint}
      {task.feedback && (
        <span className="previewFeedback">
          {t('完成后', 'After success')} · {task.feedback}
        </span>
      )}
      {task.clues?.map(
        (entry, i) =>
          entry && (
            <span className="reviewClue" key={i}>
              <b>{task.options[i]}</b> → {entry}
            </span>
          ),
      )}
    </small>
  )
}
// A hint can reveal the matching rows without a wrong answer. Praise a
// correction only after an actual miss on this board, including after reload.
export function blockFeedback(task, missed, t) {
  return (isBlockBoard(task) || task.object === 'block') && missed
    ? t('改对了！', 'You fixed it! ') + task.feedback
    : task.feedback
}
// Keep the explanation tied to the selected group even when the trays swap sides.
export function blockCorrection(task, picked, level, en) {
  const i = picked === task.a ? 0 : 1
  const other = i === 0 ? task.b : task.a
  const smaller = picked < other
  const chosen = blockName(task, i, en, picked === 1)
  const partner = blockName(task, 1 - i, en, other === 1)
  const t = (zh, english) => (en ? english : zh)
  const reason = t(
    `这次选反啦！你选的${chosen}有 ${picked} ${blockUnit(task, i)}，比${partner}的 ${other} ${blockUnit(task, 1 - i)}${smaller ? '少' : '多'}。`,
    `Not quite. You chose ${picked} ${chosen}. That’s ${smaller ? 'fewer' : 'more'} than ${other} ${partner}. `,
  )
  if (task.scene && level <= 1) return reason + task.hint + t('配完再选一次吧。', ' Then choose again.')
  // At prediction time the child can only select a whole group.
  if (level === 0)
    return reason + t('拖动或点选，配完再选一次吧。', 'Drag or tap to match all pairs, then choose again.')
  if (level >= 3)
    return (
      reason +
      t(`再试试 ${other} ${blockUnit(task, 1 - i)}${partner}。`, `Try the group with ${other} ${partner}.`)
    )
  if (level === 2)
    return reason + t('看看连线，哪边还有没配对的？', 'Follow the lines. Which side has unpaired items?')
  return (
    reason +
    (smaller
      ? t('每块只配一次，哪边有多出来的积木？', 'Pair each block only once. Which side has extras?')
      : t('每块只配一次，哪边先配完？', 'Pair each block only once. Which side runs out first?'))
  )
}
export function quantityMiss(task, n, paired, t) {
  const retry = {
    type: 'retry',
    observation:
      task.kind === 'build'
        ? t('第一次检查时，篮子里有 ' + n + ' 个。', 'The first check showed ' + n + ' in the basket.')
        : '',
  }
  // Count the automatic switch once, never a tap, a repeated check or a restored board.
  return task.kind === 'compare' && isBlockBoard(task) && !paired
    ? [retry, { type: 'hint', automatic: true }]
    : [retry]
}
function BlockReadback({ line, t, en }) {
  const manual = React.useContext(ManualNarration)
  return manual && <Voice line={line} en={en} t={t} compact className="speakSmall" />
}
// Keep the answer independent of the random left/right placement. All interaction
// state lives only in this scene. The network sees neither taps nor mistakes.
function QuantityTask({
  task,
  line: originalLine,
  trial,
  en,
  t,
  next,
  onHelp,
  onSolved,
  prelude,
  onEvidence,
  previouslyMissed,
  previouslyHinted,
  justPredicted,
}) {
  const speak = useLessonFeedback()
  const [values] = useState(() => shuffled([task.a, task.b]))
  const [count, put] = useState(0)
  const [attempt, check] = useState(null)
  const [hint, guide] = useState(false)
  const [misses, miss] = useState(0)
  const [matching, match] = useState({ pairs: [], extras: [] })
  const building = task.kind === 'build'
  const blocks = isBlockBoard(task)
  const line = blocks && !trial && !building ? blockQuestion(task, originalLine, en) : originalLine
  // A restored pairing board has already moved past the prediction.
  const [resumePaired] = useState(blocks && !justPredicted && (previouslyMissed || previouslyHinted))
  const missed = misses > 0 || !!previouslyMissed
  const paired = blocks && (missed || hint || !!previouslyHinted)
  const matchingNeeded = paired && matching.pairs.length < Math.min(...values)
  const target = Number(solution(task))
  const won = attempt === target
  const max = task.amount > 5 ? 10 : 5
  const less = task.direction === 'fewer'
  const blockPrompt = !paired
    ? task.guided
      ? t('从上往下数，再选一组。', 'Count from top to bottom, then choose a group.')
      : t('每个只数一次，再选一组。', 'Count each item once, then choose a group.')
    : matchingNeeded
      ? t('每个只配一次，配完再选。', 'Match each item once, then choose.')
      : less
        ? t('哪边先配完？', 'Which side ran out first?')
        : t('哪边还有没配对的？', 'Which side has extras?')
  const instruction = building
    ? t('请摆出 ' + target + ' 个。', 'Put ' + target + ' in the basket.')
    : less
      ? t('哪一篮更少？', 'Which basket has fewer?')
      : t('哪一篮更多？', 'Which basket has more?')
  const explanation = building
    ? count < target
      ? t('还差 ' + (target - count) + ' 个，再添一点。', 'Add ' + (target - count) + ' more.')
      : count > target
        ? t('多了 ' + (count - target) + ' 个，拿走一些。', 'Take ' + (count - target) + ' out.')
        : t('数量一样了，检查一下吧。', 'Ready to check!')
    : t(
        '一边有 ' + task.a + ' 个，另一边有 ' + task.b + ' 个。',
        'One basket has ' + task.a + '. The other has ' + task.b + '.',
      )
  const cue = (level, picked) =>
    blocks
      ? blockCorrection(task, picked, level, en)
      : level === 1
        ? t('逐个点着数，再和要求比一比。', 'Count one at a time. Compare with the goal.')
        : level === 2
          ? building
            ? count < target
              ? t(
                  '篮子里有 ' + count + ' 个，先添一个再数。',
                  'There are ' + count + ' items. Add one, then count again.',
                )
              : t(
                  '篮子里有 ' + count + ' 个，先拿走一个再数。',
                  'There are ' + count + ' items. Take one out and count again.',
                )
            : t(
                '左右各取一个配成对，看看哪边有剩下的。',
                'Pair one from each basket. Which side still has extras?',
              )
          : building
            ? t('对照目标 ' + target + ' 个。', 'Compare with the target of ' + target + '. ') + explanation
            : t('比较后选 ' + target + ' 个的篮子。', 'Choose the basket with ' + target + ' items.')
  const success = blockFeedback(task, missed, t)
  const copy = won ? success : attempt !== null ? cue(misses, attempt) : hint ? task.hint : ''
  const retrying = attempt !== null && !won
  const basket = (n) => Array.from({ length: n }, (_, i) => <Art key={i} name={task.object} />)
  function verify(n) {
    if (won || matchingNeeded) return
    check(n)
    if (n === target) onSolved?.()
    if (n !== target) {
      for (const event of quantityMiss(task, n, paired, t)) onHelp?.(event)
      miss(misses + 1)
      guide(misses >= 1)
    }
    speak(n === target ? success : cue(misses + 1, n), en)
  }
  function adjust(delta) {
    const value = count + delta
    if (value < 0 || value > max || won) return
    check(null)
    put(value)
    guide(false)
    speak(String(value), en)
  }
  return (
    <section className="challenge game quantity">
      <div className="question">
        <h2>{line}</h2>
        <Voice
          t={t}
          line={line}
          en={en}
          prelude={resumePaired ? null : prelude}
          auto
          compact
          className="speakSmall"
        />
      </div>
      {/* Keep the reason above the newly expanded rows on a small screen. */}
      {blocks && !won ? (
        <p className={retrying ? 'feedback tryAgain' : 'mathPrompt'} role="status">
          {retrying ? copy : blockPrompt}
        </p>
      ) : (
        (!won || (!blocks && task.object !== 'block')) && <p className="mathPrompt">{instruction}</p>
      )}
      {!blocks && (misses >= 2 || (building && task.object === 'block' && misses > 0)) && !won && (
        <div className="moveGuide">
          {building
            ? '●'.repeat(count) + ' / ' + '○'.repeat(target)
            : values.map((n) => '●'.repeat(n)).join(' | ')}
        </div>
      )}
      {building ? (
        <>
          <div className="quantityTray" aria-label={t('篮子', 'Basket')}>
            {count ? basket(count) : <span>{t('空篮子', 'Empty basket')}</span>}
          </div>
          <div className="actions controls">
            <Button
              className={'secondary' + (hint && count > target ? ' target' : '')}
              disabled={won || !count}
              onClick={() => adjust(-1)}
            >
              {t('拿走一个', 'Take one')}
            </Button>
            <output aria-live="polite">{count}</output>
            <Button
              className={'secondary' + (hint && count < target ? ' target' : '')}
              disabled={won || count >= max}
              onClick={() => adjust(1)}
            >
              {t('放入一个', 'Add one')}
            </Button>
          </div>
          {!won && (
            <Button variant="primary" onClick={() => verify(count)}>
              {t('检查一下', 'Check')}
            </Button>
          )}
        </>
      ) : blocks ? (
        <BlockBaskets {...{ task, values, en, speak, attempt, verify, won, line, paired, matching, match }} />
      ) : (
        <RadioGroup graded className="quantityCompare" aria-label={line}>
          {values.map((v, i) => (
            <Radio
              checked={attempt === v}
              className={'quantityTray' + (attempt === v ? (won ? ' selected' : ' needsTry') : '')}
              key={i}
              onClick={() => verify(v)}
              aria-label={(i ? t('右边', 'Right') : t('左边', 'Left')) + ' · ' + v}
              disabled={won}
            >
              {basket(v)}
              {(hint || won) && <b>{v}</b>}
            </Radio>
          ))}
        </RadioGroup>
      )}
      {!(blocks && retrying) && (
        <p className={retrying ? 'feedback tryAgain' : 'feedback'} role="status">
          {copy}
        </p>
      )}
      <div className="actions">
        {copy && (blocks || (won && task.object === 'block')) && <BlockReadback line={copy} t={t} en={en} />}
        {won ? (
          <Button
            variant="primary"
            onClick={() => {
              onEvidence?.({ task, value: building ? count : values })
              next(false)
            }}
          >
            {t('继续', 'Continue')}
            <ArrowRight />
          </Button>
        ) : (
          <>
            <Button
              variant="secondary"
              onClick={() => {
                onHelp?.({ type: 'hint' })
                guide(true)
                check(null)
                speak(task.hint, en)
              }}
            >
              <Lightbulb />
              {t('提示', 'Hint')}
            </Button>
            <Button variant="link" onClick={() => next(true)}>
              {t('先跳过', 'Skip for now')}
            </Button>
          </>
        )}
      </div>
    </section>
  )
}
export function Play(props) {
  const t = (zh, en) => (props.en ? en : zh)
  if (props.task.workshop) return <Workshop {...props} t={t} />
  if (props.task.kind === 'experiment') return <Experiment {...props} t={t} />
  return ['build', 'compare'].includes(props.task.kind) ? (
    <QuantityTask {...props} t={t} />
  ) : (
    <StandardTask {...props} />
  )
}

function StandardTask({
  task,
  line,
  en,
  next,
  onHelp,
  onSolved,
  standalone = false,
  prelude,
  onEvidence,
  moonTest,
  resume,
  previouslyMissed,
}) {
  const t = (zh, eng) => (en ? eng : zh)
  const speak = useLessonFeedback()
  const manual = React.useContext(ManualNarration)
  const [phase, setPhase] = useState(resume?.phase ?? 4)
  const phaseReady = !moonTest || phaseType(phase) === moonTest.task.target
  const [listenFirst, showSequence] = useState(task.kind === 'order')
  const spoken =
    task.kind === 'order' && listenFirst
      ? t('听好故事里的顺序。', 'Listen to the order in this story. ') +
        task.options.join(en ? ', then ' : '，接着')
      : moonTest
        ? moonTest.line + ' ' + line
        : line
  const [done, record] = useState([])
  const [selected, pick] = useState(null)
  const [tip, setTip] = useState('')
  const [missedCount, markCountMiss] = useState(!!previouslyMissed)
  const attempts = React.useRef(0)
  const [wrong, wrongPick] = useState(null)
  const [guide, highlight] = useState(false)
  const [won, win] = useState(false)
  const [marked, mark] = useState([])
  const [left] = useState(() => shuffled((task.options || []).map((v, i) => i)))
  // For a sequence scramble the chronological order, not another permutation.
  const [right] = useState(() => scramble(task.kind === 'pair' ? left : task.options?.map((_, i) => i) || []))
  const [numbers] = useState(() => (task.kind === 'count' ? shuffled(choices(task.amount, 0, 6)) : []))
  const [countArt] = useState(() => task.kind === 'count' && Array.from({ length: task.amount }, (_, i) => i))
  useEffect(() => {
    if (!manual) speakStep(spoken, en, prelude)
    return stopSpeech
  }, [spoken, en, prelude, manual])
  function help(option = null, requested = false) {
    if (!phaseReady) {
      onHelp?.({ type: 'hint' })
      highlight(true)
      setTip(moonTest.task.hint)
      speak(moonTest.task.hint, en)
      return
    }
    onHelp?.({ type: requested ? 'hint' : 'retry' })
    const level = requested ? Math.max(2, attempts.current + 1) : attempts.current + 1
    attempts.current = level
    highlight(level >= 3)
    const clue =
      level === 1
        ? {
            count: isBlockBoard(task)
              ? t('每块积木对应一个点，从头数一遍。', 'Each dot stands for a block. Count the dots again.')
              : t('看看最后一个点到的标记。', 'Look at the last item you tapped.'),
            order: t('回想刚刚发生的事。', 'Think back to what just happened.'),
            pair: t('先看左边，再找它的伙伴。', 'Look on the left, then find its partner.'),
          }[task.kind] ||
          task.clues?.[option] ||
          t('再听一次问题，找找关键的词。', 'Listen again. Which words matter?')
        : level === 2
          ? {
              order: t(
                '已排好 ' + done.length + ' 步。找第 ' + (done.length + 1) + ' 步发生的事。',
                'You placed ' + done.length + ' steps. What happens at step ' + (done.length + 1) + '?',
              ),
              count: t(
                '从第一颗点开始，逐个指着读，记住最后一个数。',
                'Point at every dot in order. Remember the last number.',
              ),
              pair:
                selected === null
                  ? t(
                      '选左边还没有配对的第一项，再找右边相符的一项。',
                      'Choose the first unpaired item on the left and look for its match.',
                    )
                  : t(
                      '先读左边的“' + task.options[selected] + '”，再比右边剩下的选项。',
                      'Read “' +
                        task.options[selected] +
                        '” on the left, then compare the remaining choices.',
                    ),
            }[task.kind] ||
            (task.options.some((v) => v === task.hint)
              ? t('排除刚选的，再比较其他选项。', 'Rule out your last pick and compare the others.')
              : task.hint)
          : (task.clues?.[option] && task.clues[option] !== task.hint ? task.clues[option] + ' ' : '') +
            t('看这一步：', 'Try this step: ') +
            (task.kind === 'order'
              ? task.options[done.length]
              : task.kind === 'pair' && selected !== null
                ? task.matches[selected]
                : solution(task))
    setTip(clue)
    speak(clue, en)
  }
  function finish() {
    const feedback = blockFeedback(task, missedCount, t)
    onSolved?.()
    wrongPick(null)
    win(true)
    highlight(false)
    speak(feedback, en)
    setTip(feedback)
  }
  function reset() {
    stopSpeech()
    if (task.kind === 'order') showSequence(true)
    record([])
    attempts.current = 0
    highlight(false)
    pick(null)
    setTip('')
    wrongPick(null)
    win(false)
    mark([])
  }
  function sequence(i) {
    const after = orderedPick(done, i)
    if (after === done) {
      wrongPick(i)
      help()
      return
    }
    speak(task.options[i], en)
    wrongPick(null)
    record(after)
    attempts.current = 0
    highlight(false)
    setTip(t('这一步排对了！', 'That step is right!'))
    if (after.length === left.length) finish()
  }
  function pair(i) {
    if (selected === null) {
      setTip(t('先选左边，再找右边的朋友。', 'Choose something on the left first.'))
      return
    }
    const after = matchPick(done, selected, i)
    if (after === done) {
      wrongPick(i)
      pick(null)
      help()
      return
    }
    if (task.matchEnglish !== false) speak(task.matches[i], task.matchEnglish ?? en)
    wrongPick(null)
    record(after)
    attempts.current = 0
    highlight(false)
    pick(null)
    setTip(t('配对成功！', 'A match!') + ' ' + task.options[i] + ' · ' + task.matches[i])
    if (after.length === left.length) finish()
  }
  const read = (label, english = en) => {
    const han = task.pinyin && pinyinReading(label)
    const clip = han === '波' || han === '坡' ? phoneticClip('initials', han === '波' ? 'b' : 'p') : undefined
    return (
      <Voice
        line={han || label}
        en={han ? false : english}
        clip={clip}
        t={t}
        compact
        className="speakSmall"
      />
    )
  }
  if (listenFirst)
    return (
      <section className="challenge game">
        <div className="question">
          <h2>{t('先听听，这次的故事怎么讲？', 'Listen to the story first.')}</h2>
          {read(spoken)}
        </div>
        <div className="storySteps">
          {task.options.map((part, i) => (
            <div className="storyStep" key={i}>
              <b>{i + 1}</b>
              {task.pictures && <Picture priority src={task.pictures[i]} alt="" />}
              <span>{part}</span>
              {read(part)}
            </div>
          ))}
        </div>
        <Button variant="primary" onClick={() => showSequence(false)}>
          {t('打乱顺序，我来排', 'Mix them up')}
          <ArrowRight />
        </Button>
      </section>
    )
  return (
    <section className={'challenge game' + (moonTest ? ' moonTest' : '')}>
      {moonTest && (
        <>
          <div className="question">
            <h2>{moonTest.line}</h2>
            {read(moonTest.line)}
          </div>
          <div className="moonPair">
            <Picture
              priority
              src="/static/kb2-art/luna/6.webp"
              alt={t('灯照着一个小球', 'A lamp shines on a ball')}
            />
            <Moon
              task={moonTest.task}
              value={phase}
              locked={won}
              explore={won}
              t={t}
              help={guide || moonTest.guided}
              change={(v) => {
                stopSpeech()
                setPhase(v)
                setTip('')
                highlight(false)
                wrongPick(null)
              }}
            />
          </div>
          <p className="phaseInstruction" role="status">
            {won
              ? t('验证完成，可以自由探索了！', 'Test complete! Explore other phases.')
              : phaseReady
                ? t('找到了！现在选一选。', 'You found it! Now choose below.')
                : t('先拨动月历，再选答案。', 'Move the Moon first, then choose below.')}
          </p>
        </>
      )}
      <div className="question">
        <h2>
          {task.kind === 'order' ? t('按刚才听到的顺序排一排。', 'Put the story back in order.') : line}
        </h2>
        {read(line)}
      </div>
      {attempts.current >= (task.kind === 'count' && isBlockBoard(task) ? 1 : 2) && !won && (
        <div className="moveGuide">
          {task.kind === 'count'
            ? '● '.repeat(task.amount)
            : task.kind === 'order'
              ? done
                  .map((i) => task.options[i])
                  .concat('?')
                  .join(' → ')
              : task.kind === 'pair'
                ? (task.options[selected] || '?') + ' ↔ ?'
                : task.options.map((v, i) => <span key={i}>{i === wrong ? <s>{v}</s> : v} </span>)}
        </div>
      )}
      {task.kind === 'order' ? (
        <>
          <div className="stepsRow">
            {left.map((_, i) => (
              <span key={i}>{done.includes(i) ? task.options[i] : i + 1}</span>
            ))}
          </div>
          <div className="cardRow">
            {right.map((i) => (
              <div key={i}>
                {read(task.options[i])}
                <Button
                  className={
                    'tile' + (wrong === i ? ' needsTry' : '') + (guide && i === done.length ? ' target' : '')
                  }
                  disabled={done.includes(i)}
                  onClick={() => sequence(i)}
                >
                  {task.pictures && <Picture priority alt="" src={task.pictures[i]} />}
                  {task.options[i]}
                </Button>
              </div>
            ))}
          </div>
        </>
      ) : task.kind === 'pair' ? (
        <div className="pairGame">
          <RadioGroup aria-label={t('选左边的伙伴', 'Choose on the left')}>
            {left.map((i) => (
              <Radio
                key={i}
                aria-label={task.options[i]}
                className={
                  'tile' +
                  (guide && selected === null && i === left.find((n) => !done.includes(n)) ? ' target' : '')
                }
                disabled={done.includes(i)}
                checked={selected === i}
                onClick={() => {
                  if (selected === i && task.matchEnglish === false) return
                  pick(i)
                  wrongPick(null)
                  setTip(t('再选右边的伙伴。', 'Now choose its partner on the right.'))
                  speak(task.options[i], task.leftEnglish ?? en)
                }}
              >
                {task.pictures ? (
                  <Picture priority src={task.pictures[i]} alt={task.options[i]} />
                ) : (
                  task.options[i]
                )}
                {done.includes(i) && <Check />}
              </Radio>
            ))}
          </RadioGroup>
          <div>
            {right.map((i) => (
              <Button
                key={i}
                className={
                  'tile' + (wrong === i ? ' needsTry' : '') + (guide && selected === i ? ' target' : '')
                }
                disabled={done.includes(i)}
                onClick={() => pair(i)}
              >
                {task.matches[i]}
                {done.includes(i) && <Check />}
              </Button>
            ))}
          </div>
        </div>
      ) : task.kind === 'count' ? (
        <>
          <div className="pieces">
            {countArt.map((i) => (
              <Button
                key={i}
                aria-label={t('点数', 'Count item') + ' ' + (i + 1)}
                className={guide && i === countArt.find((n) => !marked.includes(n)) ? 'target' : ''}
                disabled={won || marked.includes(i)}
                onClick={() => {
                  mark([...marked, i])
                  speak(String(marked.length + 1), en)
                }}
              >
                {isBlockBoard(task) ? (
                  <Block task={task} group={i < task.split ? 0 : 1} />
                ) : (
                  <Art name={task.object} />
                )}
                {marked.includes(i) && <span className="ordinal">{marked.indexOf(i) + 1}</span>}
              </Button>
            ))}
          </div>
          <RadioGroup graded className="answers" aria-label={line}>
            {numbers.map((n) => (
              <Radio
                checked={won ? n === task.amount : wrong === n}
                key={n}
                disabled={won || marked.length !== task.amount}
                className={wrong === n ? 'needsTry' : ''}
                onClick={() => {
                  wrongPick(n)
                  if (n === task.amount) finish()
                  else {
                    markCountMiss(true)
                    help()
                  }
                }}
              >
                {n}
              </Radio>
            ))}
          </RadioGroup>
          {marked.length !== task.amount && (
            <p>{t('先逐个点一遍，再选数字。', 'Tap every object, then choose the number.')}</p>
          )}
        </>
      ) : (
        <RadioGroup graded className="cardRow" aria-label={line}>
          {left.map((i) => (
            <div key={i}>
              {read(task.options[i])}
              <Radio
                checked={(selected ?? wrong) === i}
                className={
                  'tile' + (wrong === i ? ' needsTry' : '') + (guide && i === task.answer ? ' target' : '')
                }
                disabled={won || !phaseReady}
                onClick={() => {
                  pick(i === task.answer ? i : null)
                  wrongPick(i)
                  i === task.answer ? finish() : help(i)
                }}
              >
                {task.swatches && <Swatches paints={task.swatches[i]} />}
                {task.symbols?.[i] === 'lamp' && <Lamp className="storySymbol" weight="duotone" />}
                {task.symbols?.[i] === 'screen' && (
                  <ProjectorScreen className="storySymbol" weight="duotone" />
                )}
                {task.options[i]}
              </Radio>
            </div>
          ))}
        </RadioGroup>
      )}
      <p className={wrong !== null ? 'feedback tryAgain' : 'feedback'} role="status">
        {tip}
      </p>
      <div className="actions">
        {won && task.object === 'block' && <BlockReadback line={tip} t={t} en={en} />}
        {!won && (
          <Button
            variant="secondary"
            onClick={() => {
              highlight(true)
              wrongPick(null)
              help(null, true)
            }}
          >
            <Lightbulb />
            {t('提示', 'Hint')}
          </Button>
        )}
        {(task.kind === 'order' || task.kind === 'pair') && (
          <Button variant="link" onClick={reset}>
            <ArrowCounterClockwise />
            {t('重来', 'Reset')}
          </Button>
        )}
        {won ? (
          <Button
            variant="primary"
            onClick={() => {
              onEvidence?.(
                moonTest
                  ? { task: moonTest.task, value: phase }
                  : {
                      task,
                      value:
                        task.kind === 'count' ? marked.length : task.kind === 'choice' ? task.answer : done,
                    },
              )
              next(false)
            }}
          >
            {standalone ? t('下一组', 'Next round') : t('继续', 'Continue')}
            <ArrowRight />
          </Button>
        ) : (
          !standalone && (
            <Button variant="link" onClick={() => next(true, moonTest ? { phase } : undefined)}>
              {t('跳过', 'Skip')}
            </Button>
          )
        )}
      </div>
    </section>
  )
}
