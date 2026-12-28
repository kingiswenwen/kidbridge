import { Button } from './Controls'
import { readingAction } from './readingProgress'
import { BookImage, coverFor } from './BookImage'
import { SpeakerHigh } from '@phosphor-icons/react'
import { recording } from './narration'
import React from 'react'
import { ArrowRight, BookOpen, PencilSimple, Trash } from '@phosphor-icons/react'
import { Favorite, Picture } from './Commons'
import { approvedBook, finished, imageSource } from './library'
import { fileBase, ageHint } from './guide'
import { title } from './catalog'
export function StoryCard({ book: b, ctx, published = false, edit, erase }) {
  const { t, en, go } = ctx
  const complete = published || approvedBook(b)
  const name = title(b, en)
  const cover = published ? coverFor(b) : imageSource(b.pages[0])
  return (
    <article className="bookTile">
      <Button
        className="bookEntry"
        onClick={() => go('stories', b.id)}
        disabled={!published && !ctx.owner.session}
      >
        {cover ? (
          <BookImage src={cover} alt="" />
        ) : (
          <span className="waitingBook">
            <BookOpen weight="duotone" />
            {t('文字草稿', 'Text draft')}
          </span>
        )}
        <strong>{name}</strong>
        {published ? (
          <>
            <small>
              {b.subject === 'math'
                ? t('数学', 'Math')
                : b.id === 'mix'
                  ? t('美术', 'Art')
                  : t('科学', 'Science')}
            </small>
            <span className="bookDesc">{t(...b.about)}</span>
            <span>
              {ageHint(b.age, en, b.maxAge)} · {t('双语', 'Bilingual')} · {b.pages.length}
              {t(' 页', ' pages')}
            </span>
          </>
        ) : (
          <span>
            {t('AI 创作 · 本机', 'AI · This browser')} ·{' '}
            {complete
              ? t('可阅读', 'Ready')
              : finished(b) === b.pages.length
                ? t('待逐页核对', 'Review every page')
                : b.started
                  ? t('绘制中或待续', 'In progress')
                  : t('待编辑', 'Draft')}{' '}
            {finished(b)} / {b.pages.length}
          </span>
        )}
        <span className="more">
          {complete ? readingAction(b, published, t) : t('打开草稿', 'Open draft')}
          <ArrowRight />
        </span>
      </Button>
      {published && (
        <Button
          className={'playStory' + (recording(b.id, 0, en) ? '' : ' systemStory')}
          onClick={() => ctx.listenBook(b.id)}
          aria-label={
            (recording(b.id, 0, en) ? t('连续听', 'Listen to') : t('设备朗读', 'Device voice')) + ' · ' + name
          }
        >
          <SpeakerHigh weight="duotone" />
          {recording(b.id, 0, en) ? t('连续听', 'Listen') : t('设备朗读', 'Device voice')}
        </Button>
      )}
      {published ? (
        <Favorite name={name} ctx={ctx} slug={'stories/' + b.id} />
      ) : (
        <div className="actions">
          {edit && (
            <Button variant="link" onClick={edit}>
              <PencilSimple />
              {t('改名', 'Rename')}
            </Button>
          )}
          {erase && (
            <Button variant="link" className="dangerLink" onClick={erase}>
              <Trash />
              {t('删除', 'Delete')}
            </Button>
          )}
        </div>
      )}
    </article>
  )
}
