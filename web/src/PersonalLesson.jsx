import { domestic } from './guide.js'
import { Button, CheckField, Dropdown, Radio, RadioGroup } from './Controls'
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
  lessonGoal,
  validInterestGoal,
} from './learning'
import { ReportText, LearnerSelect, NextPractice, InterestGoalField } from './LearningReport'
import { problemText } from './catalog'
import { edition, familyBoard, validShare, sharingCopy, motifOf, motifs } from '../../server/taskBrief.mjs'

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
      <h3>{t(amount + '分给 ' + task.shares + ' 位朋友', amount + ' for ' + task.shares + ' friends')}</h3>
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
export function PersonalLesson({ ctx, topic, close, inline = false, editOptions = false }) {
  const { t, learning, generation, age, owner } = ctx
  const next =
    ctx.recommendation?.topic === topic && ctx.recommendation.index === learning.index
      ? ctx.recommendation
      : null
  const en = next?.en ?? topicLanguage(topic, ctx.en)
  const [style, choose] = useState(next?.style ?? learning.records[0]?.style ?? 0)
  const [interestGoal, setInterestGoal] = useState(learning.profile?.interestGoal || '')
  const [useInterest, interest] = useState(true)
  const [useNext, keepNext] = useState(!!next)
  const theme = !motifOf(topic) && learning.profile?.interest
  const fromReport = useNext && next
  const scene = useInterest && theme ? theme : ''
  const [approved, accept] = useState(null)
  const [include, includeReport] = useState(true)
  const [error, warn] = useState('')
  const skill = workshopFor(topic, domestic)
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
  const family = !owner.session
  const goal = lessonGoal({
    topic,
    en,
    style,
    focus,
    selectedGoal,
    scene,
    interestGoal: family ? interestGoal : '',
  })
  const tooLong = [...goal.normalize('NFKC')].length > 110
  const board = familyBoard({ topic, goal, ageGroup: age >= 5 ? '5-6' : '3-4' })
  const approval = JSON.stringify([topic, age, en, goal, learning.index])
  const allow = approved === approval
  const preparing = family && (ctx.familyTrial.state === 'checking' || owner.pending)
  const quota = owner.session?.quota
  const busy = generation.busy('plan')
  const contact = /\b[\w.-]+@[\w.-]+\.[a-z]{2,}|(?:\d[\s-]?){8,}/i.test(topic.normalize('NFKC'))
  const typedAge = statedAge(topic)
  const conflict = typedAge !== null && typedAge !== age
  const invalidMath = !checkedArithmetic({ topic, goal }, domestic)
  const goalConflict =
    family &&
    interestGoal.trim() &&
    (arithmeticFor(interestGoal, domestic) ||
      explicitShare(interestGoal) ||
      (invalidMath && checkedArithmetic({ topic, goal: selectedGoal }, domestic)))
  const blocked =
    !topic ||
    conflict ||
    !!goalConflict ||
    invalidMath ||
    contact ||
    tooLong ||
    (family ? ctx.familyTrial.state !== 'ready' : !ctx.live) ||
    ctx.noLessons ||
    !age ||
    (family ? !validInterestGoal(interestGoal) : !allow) ||
    busy ||
    owner.pending ||
    (!family &&
      (owner.unreachable || !quota || quota.planEdition !== edition || !owner.session?.features?.jobs))
  function send() {
    if (blocked) return
    try {
      const input = personalRequest(topic, en, age, goal)
      const form = {
        id: crypto.randomUUID(),
        oneSentence: true,
        ...(family && { familyTrial: true, teachingStyle: style }),
        topic: input.topic,
        custom: goal,
        firstTool: focus,
        motif: motifOf(topic) || scene || undefined,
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
      generation.start('plan', input, form)
      if (family)
        learning.configure({
          age,
          interest: motifOf(topic) || learning.profile?.interest || '',
          interestGoal: interestGoal.trim(),
        })
      close()
    } catch (e) {
      warn(problemText(e, t))
    }
  }
  const fields = (
    <>
      {!inline && <h3>{topic}</h3>}
      {conflict && (
        <div className="briefGoal" role="alert">
          {t('问题中的年龄与所选年龄不一致。', 'The age in the question differs from your selection.')}
          {typedAge >= 3 && typedAge <= 7 ? (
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
          )}
        </div>
      )}
      {invalidMath && !goalConflict && (
        <p role="alert">
          {t(
            '请写一道结果在 0 到 20 的加减法，例如 18 − 9。暂不支持连算或负数。',
            'Enter one addition or subtraction within 20, such as 18 − 9. No chains or negative numbers.',
          )}
        </p>
      )}
      {(!inline || editOptions) && (
        <>
          <div className={inline ? undefined : 'planSelectors'}>
            <LearnerSelect
              ctx={ctx}
              onChange={(index) => {
                choose(learning.data?.[index]?.[0]?.style ?? 0)
                setInterestGoal(learning.settings?.[index]?.interestGoal || '')
                includeReport(true)
                interest(true)
                keepNext(false)
                const chosenAge = learning.settings?.[index]?.age || learning.data?.[index]?.[0]?.age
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
          {family && <InterestGoalField t={t} value={interestGoal} onChange={setInterestGoal} />}
        </>
      )}
      {inline && !editOptions && !validInterestGoal(interestGoal) && (
        <p role="alert">{t('请修改兴趣目标中的无效内容。', 'Check the interest goal.')}</p>
      )}
      {goalConflict && (
        <p role="alert">
          {t(
            '请把算式或分配题写在提问里，兴趣目标只写想练的内容，也可清空。',
            'Keep the math problem in the question. Describe a related goal or leave it blank.',
          )}
        </p>
      )}
      {theme && (
        <label className="consentLine">
          <CheckField
            type="checkbox"
            checked={useInterest}
            onChange={(e) => {
              interest(e.target.checked)
              accept(false)
            }}
          />
          {t('用档案里的兴趣', 'Use saved interest')} · {t(...motifs[theme])}
        </label>
      )}
      {next ? (
        <label className="consentLine">
          <CheckField
            type="checkbox"
            checked={useNext}
            onChange={(e) => {
              keepNext(e.target.checked)
              includeReport(e.target.checked)
              accept(false)
            }}
          />
          {t('沿用报告建议', 'Use the report suggestion')}
          {next.issue ? ' · ' + t(...directions[next.issue]) : ''}
        </label>
      ) : adapted !== basic ? (
        <label className="consentLine">
          <CheckField
            type="checkbox"
            checked={include}
            onChange={(e) => {
              includeReport(e.target.checked)
              accept(false)
            }}
          />
          {t('使用上次的教学建议', 'Use the previous teaching suggestion')} ·{' '}
          {t(...directions[previous.issue])}
        </label>
      ) : null}
      {topic && (!inline || !invalidMath) && (
        <div className="briefGoal">
          <strong>
            {inline && t('教学目标 · ', 'Goal · ')}
            {age ? (age === 7 ? '7' : age >= 5 ? '5–6' : '3–4') : t('请选择年龄', 'Select age')}
            {inline && !!age && t(' 岁', '')} · {en ? t('英文授课', 'English') : t('中文授课', 'Mandarin')}
          </strong>
          <p>{goal}</p>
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
        </div>
      )}
      {preparing
        ? !inline && (
            <p className="note" role="status">
              {t(
                '请先核对问题和年龄，连接完成后即可生成。',
                'Check the question and age while the lesson service connects.',
              )}
            </p>
          )
        : (!family || !ctx.familyTrial.acceptance) && (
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
      {family && !preparing && ctx.familyTrial.state !== 'ready' && (
        <p role="alert">
          {t(
            'AI 备课暂不可用，关闭后可选本机练习。',
            'AI lessons are unavailable. Close to try local practice.',
          )}
        </p>
      )}
      {family ? (
        <>
          <details className="lessonStorage">
            <summary>{t('本机保存与共用设备提醒', 'What this browser saves')}</summary>
            <p className="note">
              {t(
                '草稿、年龄、兴趣目标和识别到的兴趣存本机，共用设备可见。家长操作和孩子上课合计保留最近 5 次摘要。算术与钟表每阶段最多保存 6 个错答，只留本机，可在学习档案清除。',
                'Drafts, age, interest goal and recognized interests are visible on this device. The last five summaries include parent checks. Up to six wrong arithmetic or clock checks per stage stay here. Clear in Profiles.',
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
      <ErrorNote>
        {tooLong
          ? t(
              '教学目标过长，请取消附加建议或缩短问题。',
              'The goal is too long. Remove an optional suggestion or shorten the question.',
            )
          : contact
            ? t('请先移除联系方式或长串数字。', 'Remove contact information or long numbers first.')
            : error}
      </ErrorNote>
      <Button
        loading={busy}
        variant="primary"
        className="quickGenerate"
        disabled={blocked}
        aria-describedby={family ? 'guardianConsent' : undefined}
        onClick={send}
      >
        <Sparkle />
        {family ? t('同意并生成这一课', 'Agree and create this lesson') : t('生成专属课', 'Generate lesson')}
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
            ctx.setAge(learning.settings?.[index]?.age || learning.data?.[index]?.[0]?.age || 0)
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
