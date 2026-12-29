import { Button, ChoiceField, Dropdown, TextField } from './Controls'
import { AttemptSummary } from './AttemptSummary'
import { familyBlockComparison } from './BlockBoard'
import { FamilySync } from './FamilySync.jsx'
import { courseProgress } from './courseProgress'
import { Workshop } from './Workshop'
import { interestOptions, inSetting, practicePrompt } from './practiceSetting'
import { workshopTopic, workshopLesson } from '../../server/taskBrief.mjs'
import React, { useState } from 'react'
import { ArrowRight, Notebook, CheckCircle } from '@phosphor-icons/react'
import { sampleRef, portion } from './discoveries'
import { showAge, courseKey, safeList, validLesson } from './guide'
import {
  learners,
  blockGoal,
  blockProfile,
  comparisons,
  directions,
  practiceFor,
  styles,
  sharingProgress,
  practiceWorkshop,
  nextBrief,
  interestGoalLimit,
  validInterestGoal,
} from './learning'
import { Back, Confirm, Dialog } from './Commons'

export function LearnerSelect({ ctx, onChange, expanded = false }) {
  const { t, learning } = ctx
  const label = t('本机学习档案', 'Local learner')
  const field = {
    value: learning.index,
    onChange(next) {
      learning.select(next)
      onChange?.(next)
    },
    options: learners.map((pair, i) => [i, t(...pair)]),
  }
  if (expanded) return <ChoiceField label={label} {...field} />
  return (
    <label className="learnerSelect">
      {label}
      <Dropdown aria-label={label} {...field} />
    </label>
  )
}
export function InterestGoalField({ t, value, onChange, temporary = false }) {
  const invalid = !validInterestGoal(value)
  const hint = React.useId()
  return (
    <label className="interestGoal">
      {t('兴趣目标', 'Interest goal')}
      <TextField
        aria-label={t('兴趣目标', 'Interest goal')}
        aria-describedby={hint}
        aria-invalid={invalid}
        autoComplete="off"
        maxLength={interestGoalLimit}
        placeholder={t('选填，例如用故事练习倒数', 'Optional, e.g. Count back in a story')}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <small id={hint} role={invalid ? 'alert' : undefined}>
        {invalid
          ? t(
              '请用简短文字，不含联系方式、网址或长串数字。',
              'Use a short goal without contacts, links or long numbers.',
            )
          : temporary
            ? t('只用于这节课。请勿填写个人信息。', 'Only for this lesson. No personal details.')
            : t('下节课会沿用，可清空。请勿填写个人信息。', 'Saved for next time. No personal details.')}
      </small>
    </label>
  )
}
function SkillResult({ report: r, t }) {
  const en = t(false, true)
  const challenge = {
    skipped: t('已跳过', 'Skipped'),
    independent: t('首次独立完成', 'Completed independently'),
    corrected: t('调整后完成', 'Completed after correction'),
    supported: t('借助引导完成', 'Completed with help'),
  }
  return (
    <div className="reportText">
      {!r.stats && (
        <>
          <p>
            <strong>{t('第一题', 'First activity')}</strong>
            {workshopTopic(r.workshop, en)} ·{' '}
            {r.done ? t('已完成', 'Completed') : t('未完成', 'Not completed')}
          </p>
          <ObservedSteps t={t} steps={r.steps} comparisons={comparisons(r.workshop, r.wrong)} />
          {!r.steps?.length && (
            <p>
              {r.helped
                ? t('本次使用过提示。', 'A hint was used.')
                : t('没有保留具体错法。', 'No specific mistake recorded.')}
            </p>
          )}
        </>
      )}
      <p>
        <strong>{t('换题后', 'New problem')}</strong>
        {r.trial && r.challenge === 'independent'
          ? t('家长首次通过', 'Passed on first parent check')
          : challenge[r.challenge] || (r.transfer ? t('已完成', 'Completed') : t('还要再试', 'Try again'))}
      </p>
      <p>
        <strong>{t('下次练习重点', 'Focus for next time')}</strong>
        {nextBrief(r, en).goal}
      </p>
    </div>
  )
}
function ObservedSteps({ steps, t, comparisons = [] }) {
  const labels = {
    first: t('起始检查', 'First check'),
    practice: t('分步练习', 'Guided practice'),
    test: t('独立新题', 'New challenge'),
  }
  return steps?.map(({ step, issue }) => (
    <p key={step}>
      <strong>{labels[step]}</strong>
      {t(...directions[issue])}
      {comparisons
        .filter((row) => row.step === step)
        .map((row) => (
          <span className="answerContrast" key={step}>
            {row.board.type !== 'clock' && (
              <b>
                {row.board.a}
                {row.board.type === 'addition' ? ' + ' : ' − '}
                {row.board.b} ·{' '}
              </b>
            )}
            {t('曾答', 'Tried')} {row.attempts.join(t('、', ', '))} → {t('正确答案', 'Correct answer')}{' '}
            <b>{row.correct}</b>
          </span>
        ))}
    </p>
  ))
}
function SkillPractice({ ctx, report, plan, interest }) {
  const { t, en } = ctx
  const [open, set] = useState(false)
  const spec = practiceWorkshop(report)
  const exercise = workshopLesson(spec, en, { cover: { focus: 'star' } })
  const title = practicePrompt(spec, interest, en, workshopTopic(spec, en))
  const spoken = practicePrompt(spec, interest, en, exercise.lines[1])
  return (
    <div className="nextPractice">
      <h3>
        {t('课后下一题', 'After class · Next problem')} · {title}
      </h3>
      <Button variant="primary" onClick={() => set(true)}>
        {t('直接玩下一题', 'Play next problem')}
        <ArrowRight />
      </Button>
      {plan && (
        <Button variant="link" onClick={() => ctx.continueLearning(report)}>
          {t('带着建议设计下一课', 'Plan the next lesson')}
          <ArrowRight />
        </Button>
      )}
      {open && (
        <Dialog
          t={t}
          close={() => set(false)}
          title={t('本机练习 · 不调用 AI', 'Local practice · No AI request')}
          className="personalDialog"
        >
          <Workshop
            task={exercise.tasks[0]}
            interest={interest}
            line={spoken}
            firstTool={report.issue}
            t={t}
            en={en}
            next={() => set(false)}
          />
        </Dialog>
      )}
    </div>
  )
}
function savedActivity(id) {
  return safeList(courseKey).find((b) => b?.id === id && b.familyTrial && b.coach?.paths && validLesson(b))
}
export function ReportText({ report: r, t, demo = false, ideaLabel }) {
  const activity = r.activity && savedActivity(r.activity)
  const idea =
    r.idea === -1
      ? t('我还不确定', 'I’m not sure yet')
      : r.activity
        ? activity?.coach.ideas[r.idea]?.label
        : r.workshop
          ? workshopLesson(r.workshop, t(false, true), { cover: { focus: 'star' } }).coach.ideas[r.idea]
              ?.label
          : [t('可能有剩余', 'There might be extras'), t('也许刚好分完', 'It might work out exactly')][r.idea]
  return (
    <>
      {r.trial && (
        <p>{t('家长操作 · 不计入孩子的掌握情况', 'Parent activity · Not counted toward child progress')}</p>
      )}
      {(ideaLabel || idea) && (
        <p>
          <strong>{t('起始想法', 'Starting idea')}</strong> · {ideaLabel || idea}
        </p>
      )}
      {r.stats ? (
        <AttemptSummary report={r} t={t} activity={activity} />
      ) : (
        r.hints !== undefined && (
          <p>
            <strong>{t('提示次数', 'Hints used')}</strong> · {r.hints}
          </p>
        )
      )}
      <PracticeResult report={r} t={t} demo={demo} activity={activity} />
    </>
  )
}
function PracticeResult({ report: r, t, demo, activity }) {
  if (r.activity) {
    const local = blockProfile(activity, r.stats).block
    const block = r.block || local
    // An old summary may lack a concern the original question still describes.
    // Never infer a missed count from an answer or alter the stored observation.
    const reported =
      activity?.en && local?.reported.includes('missedCount') && !block.reported.includes('missedCount')
        ? ['missedCount', ...block.reported]
        : block?.reported
    const concerns = {
      missedCount: t('漏数', 'Skipping numbers'),
      unclearComparison: t('比较不清', 'Difficulty comparing groups'),
    }
    return (
      <div className="reportText">
        <p>{activity?.title || t('互动练习', 'Activity')}</p>
        {!!reported?.length && (
          <p>
            <strong>{t('家长反馈', 'Reported by the family')}</strong>
            {reported.map((tag) => concerns[tag]).join(t('、', ', '))}
          </p>
        )}
        {block?.observed.includes('unclearComparison') ? (
          <p>
            <strong>{t('课堂错因', 'Observed mistake')}</strong>
            {t('比较不清，选反了数量多和少的两组。', 'Mixed up which group had more and which had fewer.')}
          </p>
        ) : (
          <ObservedSteps t={t} steps={r.steps} />
        )}
        <p>
          {t('独立新题', 'New challenge')} ·{' '}
          {r.transfer ? t('已完成', 'Completed') : t('未完成', 'Not completed')}
        </p>
      </div>
    )
  }
  if (r.workshop) return <SkillResult report={r} t={t} />
  const each = Math.floor(r.total / r.people),
    remainder = r.total % r.people
  return (
    <div className="reportText">
      <p>
        <strong>{r.issue ? t('调整前', 'Before the change') : t('这次观察', 'What happened')}</strong>
        {r.issue
          ? {
              compare: t(
                '检查时每份数量不同，课堂换成了对齐比较。',
                'The groups differed at check time. We switched to matching rows.',
              ),
              round: t(
                '当时每份一样多，盘外的还够一轮，于是换成轮流送。',
                'At that check, there was enough for another round. We switched to taking turns.',
              ),
              excess: t(
                '零头也进了盘子。课堂把每份排齐，帮助找出多出的部分。',
                'Leftovers went onto plates. Lining up rows helped reveal extras.',
              ),
            }[r.issue]
          : r.helped
            ? t('练习中使用过引导。', 'The activity used guidance.')
            : t('这次没有记录到具体错法。', 'No specific error was recorded.')}
      </p>
      <p>
        <strong>
          {r.step === 'test'
            ? t('后续题核对', 'Follow-up result')
            : r.step === 'practice'
              ? t('分步题核对', 'Practice result')
              : r.done && r.issue
                ? t('调整后', 'After the change')
                : t('核对结果', 'Result')}
        </strong>
        {r.done
          ? t(
              r.total +
                ' 个分给 ' +
                r.people +
                (r.recipient === 'bird' ? ' 只小鸟，每只 ' : ' 人，每人 ') +
                each +
                ' 个，剩 ' +
                remainder +
                ' 个。',
              r.total + ' shared by ' + r.people + ' gives ' + each + ' each with ' + remainder + ' left.',
            )
          : t('这道题未完成。', 'This task was not completed.')}
        {t('', ' ')}
        {r.done &&
          remainder > 0 &&
          t(
            '剩下的 ' +
              remainder +
              ' 个不够 ' +
              r.people +
              (r.recipient === 'bird' ? ' 只小鸟' : ' 人') +
              '再分一轮。',
            'The ' + remainder + ' left cannot fill another round for ' + r.people + '. ',
          )}
        {!demo &&
          !r.challenge &&
          r.step !== 'test' &&
          (r.transfer
            ? t('后续任务已完成。', 'The follow-up was completed.')
            : t('后续任务还要再试。', 'Try the follow-up again.'))}
      </p>
      <ObservedSteps steps={r.steps?.filter((x) => x.step !== r.step)} t={t} />
      {r.challenge && (
        <p>
          <strong>{t('换题后', 'New problem')}</strong>
          {
            {
              independent: t('没有使用提示或示范就完成了。', 'Completed without a hint or demonstration.'),
              corrected: t('检查后自己调整并完成了。', 'Completed after a correction.'),
              supported: t('经过提示、示范或多次检查后完成。', 'Completed with guidance or repeated checks.'),
              skipped: t('这次跳过了，还不能判断。', 'Skipped. Try it another time.'),
            }[r.challenge]
          }
        </p>
      )}
      <p>
        <strong>{t('下次可以问', 'Ask next')}</strong>
        {r.issue === 'round'
          ? t('剩下的够每人再拿一个吗？', 'Could everyone get one more?')
          : r.issue === 'excess'
            ? t('为什么这几个要留在外面？', 'Why should these stay outside?')
            : t('怎么让每一排一样长？', 'How can we make every row the same length?')}
      </p>
    </div>
  )
}
export function NextPractice({
  ctx,
  report,
  plan = false,
  interest = report.skipSavedInterest ? '' : ctx.learning.practiceInterest,
}) {
  const { t, en } = ctx
  if (report.activity) {
    const b = savedActivity(report.activity)
    const path = b?.coach.paths[report.helped || !report.transfer ? 'practice' : 'challenge']
    if (!path) return <p>{t('原课已移除。', 'Original lesson removed.')}</p>
    return (
      <div className="nextPractice">
        <h3>{inSetting(interest, b.en, path.question)}</h3>
        <p>{path.goal}</p>
        {plan && (
          <Button
            variant="link"
            onClick={() =>
              ctx.continueLearning(report, {
                topic: path.question,
                goal: path.goal,
                en: b.en,
                style: report.style,
                ...(familyBlockComparison(b) && { age: b.ageYears }),
              })
            }
          >
            {t('带着建议设计下一课', 'Plan the next lesson')}
          </Button>
        )}
      </div>
    )
  }
  if (report.workshop) return <SkillPractice ctx={ctx} report={report} plan={plan} interest={interest} />
  const { count, object, shares } = sampleRef(practiceFor(report))
  const amount = portion(count, object, en)
  return (
    <div className="nextPractice">
      <h3>
        {t('课后下一题', 'After class · Next problem')} ·{' '}
        {inSetting(
          interest,
          en,
          t(
            '把' + amount + '平均分给 ' + shares + (report.recipient === 'bird' ? ' 只小鸟。' : ' 位朋友。'),
            'Share ' +
              amount +
              ' equally among ' +
              shares +
              (report.recipient === 'bird' ? ' birds.' : ' friends.'),
          ),
        )}
      </h3>
      <p>
        {{
          excess: t(
            '保留零头，让孩子判断什么时候停。需要时会提示把多出的放在盘外。',
            'Keep a remainder to practise stopping. The hint shows how to set extras aside.',
          ),
          round: t(
            '这次能刚好分完。请孩子检查每一轮，提示时会出现轮流送的格子。',
            'These divide evenly. Check each round, with turn-taking slots available as a hint.',
          ),
          compare: t(
            '换成橙子，看看能否排齐每一份。需要时可以用点阵比长短。',
            'Try oranges and compare each row. Ask for a hint to see the matching dots.',
          ),
        }[report.issue] || t('换一组物品，试试能否自己完成。', 'Try a fresh example independently.')}
      </p>
      <Button variant="primary" onClick={() => ctx.practiceNext(report, interest)}>
        {t('用新题再练一次', 'Try a new problem')}
        <ArrowRight />
      </Button>
      {plan && (
        <Button variant="link" onClick={() => ctx.continueLearning(report)}>
          {t('带着建议去设计下一课', 'Plan the next lesson')}
          <ArrowRight />
        </Button>
      )}
    </div>
  )
}
export function SaveReport({
  ctx,
  report,
  trial = false,
  age = ctx.age,
  cursorKey,
  auto,
  ideaLabel,
  interest,
}) {
  const { t, learning } = ctx
  const [saved, mark] = useState(report.ref ? learning.index : null)
  const [style, choose] = useState(report.style ?? learning.records[0]?.style ?? 0)
  return (
    <section className="learningReport">
      <h2>
        <Notebook />
        {report.workshop
          ? t('家长报告 · 动手练习', 'Family report · Hands-on practice')
          : t('家长报告 · 平均分', 'Family report · Sharing')}
      </h2>
      <ReportText report={report} t={t} ideaLabel={ideaLabel} />
      <NextPractice report={{ ...report, style }} ctx={ctx} plan interest={interest} />
      {auto ? (
        <p role="status">
          {learning.records.some((r) => r.ref === report.ref) ? (
            <>
              <CheckCircle /> {t('已自动记入本机档案', 'Saved automatically to')} ·{' '}
              {t(...learners[learning.index])}
            </>
          ) : (
            t('本次摘要不在本机档案中', 'This summary is not in the local profile')
          )}{' '}
          <Button variant="link" onClick={() => ctx.go('family')}>
            {t('查看档案', 'View profile')}
          </Button>
        </p>
      ) : trial ? (
        <p>{t('家长这次操作不会写入档案。', 'This parent check is not saved to the profile.')}</p>
      ) : saved === null ? (
        <>
          <LearnerSelect ctx={ctx} onChange={(index) => choose(learning.data?.[index]?.[0]?.style ?? 0)} />
          <label className="learnerSelect">
            {t('下次想怎么学', 'Next time')} · {showAge(age, ctx.en)}
            <Dropdown
              aria-label={t('下次想怎么学', 'Next time')}
              value={style}
              onChange={choose}
              options={styles.map((pair, i) => [i, t(...pair)])}
            />
          </label>
          <p className="note">
            {t(
              '由监护人选择保存。只在本浏览器保留最近 5 次摘要，共用设备可见。不会保存逐题答案。',
              'A guardian can save the last five summaries in this browser. Others on this device can see them. No individual answers are kept.',
            )}
          </p>
          <Button
            variant="secondary"
            disabled={learning.failed && !learning.data}
            onClick={() => {
              const ref = crypto.randomUUID()
              if (learning.save({ ...report, style, age, ref })) {
                mark(learning.index)
                const cursor = courseProgress(cursorKey)
                if (cursor?.page === 4)
                  try {
                    localStorage.setItem(cursorKey, JSON.stringify({ ...cursor, ref }))
                  } catch {
                    /* Profile was saved independently. */
                  }
              }
            }}
          >
            {t('保存摘要，安排下次练习', 'Save and plan the next practice')}
          </Button>
        </>
      ) : (
        <p role="status">
          <CheckCircle /> {t('已保存到', 'Saved to')} {t(...learners[saved])}{' '}
          <Button variant="link" onClick={() => ctx.go('family')}>
            {t('查看档案', 'View profile')}
          </Button>
        </p>
      )}
      {learning.failed && (
        <p role="alert">{t('本机保存不可用，原记录保留。', 'Storage unavailable. Existing records kept.')}</p>
      )}
    </section>
  )
}
function SkillOverview({ ctx }) {
  const { t, en, learning } = ctx
  const progress = sharingProgress(learning.records)
  // A parent preview cannot replace the child's current goal. Recover the
  // goal from the saved task for older summaries that predate this field.
  const last = learning.records.find((record) => !record.trial)
  const activity = last?.activity && savedActivity(last.activity)
  const block = last?.block || blockProfile(activity, last?.stats).block
  const goal = block
    ? blockGoal(block, t)
    : last?.workshop
      ? workshopTopic(last.workshop, en)
      : last?.activity
        ? activity?.title || t('互动练习', 'Interactive practice')
        : last
          ? t('平均分', 'Equal sharing')
          : t('孩子练习后会在这里显示目标。', 'A goal will appear after your child practices.')
  return (
    <section className="skillOverview">
      <h3>{t('当前目标与新题表现', 'Current goal and challenge results')}</h3>
      <dl>
        <div>
          <dt>{t('能力观察', 'Skill observations')}</dt>
          <dd>
            {progress.attempted
              ? t(
                  `最近完成了 ${progress.attempted} 道新题。`,
                  `${progress.attempted} new ${progress.attempted === 1 ? 'problem' : 'problems'} completed. `,
                )
              : t('暂时没有完成新题的记录。', 'No completed challenges yet. ')}
            {block?.observed.includes('unclearComparison') &&
              t('最近一次练习中曾把两组的多少选反。', 'The groups were mixed up in the latest practice.')}
          </dd>
        </div>
        <div>
          <dt>{t('正在练', 'Practicing')}</dt>
          <dd>{goal}</dd>
        </div>
        <div>
          <dt>{t('已掌握', 'Mastered')}</dt>
          <dd>
            {progress.attempted
              ? t(
                  `独立答对 ${progress.independent} 道新题。`,
                  `${progress.independent} new ${progress.independent === 1 ? 'problem' : 'problems'} solved independently.`,
                )
              : t('等待孩子完成新题。', 'Waiting for a completed challenge.')}
          </dd>
        </div>
      </dl>
      <p className="note">
        {t(
          '只统计最近 5 条摘要中孩子完成的新题。首次答对且没用提示或示范，记为独立答对。家长操作和跳过的题不计入。',
          'Only new problems your child completed in the last five summaries count. Independent means correct on the first check without hints or a demonstration. Parent checks and skips are excluded.',
        )}
      </p>
    </section>
  )
}
function Preferences({ ctx }) {
  const { learning, t } = ctx
  const profile = learning.profile
  const age = profile?.age || 0
  const interest = profile?.interest || ''
  const [goal, setGoal] = useState(profile?.interestGoal || '')
  const [saved, mark] = useState(false)
  React.useEffect(() => {
    const current = profile?.interestGoal || ''
    setGoal((draft) => draft.trim() === current ? draft : current)
  }, [profile?.interest, profile?.interestGoal])
  return (
    <section className="learnerPrefs">
      <ChoiceField
        className="profileAge"
        label={t('档案年龄', 'Profile age')}
        value={age}
        onChange={(value) => {
          if (learning.configure({ age: value })) {
            ctx.setAge(value)
            mark(true)
          }
        }}
        options={[
          [0, t('未设置', 'Not set')],
          ...[3, 4, 5, 6, 7].map((n) => [n, t(n + ' 岁', 'Age ' + n)]),
        ]}
      />
      <ChoiceField
        label={t('喜欢的情境', 'Favorite setting')}
        value={interest}
        onChange={(value) => {
          if (learning.configure({ interest: value })) {
            learning.setInterestEnabled(true)
            mark(true)
          }
        }}
        options={[
          ['', t('不指定', 'No preference')],
          ...interestOptions(ctx.en).map(({ id, label, icon }) => [id, label, icon]),
        ]}
      />
      <InterestGoalField
        t={t}
        value={goal}
        onChange={(value) => {
          setGoal(value)
          const saved = validInterestGoal(value) && learning.configure({ interestGoal: value })
          if (saved && value.trim()) learning.setInterestEnabled(true)
          mark(saved)
        }}
      />
      <p className="note">
        {t(
          '更换或取消情境会清空原兴趣目标。兴趣目标只存本机，备课和筛选年龄不改档案年龄。代号和作答不会发送。',
          'Changing or removing the setting clears the previous interest goal. Interest goals stay on this device. Lessons and filters leave the profile age unchanged. No nickname or answers are sent.',
        )}
      </p>
      {saved && validInterestGoal(goal) && (
        <span role="status">{t('本机已自动保存', 'Saved automatically in this browser')}</span>
      )}
      <SkillOverview ctx={ctx} />
    </section>
  )
}
export function Family({ ctx }) {
  const { t, learning, go } = ctx
  const [ask, set] = useState(false)
  const recent = learning.records[0]
  return (
    <main className="sheet familyHub">
      <Back ctx={ctx} />
      <h1>{t('学习档案', 'Learning profiles')}</h1>
      <p>
        {t(
          '为孩子选一个代号，不用填写姓名。年龄和兴趣在本机自动保存。家庭 AI 课自动记录最近 5 次练习摘要，家长操作单独标记。',
          'Choose a nickname instead of a real name. Age and interests save here automatically, along with the last five family AI practice summaries. Parent activities are labeled.',
        )}
      </p>
      <LearnerSelect
        expanded
        ctx={ctx}
        onChange={(i) => {
          const age = learning.settings?.[i]?.age
          ctx.setAge(age || 0)
        }}
      />
      <FamilySync key={'link-' + learning.index} ctx={ctx} />
      <Preferences key={learning.index} ctx={ctx} />
      {learning.failed && (
        <p role="alert">
          {t('本机数据不可用。请保留原浏览器数据。', 'Local storage unavailable. Keep the original data.')}
        </p>
      )}
      {recent ? (
        <>
          <section className="learningReport">
            <h2>
              {t('最近一次', 'Latest practice')} ·{' '}
              {recent.issue
                ? t(...directions[recent.issue])
                : recent.activity
                  ? t('互动练习', 'Activity')
                  : recent.workshop
                    ? workshopTopic(recent.workshop, ctx.en)
                    : t('平均分', 'Equal shares')}
            </h2>
            {recent.style !== undefined && (
              <p>
                {showAge(recent.age, ctx.en)} · {t(...styles[recent.style])}
              </p>
            )}
            {recent.age !== undefined && recent.age !== ctx.age && (
              <Button variant="link" onClick={() => ctx.setAge(recent.age)}>
                {t('全站切换到', 'Use this age across the site')} · {showAge(recent.age, ctx.en)}
              </Button>
            )}
            <ReportText t={t} report={recent} />
            <div className="actions">
              <NextPractice report={recent} ctx={ctx} plan />
            </div>
          </section>
          {learning.records.slice(1).map((record, i) => (
            <details key={i}>
              <summary>{t('前 ' + (i + 1) + ' 次练习', 'Previous practice ' + (i + 1))}</summary>
              <ReportText report={record} t={t} />
            </details>
          ))}
          <Button variant="link" onClick={() => set(true)}>
            {t('清除此档案的摘要', 'Clear this profile’s summaries')}
          </Button>
        </>
      ) : (
        <section className="learningReport">
          <h2>{t('从一次分水果开始', 'Start by sharing fruit')}</h2>
          <p>
            {t(
              '完成后点“交给家长”，看看孩子在哪一步需要帮助，再决定是否保存。',
              'Finish the activity and choose “Hand to a grown-up” to review the support used before saving.',
            )}
          </p>
          <Button variant="primary" onClick={() => go('discover', 'share-8-banana-3')}>
            {t('开始练习', 'Start practice')}
          </Button>
        </section>
      )}
      {ask && (
        <Confirm
          ctx={ctx}
          title={t('清除当前摘要？', 'Clear summaries?')}
          message={t(
            '清除当前代号的练习摘要。若开启了同步，清除操作也会同步，无法恢复。',
            'Permanently clear this profile’s summaries, including the linked copy if sync is enabled.',
          )}
          confirm={() => {
            learning.save(null)
            set(false)
          }}
          close={() => set(false)}
          label={t('清除', 'Clear')}
        />
      )}
    </main>
  )
}
