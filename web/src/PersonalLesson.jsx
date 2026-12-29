import { Button, CheckChoice, CheckField, Dropdown, Radio, RadioGroup } from './Controls'
import { familyAvailability } from './access'
import { blockPair, countFor, countIssue, familyAgeGroup } from '../../server/countLesson.mjs'
import {
  statedAge,
  checkedArithmetic,
  workshopFor,
  arithmeticFor,
  explicitShare,
} from '../../server/taskBrief.mjs'
import { adaptiveLesson, predictFocus } from './adaptive'
import React, { useState } from 'react'
import { ArrowRight, Sparkle } from '@phosphor-icons/react'
import { Dialog, ErrorNote } from './Commons'
import { ShareTutor } from './ShareTutor'
import { sharesMatch, place } from './experimentRules'
import { demoBoards } from './learning'
import { portion, matchQuestion } from './discoveries'
import { topicLanguage } from './lessonLanguage'
import {
  personalGoal,
  personalRequest,
  styles,
  sharingIssue,
  reportFor,
  directions,
  lessonInterests,
  lessonGoalParts,
  validInterestGoal,
} from './learning'
import { ReportText, LearnerSelect, NextPractice, InterestGoalField } from './LearningReport'
import { problemText } from './catalog'
import { edition, familyBoard, validShare, sharingCopy, motifs } from '../../server/taskBrief.mjs'

export function TutorDemo({ ctx, close, topic }) {
  const { t, go } = ctx
  const { task, examples, id } = demoBoards(topic, ctx.age)
  const exampleOnly =
    !matchQuestion(topic)?.startsWith('share-') &&
    !validShare(familyBoard({ topic, ageGroup: ctx.age >= 5 ? '5-6' : '3-4' }))
  const amount = portion(task.target, task.object, ctx.en)
  const [index, pick] = useState(0)
  const [values, set] = useState(examples[0])
  const [checked, check] = useState(false)
  const [issue, observe] = useState(null)
  const initial = index >= 0 && index < examples.length ? sharingIssue(task, examples[index]) : null
  const method = sharingIssue(task, values)
  const report = reportFor(task, issue || initial, !!(issue || initial), { first: true })
  function change(v) {
    set(v)
    check(sharesMatch(v, task.target))
  }
  const done = sharesMatch(values, task.target)
  return (
    <Dialog
      title={t('同一题，换一种教法', 'One problem, different approaches')}
      t={t}
      close={close}
      className="personalDialog"
    >
      <p className="demoLabel">
        {t('本机互动演示 · 不调用 AI，不记入档案', 'Local demo · No AI request or saved results')}
      </p>
      {exampleOnly && (
        <p className="note">
          {t(
            '这个问题没有匹配到分盘题，以下是独立的香蕉示例。',
            'This question did not match a sharing board. Here is a separate banana example.',
          )}
        </p>
      )}
      <h3>
        {task.recipient === 'bird'
          ? t(amount + '分给 ' + task.shares + ' 只小鸟', amount + ' for ' + task.shares + ' birds')
          : t(amount + '分给 ' + task.shares + ' 位朋友', amount + ' for ' + task.shares + ' friends')}
      </h3>
      <p>
        {t(
          '选一种摆法看教具，或从空盘开始。摆好再检查。',
          'Try a starting example or start empty. Check when ready.',
        )}
      </p>
      <RadioGroup aria-label={t('摆法', 'Starting example')} className="stylePicks">
        <Radio
          checked={index === -1}
          onClick={() => {
            pick(-1)
            change(Array(task.shares).fill(0))
            observe(null)
          }}
        >
          {t('空盘试试', 'Start empty')}
        </Radio>
        {[...examples, Array(task.shares).fill(Math.floor(task.target / task.shares))].map((row, i) => (
          <Radio
            key={i}
            checked={i === index}
            onClick={() => {
              pick(i)
              change(row)
              observe(sharesMatch(row, task.target) ? issue || initial : null)
            }}
          >
            {row.join(' · ')}
          </Radio>
        ))}
      </RadioGroup>
      <div className="freePlates">
        {values.map((n, i) => (
          <div key={i}>
            <Button
              disabled={n === 0}
              aria-label={t('从第' + (i + 1) + '盘拿一个', 'Take one from plate ' + (i + 1))}
              onClick={() => change(place(values, task.target, i, -1))}
            >
              −
            </Button>
            <strong>{n}</strong>
            <Button
              disabled={values.reduce((a, b) => a + b, 0) >= task.target}
              aria-label={t('给第' + (i + 1) + '盘一个', 'Give one to plate ' + (i + 1))}
              onClick={() => change(place(values, task.target, i, 1))}
            >
              ＋
            </Button>
          </div>
        ))}
      </div>
      <p>
        {t('盘外还有 ', 'Left outside · ')}
        {task.target - values.reduce((sum, n) => sum + n, 0)}
      </p>
      <Button
        variant="secondary"
        onClick={() => {
          check(true)
          if (!done) observe(sharingIssue(task, values))
        }}
      >
        {t('检查我的摆法', 'Check my arrangement')}
      </Button>
      {checked && !done && <p role="status">{t('再试试下面的办法。', 'Try the approach below.')}</p>}
      {method && (index >= 0 || issue) && (
        <ShareTutor t={t} method={method} task={task} values={values} change={change} />
      )}
      {!checked && done && (
        <p role="status">
          {t(
            '各盘已经一样多了，点“检查我的摆法”核对剩余。',
            'The plates match. Check your arrangement to verify the leftovers.',
          )}
        </p>
      )}
      {checked && done && (
        <div className="demoOutcome" role="status">
          <strong>{issue || initial ? t('改对了！', 'You fixed it!') : t('分对了！', 'Correct!')}</strong>
          <h3>{t('家长报告示例', 'Sample family report')}</h3>
          <ReportText t={t} report={report} demo />
          <NextPractice ctx={ctx} report={report} />
        </div>
      )}
      <Button variant="primary" onClick={() => go('discover', id)}>
        {t('让孩子从头试一遍', 'Start from the beginning')}
        <ArrowRight />
      </Button>
    </Dialog>
  )
}
export function PersonalLesson({
  ctx,
  topic,
  close,
  inline = false,
  editOptions = false,
  deferChecking = false,
}) {
  const { t, learning, generation, age, owner } = ctx
  const recommendation =
    ctx.recommendation?.topic === topic && ctx.recommendation.index === learning.index
      ? ctx.recommendation
      : null
  // A freshly chosen report can have the same question as a failed request.
  // Only restore that request's switches when reopening the request itself.
  const job =
    !recommendation && !owner.session && ctx.familyRequest?.form.topic === topic ? ctx.familyRequest : null
  const restored = job?.options
  const next = recommendation ?? restored?.next ?? null
  const en = next?.en ?? topicLanguage(topic, ctx.en)
  const [style, choose] = useState(job?.form.teachingStyle ?? next?.style ?? learning.records[0]?.style ?? 0)
  const [useInterest, interest] = useState(
    (learning.usesInterest?.(learning.index) ?? true) && (restored?.useInterest ?? !next?.skipSavedInterest),
  )
  // Only temporary edits need restoring from the ticket. An opt-out or a
  // newer goal in Profiles must always take precedence over an older ticket.
  const [edit, setEdit] = useState(
    restored?.interestEdited && restored.useInterest === useInterest && (!useInterest || !learning.profile)
      ? { topic, value: restored.interestGoal }
      : null,
  )
  const interestGoal = edit?.topic === topic ? edit.value : null
  const setInterestGoal = (value) => setEdit(value === null ? null : { topic, value })
  const [useNext, keepNext] = useState(restored?.useNext ?? !!next)
  const family = !owner.session
  const { available, scene, effectiveInterestGoal, motif } = lessonInterests(
    learning.profile,
    topic,
    useInterest,
    family ? interestGoal : '',
  )
  const fromReport = useNext && next
  const [approved, accept] = useState(null)
  const [include, includeReport] = useState(restored?.include ?? true)
  const [error, warn] = useState('')
  const skill = workshopFor(topic)
  const previous = learning.records.find(
    (row) => !row.activity && row.workshop?.type === skill?.type && row.issue,
  )
  const basic = personalGoal(topic, en, style, null)
  const adapted = personalGoal(topic, en, style, previous)
  const proposed = familyBoard({ topic, ageGroup: age >= 5 ? '5-6' : '3-4' })
  const inferred =
    validShare(proposed) || matchQuestion(topic)?.startsWith('share-') ? predictFocus(topic) : null
  const focus = fromReport ? next.issue : include && adapted !== basic ? previous.issue : inferred
  const selectedGoal =
    fromReport && !next.issue
      ? next.goal
      : focus
        ? personalGoal(topic, en, style, {
            issue: focus,
            workshop: fromReport ? next.workshop : previous?.workshop,
          })
        : basic
  const { goal, teachingGoal, interest: interestText } = lessonGoalParts({
    topic,
    en,
    style,
    focus,
    selectedGoal,
    scene,
    interestGoal: effectiveInterestGoal,
  })
  const tooLong = [...goal.normalize('NFKC')].length > 110
  const board = familyBoard({ topic, goal, ageGroup: age >= 5 ? '5-6' : '3-4' })
  const invalidShare = board && !validShare(board)
  const blocks = family && !board && countFor({ topic, goal, ageGroup: familyAgeGroup(age) })
  const blockIssue = family && !board && !blocks && countIssue({ topic, goal })
  const approval = JSON.stringify([topic, age, en, goal, learning.index])
  const allow = approved === approval
  const preparing = owner.pending || (family && ctx.familyTrial.state === 'checking')
  const quota = owner.session?.quota
  const busy = generation.busy('plan') || job?.state === 'running'
  const retrying =
    job?.state === 'failed' && age === job.form.ageYears && en === job.form.en && goal === job.form.custom
  const contact = /\b[\w.-]+@[\w.-]+\.[a-z]{2,}|(?:\d[\s-]?){8,}/i.test(topic.normalize('NFKC'))
  const typedAge = statedAge(topic)
  const conflict = typedAge !== null && typedAge !== age
  const invalidMath = !checkedArithmetic({ topic, goal })
  const goalConflict =
    family &&
    effectiveInterestGoal.trim() &&
    (arithmeticFor(effectiveInterestGoal) ||
      explicitShare(effectiveInterestGoal) ||
      (invalidMath && checkedArithmetic({ topic, goal: selectedGoal })))
  // Keep the button, submit guard and visible explanation on one decision.
  function inputError() {
    if (!topic)
      return inline && ctx.question?.trim()
        ? t('请把问题缩短到 110 个字以内。', 'Shorten the question to 110 characters or fewer.')
        : t('请先写下孩子的问题。', 'Enter your child’s question first.')
    if (conflict)
      return t('问题中的年龄与所选年龄不一致。', 'The age in the question differs from your selection.')
    if (!age) return t('请先选择孩子的年龄。', 'Choose your child’s age first.')
    if (contact)
      return t('请先移除联系方式或长串数字。', 'Remove contact information or long numbers first.')
    if (family && !validInterestGoal(effectiveInterestGoal))
      return t(
        '请缩短或清空兴趣目标，去掉联系方式、网址或长串数字。',
        'Shorten or clear the interest goal. Remove contacts, links or long numbers.',
      )
    if (goalConflict)
      return t(
        '请把算式或分配题写在提问里，兴趣目标只写想练的内容，也可清空。',
        'Keep the math problem in the question. Describe a related goal or leave it blank.',
      )
    if (invalidMath)
      return t(
        '请写一道结果在 0 到 20 的加减法，例如 18 − 9。暂不支持连算或负数。',
        'Enter one addition or subtraction within 20, such as 18 − 9. No chains or negative numbers.',
      )
    if (invalidShare)
      return t(
        '请写清 2–20 件同类物品和 2–5 位朋友，例如 8 块饼干分给 3 位朋友。',
        'Name one kind of item (2–20) and 2–5 friends. For example, share 8 cookies among 3 friends.',
      )
    if (blockIssue === 'total')
      return t(
        '请把积木总数改到指定范围内，至少 2 块，最多 5 块。',
        'Keep the total in the counting range, between 2 and 5 blocks.',
      )
    if (blockIssue)
      return t(
        '可以不写数量，或写两组不同的数量，每组 1–5 块。指定上限时，上限至少为 2，两组都不能超出。',
        'Leave amounts blank or give two different amounts of 1–5 blocks. A counting limit must be at least 2 and cover both groups.',
      )
    if (tooLong)
      return t(
        '教学目标过长，请取消附加建议或缩短问题。',
        'The goal is too long. Remove an optional suggestion or shorten the question.',
      )
    return ''
  }
  const invalid = inputError()
  function blockedReason() {
    if (busy) return t('正在备课，请等这节课生成。', 'Please wait for this lesson to finish.')
    if (invalid) return invalid
    if (preparing) return familyAvailability({ state: 'checking' }, t)
    if (family && ctx.familyTrial.state !== 'ready') return familyAvailability(ctx.familyTrial, t)
    if (
      ctx.noLessons ||
      (!family &&
        (!ctx.live ||
          owner.unreachable ||
          !quota ||
          quota.planEdition !== edition ||
          !owner.session.features?.jobs))
    )
      return t('AI 备课暂不可用，请稍后重新检查。', 'AI lessons are unavailable. Check again later.')
    if (!family && !allow)
      return t('请先勾选上方的监护人同意项。', 'Check the guardian consent box above.')
    return ''
  }
  const reason = blockedReason()
  const blocked = !!reason
  function send() {
    if (blocked) return
    try {
      const input = personalRequest(topic, en, age, goal)
      const form = {
        id: crypto.randomUUID(),
        oneSentence: true,
        ...(family && { familyTrial: true, teachingStyle: style, teachingGoal }),
        ...(family && !useInterest && { skipSavedInterest: true }),
        topic: input.topic,
        custom: goal,
        firstTool: focus,
        motif,
        ageYears: age,
        older: age >= 5,
        en,
        allAges: false,
        art: [1, 2, 3, 4],
        index: 0,
        mode: 0,
        edition,
        ready: false,
      }
      generation.start(
        'plan',
        input,
        form,
        family && {
          learner: learning.index,
          english: ctx.en,
          useInterest,
          interestGoal: effectiveInterestGoal,
          interestEdited: interestGoal !== null,
          useNext,
          next,
          include,
          editOptions,
        },
      )
      if (family && useInterest && interestGoal !== null)
        learning.configure({ interestGoal: effectiveInterestGoal.trim() })
      close()
    } catch (e) {
      warn(problemText(e, t))
    }
  }
  const fields = (
    <>
      {!inline && <h3>{topic}</h3>}
      {(!inline || editOptions) && (
        <>
          <div className={inline ? undefined : 'planSelectors'}>
            <LearnerSelect
              ctx={ctx}
              onChange={(index) => {
                choose(learning.data?.[index]?.[0]?.style ?? 0)
                setInterestGoal(null)
                includeReport(true)
                interest(learning.usesInterest?.(index) ?? true)
                keepNext(false)
                const chosenAge = learning.settings?.[index]?.age
                ctx.setAge(chosenAge || 0)
                accept(false)
              }}
            />
            {!inline && (
              <label className="learnerSelect">
                {t('孩子年龄', 'Age')}
                <Dropdown
                  aria-label={t('孩子年龄', 'Age')}
                  value={age}
                  onChange={(next) => {
                    ctx.setAge(next)
                    accept(false)
                  }}
                  options={[[0, t('请选择', 'Choose'), true], ...[3, 4, 5, 6, 7].map((n) => [n, n])]}
                />
              </label>
            )}
          </div>
          <RadioGroup aria-label={t('教法', 'Teaching style')} className="stylePicks">
            {styles.map((pair, i) => (
              <Radio
                key={i}
                checked={style === i}
                onClick={() => {
                  choose(i)
                  accept(false)
                }}
              >
                {t(...pair)}
              </Radio>
            ))}
          </RadioGroup>
          {family && (
            <InterestGoalField
              t={t}
              value={effectiveInterestGoal}
              onChange={setInterestGoal}
              temporary={!useInterest}
            />
          )}
        </>
      )}
      {available && (
        <CheckChoice
          checked={useInterest}
          onChange={(enabled) => {
            interest(enabled)
            learning.setInterestEnabled(enabled)
            setInterestGoal(null)
            accept(false)
          }}
        >
          {t('用档案里的兴趣', 'Use saved interest')}
          {scene && ' · ' + t(...motifs[scene])}
        </CheckChoice>
      )}
      {next ? (
        <CheckChoice
          checked={useNext}
          onChange={(enabled) => {
            keepNext(enabled)
            includeReport(enabled)
            accept(false)
          }}
        >
          {t('沿用报告建议', 'Use the report suggestion')}
          {next.issue ? ' · ' + t(...directions[next.issue]) : ''}
        </CheckChoice>
      ) : adapted !== basic ? (
        <CheckChoice
          checked={include}
          onChange={(enabled) => {
            includeReport(enabled)
            accept(false)
          }}
        >
          {t('使用上次的教学建议', 'Use the previous teaching suggestion')} ·{' '}
          {t(...directions[previous.issue])}
        </CheckChoice>
      ) : null}
      {topic && (!inline || !invalidMath) && (
        <div className="briefGoal">
          <strong>
            {inline && t('教学目标 · ', 'Goal · ')}
            {age ? (age === 7 ? '7' : age >= 5 ? '5–6' : '3–4') : t('请选择年龄', 'Select age')}
            {inline && !!age && t(' 岁', '')} · {en ? t('英文授课', 'English') : t('中文授课', 'Mandarin')}
          </strong>
          <p>{teachingGoal}</p>
          {interestText && (
            <p>
              {t('兴趣目标', 'Interest goal')} · {interestText}
            </p>
          )}
          {inline && skill?.type === 'subtraction' && (
            <p>
              {t('起始题', 'First activity')} · {skill.a} − {skill.b}
            </p>
          )}
          {validShare(board) && (
            <p>
              {t('本课盘面', 'Sharing activity')} · {sharingCopy(board, en).line}
            </p>
          )}
          {blocks && (
            <p>
              {t('起始题', 'First activity')} · {blockPair(blocks, en)}
            </p>
          )}
        </div>
      )}
      {!preparing && (!family || (ctx.familyTrial.state === 'ready' && !ctx.familyTrial.acceptance)) && (
        <p className="note">
          {family
            ? t(
                '本浏览器每 28 天可生成 1 节课，失败可重试，重试次数有限。',
                'One lesson per browser every 28 days. Retries are limited.',
              )
            : t(
                '成功占 1 节课，消耗 1–2 次文字请求，不扣插画。失败释放课名额，已发请求仍计数。',
                'One lesson on success, 1–2 text requests, no illustrations. Failed lessons release their slot. Sent requests still count.',
              )}
        </p>
      )}
      {family ? (
        <>
          <details className="lessonStorage">
            <summary>{t('本机保存与共用设备提醒', 'What this browser saves')}</summary>
            <p className="note">
              {t(
                '草稿、年龄和兴趣目标存本机，共用设备可见。备课和筛选不改档案年龄。家长操作和孩子上课合计保留最近 5 次摘要。算术与钟表每阶段最多保存 6 个错答，只留本机，可在学习档案清除。',
                'Drafts, age and interest goals are visible on this device. Planning and filters leave the profile age unchanged. The last five summaries include parent checks. Up to six wrong arithmetic or clock checks per stage stay here. Clear in Profiles.',
              )}
            </p>
          </details>
          <p className="note" id="guardianConsent">
            {t(
              '我是监护人，确认内容不含儿童个人信息，同意将问题、上方目标、年龄段和语言发送给 OpenAI。生成后由我审核。',
              'As guardian, I agree to send the question, goal, age band and language to OpenAI. No personal data is included. I’ll review before play.',
            )}
          </p>
        </>
      ) : (
        <label className="consentLine">
          <CheckField
            type="checkbox"
            checked={allow}
            onChange={(e) => accept(e.target.checked ? approval : null)}
          />
          {t(
            '我是监护人，以上内容不含儿童个人信息，同意将问题、目标、年龄段与语言发送给 OpenAI。生成后我会先审核。',
            'I am a guardian. This contains no child personal data. I agree to send the question, goal, age band and language to OpenAI and review the lesson before play.',
          )}
        </label>
      )}
      {blocked ? (
        <p
          id="lessonBlockReason"
          className={deferChecking && preparing && !busy && !invalid ? 'srOnly' : 'note'}
          role={busy || (preparing && !invalid) ? 'status' : 'alert'}
        >
          {reason}
          {!busy &&
            conflict &&
            (typedAge >= 3 && typedAge <= 7 ? (
              <Button
                variant="link"
                onClick={() => {
                  ctx.setAge(typedAge)
                  accept(false)
                }}
              >
                {t('改为 ' + typedAge + ' 岁', 'Use age ' + typedAge)}
              </Button>
            ) : (
              t('支持 3–7 岁，请先核对问题。', 'Please check the age. Lessons support ages 3–7.')
            ))}
        </p>
      ) : (
        <ErrorNote>{error}</ErrorNote>
      )}
      <Button
        loading={busy}
        variant="primary"
        className="quickGenerate"
        disabled={blocked}
        aria-describedby={
          [family && 'guardianConsent', blocked && 'lessonBlockReason'].filter(Boolean).join(' ') || undefined
        }
        onClick={send}
      >
        <Sparkle />
        {busy
          ? t('AI 设计中……', 'Creating…')
          : retrying
            ? t('同意并重试原题', 'Agree and retry this lesson')
            : family
              ? t('同意并生成这一课', 'Agree and create this lesson')
              : t('生成专属课', 'Generate lesson')}
      </Button>
    </>
  )
  if (inline) return <div className="lessonRequest homeLesson">{fields}</div>
  return (
    <Dialog
      title={t('确认 AI 专属课', 'Review your AI lesson')}
      t={t}
      close={close}
      className="personalDialog lessonRequest"
    >
      {fields}
    </Dialog>
  )
}

export function DeviceLesson({ ctx, topic, close }) {
  const { learning, t, age } = ctx
  const en = topicLanguage(topic, ctx.en)
  const [choice, pick] = useState(null)
  const [pref, choose] = useState(null)
  const [failed, fail] = useState(false)
  const history = learning.records
  const previous = history[0]
  const style = pref ?? previous?.style ?? 0
  const prediction = predictFocus(topic)
  const issue = choice || previous?.issue || prediction || 'compare'
  const b = adaptiveLesson({ topic, age, en, issue, history, style })
  if (!b) return null
  return (
    <Dialog
      title={t('为孩子设计平均分课', 'Design a sharing lesson')}
      close={close}
      t={t}
      className="personalDialog"
    >
      <p className="demoLabel">{t('问题不上传，大纲存本机', 'Your question and draft stay here')}</p>
      <div className="planSelectors">
        <LearnerSelect
          ctx={ctx}
          onChange={(index) => {
            pick(null)
            choose(null)
            ctx.setAge(learning.settings?.[index]?.age || 0)
          }}
        />
        <label className="learnerSelect">
          {t('年龄', 'Age')}
          <Dropdown
            aria-label={t('年龄', 'Age')}
            value={age}
            onChange={(next) => ctx.setAge(next)}
            options={[[0, t('请选择', 'Choose'), true], ...[3, 4, 5, 6, 7].map((n) => [n, n])]}
          />
        </label>
      </div>
      <strong>
        {choice
          ? t('这次重点练', 'Your focus')
          : previous?.issue
            ? t('根据上次检查，建议练', 'From the last check')
            : prediction
              ? t('从你的描述推测，可以改', 'Suggested from your question · editable')
              : t('选一个练习重点', 'Choose a focus')}
      </strong>
      <RadioGroup aria-label={t('练习重点', 'Practice focus')} className="stylePicks">
        {Object.entries(directions).map(([key, pair]) => (
          <Radio key={key} checked={issue === key} onClick={() => pick(key)}>
            {t(...pair)}
          </Radio>
        ))}
      </RadioGroup>
      <RadioGroup aria-label={t('教法', 'Teaching style')} className="stylePicks">
        {styles.map((pair, i) => (
          <Radio key={i} checked={style === i} onClick={() => choose(i)}>
            {t(...pair)}
          </Radio>
        ))}
      </RadioGroup>
      <div className="briefGoal">
        <strong>{b.title}</strong>
        <p>
          {b.lines[0]} {b.coach.question}
        </p>
        <p>
          {t('需要帮助时', 'If help is needed')} · {b.coach.paths.practice.intro}
        </p>
        <p>
          {t('独立新题', 'New challenge')} · {b.lines[2]}
        </p>
      </div>
      <p className="note">
        {t(
          '本机小模型建议重点，程序结合档案编题。',
          'A local model suggests a focus. Saved summaries guide the exercises.',
        )}
      </p>
      {failed && (
        <p role="alert">{t('本机保存失败，请检查存储空间。', 'Check device storage and try again.')}</p>
      )}
      <Button
        variant="primary"
        className="quickGenerate"
        disabled={!age}
        onClick={() => {
          const id = crypto.randomUUID()
          if (!ctx.storeLesson({ ...b, id, createdAt: Date.now() })) return fail(true)
          close()
          ctx.go('outline', id)
        }}
      >
        {age ? t('保存并审核这节课', 'Save and review lesson') : t('请先选择年龄', 'Select an age first')}
        <ArrowRight />
      </Button>
    </Dialog>
  )
}
