import { adaptiveLesson, predictFocus } from './adaptive'
import React, { useState } from 'react'
import { ArrowRight, Sparkle } from '@phosphor-icons/react'
import { Dialog, ErrorNote } from './Commons'
import { ShareTutor } from './ShareTutor'
import { sharesMatch, place } from './experimentRules'
import { demoBoards } from './learning'
import { portion, matchQuestion } from './discoveries'
import { topicLanguage } from './lessonLanguage'
import { personalGoal, personalRequest, styles, sharingIssue, reportFor, directions } from './learning'
import { ReportText, LearnerSelect, NextPractice } from './LearningReport'
import { problemText } from './catalog'
import { edition } from '../../server/taskBrief.mjs'

export function TutorDemo({ ctx, close, topic }) {
  const { t, go } = ctx
  const { task, examples, id } = demoBoards(topic)
  const amount = portion(task.target, task.object, ctx.en)
  const [index, pick] = useState(0)
  const [values, set] = useState(examples[0])
  const [checked, check] = useState(false)
  const [issue, observe] = useState(null)
  const method = issue || (index >= 0 ? sharingIssue(task, examples[index]) : null)
  const report = reportFor(task, method, !!method, { first: true })
  function change(v) {
    set(v)
    check(false)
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
      <h3>{t(amount + '分给 ' + task.shares + ' 位朋友', amount + ' for ' + task.shares + ' friends')}</h3>
      <p>
        {t(
          '选一种摆法看教具，或从空盘开始。摆好再检查。',
          'Try a starting example or start empty. Check when ready.',
        )}
      </p>
      <div className="stylePicks">
        <button
          aria-pressed={index === -1}
          onClick={() => {
            pick(-1)
            change(Array(task.shares).fill(0))
            observe(null)
          }}
        >
          {t('空盘试试', 'Start empty')}
        </button>
        {examples.map((row, i) => (
          <button
            key={i}
            aria-pressed={i === index}
            onClick={() => {
              pick(i)
              change(row)
              observe(null)
            }}
          >
            {row.join(' · ')}
          </button>
        ))}
      </div>
      <div className="freePlates">
        {values.map((n, i) => (
          <div key={i}>
            <button
              disabled={n === 0}
              aria-label={t('从第' + (i + 1) + '盘拿一个', 'Take one from plate ' + (i + 1))}
              onClick={() => change(place(values, task.target, i, -1))}
            >
              −
            </button>
            <strong>{n}</strong>
            <button
              disabled={values.reduce((a, b) => a + b, 0) >= task.target}
              aria-label={t('给第' + (i + 1) + '盘一个', 'Give one to plate ' + (i + 1))}
              onClick={() => change(place(values, task.target, i, 1))}
            >
              ＋
            </button>
          </div>
        ))}
      </div>
      <p>
        {t('盘外还有 ', 'Left outside · ')}
        {task.target - values.reduce((sum, n) => sum + n, 0)}
      </p>
      <button
        className="secondary"
        onClick={() => {
          check(true)
          if (!done) observe(sharingIssue(task, values))
        }}
      >
        {t('检查我的摆法', 'Check my arrangement')}
      </button>
      {checked && !done && <p role="status">{t('再试试下面的办法。', 'Try the approach below.')}</p>}
      {method && !(done && checked) && (
        <ShareTutor t={t} method={method} task={task} values={values} change={change} />
      )}
      {checked && done && (
        <div className="demoOutcome" role="status">
          <h3>{t('家长报告示例', 'Sample family report')}</h3>
          <ReportText t={t} report={report} demo />
          <NextPractice ctx={ctx} report={report} />
        </div>
      )}
      <button className="primary" onClick={() => go('discover', id)}>
        {t('让孩子从头试一遍', 'Start from the beginning')}
        <ArrowRight />
      </button>
    </Dialog>
  )
}
export function PersonalLesson({ ctx, topic, close }) {
  const { t, learning, generation, age, owner } = ctx
  const en = topicLanguage(topic, ctx.en)
  const [style, choose] = useState(learning.records[0]?.style ?? 0)
  const [approved, accept] = useState(null)
  const [include, includeReport] = useState(false)
  const [error, warn] = useState('')
  const previous = learning.records[0]
  const basic = personalGoal(topic, en, style, null)
  const adapted = personalGoal(topic, en, style, previous)
  const inferred = matchQuestion(topic)?.startsWith('share-') ? predictFocus(topic) : null
  const focus = include && adapted !== basic ? previous.issue : inferred
  const goal = focus ? personalGoal(topic, en, style, { issue: focus }) : basic
  const approval = JSON.stringify([topic, age, en, goal, learning.index])
  const allow = approved === approval
  const family = !owner.session
  const quota = owner.session?.quota
  const busy = generation.busy('plan')
  const contact = /\b[\w.-]+@[\w.-]+\.[a-z]{2,}|(?:\d[\s-]?){8,}/i.test(topic.normalize('NFKC'))
  const blocked =
    contact ||
    (family ? ctx.familyTrial.state !== 'ready' : !ctx.live) ||
    ctx.noLessons ||
    !age ||
    !allow ||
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
        ...(family && { familyTrial: true }),
        topic: input.topic,
        custom: goal,
        firstTool: focus,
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
      close()
    } catch (e) {
      warn(problemText(e, t))
    }
  }
  return (
    <Dialog
      title={t('确认 AI 专属课', 'Review your AI lesson')}
      t={t}
      close={close}
      className="personalDialog"
    >
      <p className="demoLabel">
        {t(
          '只发送以下问题、教学目标、年龄段和授课语言',
          'Only the question, goal, age band and lesson language below will be sent',
        )}
      </p>
      <h3>{topic}</h3>
      <label className="learnerSelect">
        {t('孩子年龄', 'Age')}
        <select
          value={age}
          onChange={(e) => {
            ctx.setAge(+e.target.value)
            accept(false)
          }}
        >
          <option disabled value={0}>
            {t('请选择', 'Choose')}
          </option>
          {[3, 4, 5, 6].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <div className="stylePicks">
        {styles.map((pair, i) => (
          <button
            key={i}
            aria-pressed={style === i}
            onClick={() => {
              choose(i)
              accept(false)
            }}
          >
            {t(...pair)}
          </button>
        ))}
      </div>
      <LearnerSelect
        ctx={ctx}
        onChange={(index) => {
          choose(learning.data?.[index]?.[0]?.style ?? 0)
          includeReport(false)
          accept(false)
        }}
      />
      {adapted !== basic ? (
        <label className="consentLine">
          <input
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
      ) : (
        <p className="note">
          {t('没有同类建议，只用本次输入。', 'No related suggestion. Only this brief will be used.')}
        </p>
      )}
      <div className="briefGoal">
        <strong>
          {age ? (age >= 5 ? '5–6' : '3–4') : t('请选择年龄', 'Select age')} ·{' '}
          {en ? t('英文授课', 'English') : t('中文授课', 'Mandarin')}
        </strong>
        <p>{goal}</p>
      </div>
      <p>
        {family && ctx.familyTrial.acceptance
          ? t(
              '免费测试，可反复生成。草稿存本机，共用设备可见。',
              'Free testing with repeat lessons. Drafts are visible in this browser.',
            )
          : family
            ? t(
                '家庭试用 ¥0 · 本浏览器 28 天内成功生成 1 节。免绑卡，不续费。失败不扣课，重试受限。草稿存本机，共用设备可见。',
                'Free trial · One successful lesson per browser in 28 days. No card or renewal. Failures release your lesson. Retries are limited. Drafts are visible on this browser.',
              )
            : t(
                '成功占 1 节课，消耗 1–2 次文字请求，不扣插画。失败释放课名额，已发请求仍计数。',
                'One lesson on success, 1–2 text requests, no illustrations. Failed lessons release their slot. Sent requests still count.',
              )}
      </p>
      {family && ctx.familyTrial.state !== 'ready' && (
        <p role="alert">
          {t('家庭试用暂不可用，关闭后可选本机练习。', 'Trial unavailable. Close to try local practice.')}
        </p>
      )}
      <label className="consentLine">
        <input type="checkbox" checked={allow} onChange={(e) => accept(e.target.checked ? approval : null)} />
        {t(
          '我是监护人，以上内容不含儿童个人信息，同意发送给 OpenAI。生成后我会先审核。',
          'I am a guardian. This contains no child personal data. I agree to send it to OpenAI and review the lesson before play.',
        )}
      </label>
      <ErrorNote>
        {contact
          ? t('请先移除联系方式或长串数字。', 'Remove contact information or long numbers first.')
          : error}
      </ErrorNote>
      <button className="primary quickGenerate" disabled={blocked} onClick={send}>
        <Sparkle />
        {family ? t('免费生成这一课', 'Generate my free lesson') : t('生成专属课', 'Generate lesson')}
      </button>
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
      <p className="demoLabel">
        {t('免费 · 问题不上传，大纲存本机', 'Free · Your question and draft stay here')}
      </p>
      <div className="planSelectors">
        <LearnerSelect
          ctx={ctx}
          onChange={() => {
            pick(null)
            choose(null)
          }}
        />
        <label className="learnerSelect">
          {t('年龄', 'Age')}
          <select value={age} onChange={(e) => ctx.setAge(+e.target.value)}>
            <option value={0} disabled>
              {t('请选择', 'Choose')}
            </option>
            {[3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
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
      <div className="stylePicks">
        {Object.entries(directions).map(([key, pair]) => (
          <button key={key} aria-pressed={issue === key} onClick={() => pick(key)}>
            {t(...pair)}
          </button>
        ))}
      </div>
      <div className="stylePicks">
        {styles.map((pair, i) => (
          <button key={i} aria-pressed={style === i} onClick={() => choose(i)}>
            {t(...pair)}
          </button>
        ))}
      </div>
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
      <button
        className="primary quickGenerate"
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
      </button>
    </Dialog>
  )
}
