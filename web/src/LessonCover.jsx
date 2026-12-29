import { subjectOf } from './topicSubjects'
import { TopicArt } from './TopicArt'
import React from 'react'
import { isBlockBoard } from './BlockBoard'
import { Art, LessonArt } from './Play'
import { Picture } from './Commons'
import { validCover, motifs, motifOf } from '../../server/taskBrief.mjs'
import { titleOf } from './lessons'
const scenes = {
  'tree:leaf': '3',
  'moon:star': 'luna/1',
  'leaf:sun': 'mix/2',
  'car:sun': 'moon/2',
  'leaf:tree': '6',
  'rabbit:cloud': '1',
}
// Original vector artwork also works offline and on compact library cards.
function Dinosaur({ clock }) {
  return (
    <svg viewBox="0 0 240 202" aria-hidden="true">
      <circle cx="124" cy="91" r="78" fill="#ffda80" />
      <path fill="#a5cba6" d="M0 140Q79 84 144 135T240 111V202H0Z" />
      <path fill="#78ad8b" d="M0 143Q58 169 113 149T240 145V202H0Z" />
      <ellipse cx="111" cy="176" rx="85" ry="9" fill="#2b604c" opacity=".26" />
      <g stroke="#234f42" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path
          fill="#ed8f55"
          d="M43 134L49 107L67 115L79 86L99 102L122 74L141 93L154 63L174 79L173 39L193 56L207 33L214 63L192 111L114 141Z"
        />
        <path
          fill="#58aa8a"
          d="M16 119Q51 149 67 122Q80 97 113 104Q137 110 138 73Q132 26 172 25Q201 23 202 51Q232 58 213 80Q205 90 170 88L165 129Q164 153 148 158L151 174Q138 180 120 175L115 161H94L91 176Q78 180 65 174L67 155Q30 154 16 119Z"
        />
        <path fill="#e4efb1" stroke="none" d="M163 90Q158 141 149 147Q129 163 90 150Q146 151 152 85Z" />
        <path d="M171 66Q180 78 197 72" fill="none" />
        <path d="M182 46v6M208 60v1" strokeWidth="6" />
        <path d="M73 173l2-5M82 174l2-5M130 174l2-5M140 174l2-5" />
      </g>
      <ellipse cx="161" cy="63" rx="9" ry="6" fill="#ffb49b" />
      <g fill="#267a64">
        <circle cx="82" cy="122" r="6" />
        <circle cx="100" cy="115" r="5" />
        <circle cx="113" cy="128" r="8" />
      </g>
      {clock ? (
        <g stroke="#234f42" strokeWidth="4" strokeLinecap="round">
          <circle cx="67" cy="59" r="30" fill="#fffaf0" />
          <path d="M67 36V59L80 66" fill="none" />
        </g>
      ) : (
        <g fill="#fff3cd" stroke="#ab653a" strokeWidth="3">
          {[0, 1, 2].map((i) => (
            <ellipse
              key={i}
              cx={40 + 24 * i}
              cy={78 - (i % 2) * 14}
              rx="11"
              ry="14"
              transform={'rotate(-15 ' + (40 + i * 24) + ' ' + (78 - (i % 2) * 14) + ')'}
            />
          ))}
        </g>
      )}
    </svg>
  )
}
export function LessonCover({ book, compact = false, lang = book.en }) {
  const c = book.cover
  if (!validCover(c)) return <LessonArt b={book} />
  const title = titleOf(book)
  const blocks = isBlockBoard(book.tasks?.[0])
  const subject = blocks || book.tasks?.[0]?.lab === 'share' ? null : subjectOf(book.topic) || book.subject
  const dinosaur = !blocks && (book.motif || motifOf(book.topic) || motifOf(book.custom)) === 'dinosaur'
  const picture = scenes[c.focus + ':' + c.accent]
  const share = book.tasks?.[0]?.lab === 'share'
  return (
    <div
      className={
        'lessonCover palette-' + c.palette + ' layout-' + c.layout + (compact ? ' compactCover' : '')
      }
      data-focus={dinosaur ? 'dinosaur' : subject || c.focus}
      data-layout={c.layout}
      role="img"
      aria-label={title}
    >
      <div className="coverIllustration" aria-hidden="true">
        {dinosaur ? (
          <Dinosaur clock={book.tasks?.[0].workshop?.type === 'clock'} />
        ) : subject ? (
          <TopicArt subject={subject} en={lang} />
        ) : share || blocks ? (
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
      {!dinosaur &&
        (share || (blocks && !book.tasks[0].scene)) &&
        book.tasks[0].object !== book.motif &&
        Object.hasOwn(motifs, book.motif) && (
          <div className="coverAccent motifArt" aria-hidden="true">
            {motifs[book.motif][2]}
          </div>
        )}
      {!dinosaur && !subject && !share && !blocks && (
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
