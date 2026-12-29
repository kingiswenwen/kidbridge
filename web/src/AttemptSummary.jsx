import React from 'react'
import { blockHintNote } from './BlockBoard'
import { phases } from './answerStats'
import { workshopLesson } from '../../server/taskBrief.mjs'
import { comparisons, directions } from './learning'
import { classroomTargets } from './practiceSetting'

export function AttemptSummary({ report, t, blockComparison = false }) {
  const stats = report?.stats
  if (!stats) return null
  const en = t(false, true)
  const attempts = Object.values(stats).reduce((n, row) => n + row.attempts, 0)
  const hints = Object.values(stats).reduce((n, row) => n + row.hints, 0)
  const lesson = report.workshop && workshopLesson(report.workshop, en, { cover: { focus: 'star' } })
  const tasks = lesson ? [lesson.tasks[0], lesson.coach.support.task, lesson.tasks[1]] : []
  const targets = lesson ? classroomTargets(lesson) : []
  const errors = lesson ? comparisons(report.workshop, report.wrong) : []
  const labels = [
    t('起始题', 'First activity'),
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
      </p>
      {blockComparison && <small>{blockHintNote(t)}</small>}
      {phases.map((phase, i) => {
        const row = stats[phase]
        if (!row) {
          if (phase === 'practice' && tasks.length && stats.test)
            return (
              <small key={phase}>
                {t('未进入分步练习', 'Guided practice not used')} · {targets[i]}
              </small>
            )
          return null
        }
        const task = tasks[i]
        const answer = task?.options[task.answer]
        const wrong = errors.find((step) => step.step === phase)?.attempts || []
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
                {task ? ' · ' + targets[i] : ''}
              </strong>
              <span>
                {row.state === 'passed'
                  ? row.firstCorrect
                    ? t('首答正确', 'Correct first try')
                    : t('已改对', 'Corrected')
                  : row.state === 'skipped'
                    ? t('已跳过', 'Skipped')
                    : t('未完成', 'Not finished')}
              </span>
            </div>
            <p>
              {t('首答', 'First answer')} <b>{first}</b>
              {answer !== undefined && (
                <>
                  {' '}
                  · {t('正确答案', 'Correct answer')} <b>{answer}</b>
                </>
              )}
            </p>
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
            </p>
            {task && issue && <small>{t(...directions[issue])}</small>}
          </div>
        )
      })}
    </section>
  )
}
