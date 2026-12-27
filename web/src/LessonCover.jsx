import { subjectOf } from './topicSubjects'
import { TopicArt } from './TopicArt'
import React from 'react'
import { Art, LessonArt } from './Play'
import { Picture } from './Commons'
import { validCover, motifs } from '../../server/taskBrief.mjs'
import { titleOf } from './lessons'
const scenes = {
  'tree:leaf': '3',
  'moon:star': 'luna/1',
  'leaf:sun': 'mix/2',
  'car:sun': 'moon/2',
  'leaf:tree': '6',
  'rabbit:cloud': '1',
}
export function LessonCover({ book, compact = false, lang = book.en }) {
  const c = book.cover
  if (!validCover(c)) return <LessonArt b={book} />
  const title = titleOf(book)
  const subject = book.tasks?.[0]?.lab === 'share' ? null : subjectOf(book.topic) || book.subject
  const picture = scenes[c.focus + ':' + c.accent]
  const share = book.tasks?.[0]?.lab === 'share'
  return (
    <div
      className={
        'lessonCover palette-' + c.palette + ' layout-' + c.layout + (compact ? ' compactCover' : '')
      }
      data-focus={subject || c.focus}
      data-layout={c.layout}
      role="img"
      aria-label={title}
    >
      <div className="coverIllustration" aria-hidden="true">
        {subject ? (
          <TopicArt subject={subject} en={lang} />
        ) : share ? (
          <LessonArt b={book} />
        ) : picture ? (
          <Picture
            priority
            src={
              '/static/kb2-art/' +
              (['mix/2', 'luna/1'].includes(picture) ? 'fast/' + picture.replace('/', '-') : picture) +
              '.webp'
            }
          />
        ) : (
          <Art name={c.focus} />
        )}
      </div>
      {share && book.tasks[0].object !== book.motif && Object.hasOwn(motifs, book.motif) && (
        <div className="coverAccent motifArt" aria-hidden="true">
          {motifs[book.motif][2]}
        </div>
      )}
      {!subject && !share && (
        <div className="coverAccent" aria-hidden="true">
          <Art name={c.accent} />
        </div>
      )}
      {!compact && <strong lang={lang ? 'en' : 'zh-CN'}>{title}</strong>}
    </div>
  )
}
export function PlanChoices({ book, index, t }) {
  const task = book.tasks?.[index - 1]
  if (task?.workshop) return null
  const labels = task?.options || book.prompts?.[index - 1]
  if (!labels) return null
  return (
    <div className="planChoices">
      <small>{book.prompts ? t('讨论方向', 'Discussion prompts') : t('课堂选项', 'Activity choices')}</small>
      {labels.map((label, i) => (
        <span key={i}>{label}</span>
      ))}
    </div>
  )
}
