import React, { useState } from 'react'
import { ArrowRight, Sparkle } from '@phosphor-icons/react'
import { Dialog, ErrorNote } from './Commons'
import { ShareTutor } from './ShareTutor'
import { sharesMatch } from './experimentRules'
import { demoBoards } from './learning'
import { portion } from './discoveries'
import { topicLanguage } from './lessonLanguage'
import { personalGoal, personalRequest, styles, sharingIssue, reportFor, directions } from './learning'
import { ReportText, LearnerSelect } from './LearningReport'
import { problemText } from './catalog'
import { edition } from '../../server/taskBrief.mjs'

export function TutorDemo({ ctx, close, topic }) {
  const { t, go } = ctx
  const { task, examples, id } = demoBoards(topic)
  const amount = portion(task.target, task.object, ctx.en)
  const [index, pick] = useState(0)
  const [values, set] = useState(examples[0])
  const method = sharingIssue(task, examples[index])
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
          '选一个孩子可能摆出的结果，再点下面的按钮调整。',
          'Choose a starting arrangement, then use the controls to adjust it.',
        )}
      </p>
      <div className="stylePicks">
        {examples.map((row, i) => (
          <button
            key={i}
            aria-pressed={i === index}
            onClick={() => {
              pick(i)
              set(row)
            }}
          >
            {row.join(' · ')}
          </button>
        ))}
      </div>
      <ShareTutor t={t} method={method} task={task} values={values} change={set} />
      {done && (
        <div className="demoOutcome" role="status">
          <h3>{t('家长报告示例', 'Sample family report')}</h3>
          <ReportText t={t} report={reportFor(task, method, true, { first: true })} />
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
  const goal = include ? adapted : basic
  const approval = JSON.stringify([topic, age, en, goal, learning.index])
  const allow = approved === approval
  const quota = owner.session?.quota
  const busy = generation.busy('plan')
  const contact = /\b[\w.-]+@[\w.-]+\.[a-z]{2,}|(?:\d[\s-]?){8,}/i.test(topic.normalize('NFKC'))
  const blocked =
    contact ||
    !ctx.live ||
    ctx.noLessons ||
    !age ||
    !allow ||
    busy ||
    owner.pending ||
    owner.unreachable ||
    !quota ||
    quota.planEdition !== edition ||
    !owner.session?.features?.jobs
  function send() {
    if (blocked) return
    try {
      const input = personalRequest(topic, en, age, goal)
      const form = {
        id: crypto.randomUUID(),
        oneSentence: true,
        topic: input.topic,
        custom: goal,
        firstTool: include && adapted !== basic ? previous.issue : null,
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
        {t(
          '成功占 1 节课，消耗 1–2 次文字请求，不扣插画。失败释放课名额，已发请求仍计数。',
          'One lesson on success, 1–2 text requests, no illustrations. Failed lessons release their slot. Sent requests still count.',
        )}
      </p>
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
        {t('生成专属课', 'Generate lesson')}
      </button>
    </Dialog>
  )
}
