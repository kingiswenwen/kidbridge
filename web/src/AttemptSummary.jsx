import React from 'react'
import { blockHintNote, blockOption, familyBlockComparison } from './BlockBoard'
import { solution } from './gameRules'
import { phases } from './answerStats'
import { workshopLesson } from '../../server/taskBrief.mjs'
import { comparisons, directions } from './learning'
import { classroomTargets } from './practiceSetting'

export function AttemptSummary({ report, t, activity }) {
  const stats = report?.stats
  if (!stats) return null
  const en = t(false, true)
  const rows = Object.values(stats)
  const attempts = rows.reduce((n, row) => n + row.attempts, 0)
  const hints = rows.reduce((n, row) => n + row.hints, 0)
  // A correct prediction and the corresponding board form a single question.
  // A later mistake on that board still disqualifies it from this total.
  const independent = phases.filter((phase) => {
    const row = stats[phase]
    return (
      row?.state === 'passed' &&
      row.firstCorrect &&
      row.hints === 0 &&
      !report.steps?.some((step) => step.step === phase) &&
      (phase !== 'test' || !report.challenge || report.challenge === 'independent')
    )
  }).length
  // Matching opens automatically at most once per question. Older reports
  // predate both the block profile and the prediction/automatic hint flags.
  const automatic = rows.filter((row) => row.autoHint).length
  const trackedMatching = !!(report.block || stats.first?.predicted || automatic)
  const lesson = report.workshop && workshopLesson(report.workshop, en, { cover: { focus: 'star' } })
  const blocks = familyBlockComparison(activity)
  const source = blocks ? activity : lesson
  const tasks = source ? [source.tasks[0], source.coach.support.task, source.tasks[1]] : []
  const targets = lesson ? classroomTargets(lesson) : []
  const errors = lesson ? comparisons(report.workshop, report.wrong) : []
  const labels = [
    stats.first?.predicted
      ? t('猜一猜 → 试一试', 'Guess → Try')
      : blocks
        ? t('试一试', 'Try')
        : t('起始题', 'First activity'),
    t('分步练习', 'Guided practice'),
    t('独立验证', 'Independent check'),
  ]
  return (
    <section className="attemptSummary" aria-label={t('逐题记录', 'Activity details')}>
      <p className="attemptTotals">
        <strong>
          {t('尝试次数', 'Total attempts')} · {attempts}
        </strong>
        <strong>
          {t('提示次数', 'Hints used')} · {hints}
        </strong>
        {!report.trial && (
          <strong>
            {t(`独立答对 · ${independent} 题`, `Correct independently · ${independent}`)}
          </strong>
        )}
      </p>
      {!report.trial && (
        <small>
          {t(
            '从首答到完成，每次都答对且没用提示的题，计为独立答对。',
            'A completed question counts once if the first answer was correct, with no corrections or hints.',
          )}
        </small>
      )}
      {hints > 0 && trackedMatching && (
        <small>
          <strong>
            {t(
              `手动提示 ${hints - automatic} 次 · 自动配对提示 ${automatic} 次`,
              `Manual hints · ${hints - automatic} / Automatic matching hints · ${automatic}`,
            )}
          </strong>
        </small>
      )}
      {trackedMatching && <small>{blockHintNote(t)}</small>}
      {hints > 0 && blocks && !trackedMatching && (
        <small>
          {t(
            '这条记录没有区分手动提示和自动配对提示。',
            'This record did not track manual and automatic matching hints separately.',
          )}
        </small>
      )}
      {phases.map((phase, i) => {
        const row = stats[phase]
        if (!row) {
          if (phase === 'practice' && tasks.length && stats.test)
            return (
              <small key={phase}>
                {t('未进入分步练习', 'Guided practice not used')}
                {targets[i] && ' · ' + targets[i]}
              </small>
            )
          return null
        }
        const task = tasks[i]
        // Each verified comparison has exactly two groups, even when trays move.
        // Derive labels from the lesson without persisting raw choices.
        const correct = blocks && Number(solution(task))
        const answer = blocks ? blockOption(task, correct, t) : task?.options[task.answer]
        const wrong = blocks
          ? [blockOption(task, correct === task.a ? task.b : task.a, t)]
          : errors.find((step) => step.step === phase)?.attempts || []
        const issue = report.steps?.find((step) => step.step === phase)?.issue
        const first =
          row.attempts === 0
            ? t('未作答', 'No answer')
            : row.firstCorrect
              ? (answer ?? t('正确', 'Correct'))
              : (wrong[0] ?? t('需调整', 'Incorrect'))
        return (
          <div className="attemptItem" key={phase} data-phase={phase}>
            <div className="attemptTitle">
              <strong>
                {labels[i]}
                {targets[i] ? ' · ' + targets[i] : ''}
              </strong>
              <span>
                {row.state === 'passed'
                  ? row.firstCorrect && !(blocks && issue)
                    ? t('首答正确', 'Correct first try')
                    : t('已改对', 'Corrected')
                  : row.state === 'skipped'
                    ? t('已跳过', 'Skipped')
                    : t('未完成', 'Not finished')}
              </span>
            </div>
            <p>
              {blocks && row.firstCorrect === false
                ? t('首答错误', 'Incorrect first answer')
                : t('首答', 'First answer')}{' '}
              <b>{first}</b>
              {answer !== undefined && (
                <>
                  {' '}
                  · {t('正确答案', 'Correct answer')} <b>{answer}</b>
                </>
              )}
            </p>
            {blocks && issue && row.firstCorrect && (
              <p>
                {t('随后选错', 'Later incorrect answer')} {wrong[0]}
              </p>
            )}
            {wrong.length > 1 && (
              <p>
                {t('其他错答', 'Other incorrect answers')} {wrong.slice(1).join(en ? ', ' : '、')}
              </p>
            )}
            <p>
              {t(
                '尝试 ' + row.attempts + ' 次 · 提示 ' + row.hints + ' 次',
                'Attempts · ' + row.attempts + '  /  Hints · ' + row.hints,
              )}
              {row.autoHint && t('（含自动配对 1 次）', ' (includes 1 automatic matching hint)')}
            </p>
            {lesson && issue && <small>{t(...directions[issue])}</small>}
          </div>
        )
      })}
    </section>
  )
}
