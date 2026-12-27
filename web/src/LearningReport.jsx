import { motifs } from '../../server/taskBrief.mjs'
import React, { useState } from 'react'
import { ArrowRight, Notebook, CheckCircle } from '@phosphor-icons/react'
import { sampleRef, portion } from './discoveries'
import { showAge } from './guide'
import { learners, directions, practiceFor, styles, sharingProgress } from './learning'
import { Back, Confirm } from './Commons'

export function LearnerSelect({ ctx, onChange }) {
  const { t, learning } = ctx
  return (
    <label className="learnerSelect">
      {t('本机学习档案', 'Local learner')}
      <select
        value={learning.index}
        onChange={(e) => {
          learning.select(+e.target.value)
          onChange?.(+e.target.value)
        }}
      >
        {learners.map((pair, i) => (
          <option key={i} value={i}>
            {t(...pair)}
          </option>
        ))}
      </select>
    </label>
  )
}
export function ReportText({ report: r, t, demo = false }) {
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
              r.total + ' 个分给 ' + r.people + ' 人，每人 ' + each + ' 个，剩 ' + remainder + ' 个。',
              r.total + ' shared by ' + r.people + ' gives ' + each + ' each with ' + remainder + ' left.',
            )
          : t('这道题未完成。', 'This task was not completed.')}
        {t('', ' ')}
        {r.done &&
          remainder > 0 &&
          t(
            '剩下的 ' + remainder + ' 个不够 ' + r.people + ' 人再分一轮。',
            'The ' + remainder + ' left cannot fill another round for ' + r.people + '. ',
          )}
        {!demo &&
          !r.challenge &&
          r.step !== 'test' &&
          (r.transfer
            ? t('后续任务已完成。', 'The follow-up was completed.')
            : t('后续任务还要再试。', 'Try the follow-up again.'))}
      </p>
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
export function NextPractice({ ctx, report, plan = false }) {
  const { t, en } = ctx
  const { count, object, shares } = sampleRef(practiceFor(report))
  const amount = portion(count, object, en)
  return (
    <div className="nextPractice">
      <h3>
        {t(
          '下一课 · ' + amount + '分给 ' + shares + ' 人',
          'Next · ' + amount + ' for ' + shares + ' friends',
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
      <button className="primary" onClick={() => ctx.practiceNext(report)}>
        {t('用新题再练一次', 'Try a new problem')}
        <ArrowRight />
      </button>
      {plan && (
        <button className="link" onClick={() => ctx.continueLearning(report)}>
          {t('带着建议去设计下一课', 'Plan the next lesson')}
          <ArrowRight />
        </button>
      )}
    </div>
  )
}
export function SaveReport({ ctx, report }) {
  const { t, learning } = ctx
  const [saved, mark] = useState(null)
  const [style, choose] = useState(learning.records[0]?.style ?? 0)
  return (
    <section className="learningReport">
      <h2>
        <Notebook />
        {t('家长报告 · 平均分', 'Family report · Sharing')}
      </h2>
      <ReportText report={report} t={t} />
      <NextPractice report={{ ...report, style }} ctx={ctx} plan />
      {saved === null ? (
        <>
          <LearnerSelect ctx={ctx} onChange={(index) => choose(learning.data?.[index]?.[0]?.style ?? 0)} />
          <label className="learnerSelect">
            {t('下次想怎么学', 'Next time')} · {showAge(ctx.age, ctx.en)}
            <select value={style} onChange={(e) => choose(+e.target.value)}>
              {styles.map((pair, i) => (
                <option value={i} key={i}>
                  {t(...pair)}
                </option>
              ))}
            </select>
          </label>
          <p className="note">
            {t(
              '由监护人选择保存。只在本浏览器保留最近 5 次摘要，共用设备可见。不会保存逐题答案。',
              'A guardian can save the last five summaries in this browser. Others on this device can see them. No individual answers are kept.',
            )}
          </p>
          <button
            className="secondary"
            disabled={learning.failed && !learning.data}
            onClick={() => {
              if (learning.save({ ...report, style, age: ctx.age })) mark(learning.index)
            }}
          >
            {t('保存摘要，安排下次练习', 'Save and plan the next practice')}
          </button>
        </>
      ) : (
        <p role="status">
          <CheckCircle /> {t('已保存到', 'Saved to')} {t(...learners[saved])}{' '}
          <button className="link" onClick={() => ctx.go('family')}>
            {t('查看档案', 'View profile')}
          </button>
        </p>
      )}
      {learning.failed && (
        <p role="alert">{t('本机保存不可用，原记录保留。', 'Storage unavailable. Existing records kept.')}</p>
      )}
    </section>
  )
}
function Preferences({ ctx }) {
  const { learning, t } = ctx
  const profile = learning.profile
  const [age, setAge] = useState(profile?.age || learning.records[0]?.age || ctx.age || 0)
  const [interest, setInterest] = useState(profile?.interest || '')
  const [saved, mark] = useState(false)
  const progress = sharingProgress(learning.records)
  return (
    <section className="learnerPrefs">
      <div className="planSelectors">
        <label className="learnerSelect">
          {t('档案年龄', 'Profile age')}
          <select
            value={age}
            onChange={(e) => {
              setAge(+e.target.value)
              mark(false)
            }}
          >
            <option value={0}>{t('未设置', 'Not set')}</option>
            {[3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {t(n + ' 岁', 'Age ' + n)}
              </option>
            ))}
          </select>
        </label>
        <label className="learnerSelect">
          {t('喜欢的情境', 'Favorite setting')}
          <select
            value={interest}
            onChange={(e) => {
              setInterest(e.target.value)
              mark(false)
            }}
          >
            <option value="">{t('不指定', 'No preference')}</option>
            {Object.entries(motifs).map(([id, [zh, en, icon]]) => (
              <option key={id} value={id}>
                {icon} {t(zh, en)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="note">
        {t(
          '保存在这台设备，用于下一次组课。使用情境前可取消，代号和作答不会发送。',
          'Saved here for future lessons. You can remove the setting before sending. No nickname or answers are sent.',
        )}
      </p>
      <div className="actions">
        <button
          className="secondary"
          disabled={!profile}
          onClick={() => {
            if (learning.configure({ age, interest })) {
              ctx.setAge(age)
              mark(true)
            }
          }}
        >
          {t('保存年龄与兴趣', 'Save preferences')}
        </button>
        {saved && <span role="status">{t('本机已保存', 'Saved here')}</span>}
      </div>
      <h3>{t('平均分掌握情况', 'Equal sharing progress')}</h3>
      <p>
        {progress.attempted
          ? t(
              '最近完成的 ' +
                progress.attempted +
                ' 道独立新题中，' +
                progress.independent +
                ' 道未用提示、首次检查就通过。',
              'Of ' +
                progress.attempted +
                ' completed challenges, ' +
                progress.independent +
                ' passed on the first check without help.',
            )
          : t('还没有完成新题的记录，暂不判断。', 'Complete a new challenge before drawing conclusions.')}
      </p>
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
          '为孩子选一个代号，不用填写姓名。仅在监护人保存后记录平均分练习摘要。',
          'Choose a nickname instead of a real name. Sharing summaries are recorded only when a guardian saves them.',
        )}
      </p>
      <LearnerSelect
        ctx={ctx}
        onChange={(i) => {
          const age = learning.settings?.[i]?.age || learning.data?.[i]?.[0]?.age
          ctx.setAge(age || 0)
        }}
      />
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
              {recent.issue ? t(...directions[recent.issue]) : t('平均分', 'Equal shares')}
            </h2>
            {recent.style !== undefined && (
              <p>
                {showAge(recent.age, ctx.en)} · {t(...styles[recent.style])}
              </p>
            )}
            {recent.age !== undefined && recent.age !== ctx.age && (
              <button className="link" onClick={() => ctx.setAge(recent.age)}>
                {t('全站切换到', 'Use this age across the site')} · {showAge(recent.age, ctx.en)}
              </button>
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
          <button className="link" onClick={() => set(true)}>
            {t('清除此档案的摘要', 'Clear this profile’s summaries')}
          </button>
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
          <button className="primary" onClick={() => go('discover', 'share-8-banana-3')}>
            {t('开始免费练习', 'Start free practice')}
          </button>
        </section>
      )}
      {ask && (
        <Confirm
          ctx={ctx}
          title={t('清除当前摘要？', 'Clear summaries?')}
          message={t(
            '只清除本机当前代号的练习摘要，无法恢复。',
            'This permanently removes only the selected profile’s summaries on this device.',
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
