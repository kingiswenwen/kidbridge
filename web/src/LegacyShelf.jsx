import { Button } from './Controls'
import React from 'react'
import { archiveGroups } from './contentPolicy'

export function LegacyShelf({ ctx, lessons = [], books = [] }) {
  const { en, t, go } = ctx
  if (!lessons.length && !books.length) return null
  return (
    <details className="legacyShelf" key={lessons.length + '-' + books.length}>
      <summary>
        {t('旧版原件 · 已移出课堂', 'Earlier copies · Off the active shelf')} ({lessons.length + books.length}
        )
      </summary>
      <p>
        {t(
          '未通过当前核验的原件已保留在本机，按主题合并列数。原文只在导出的备份里查看。下方入口打开新版模板或精选绘本。',
          'Earlier copies stay on this device, grouped by topic. Export a backup to see the originals. The links below open reviewed templates or featured books.',
        )}
      </p>
      <Button variant="link" onClick={() => go('data')}>
        {t('查看清单并导出备份', 'Inventory and backup')}
      </Button>
      {archiveGroups(lessons, books, en).map(({ key, label, count, topic, book }) => (
        <div key={key} className="archiveRow">
          <strong>
            {label} · {count}{' '}
            {book ? t('本', count === 1 ? 'book' : 'books') : t('节', count === 1 ? 'lesson' : 'lessons')}
          </strong>
          <Button
            variant="link"
            onClick={() =>
              book ? go('stories') : topic ? ctx.startTopic(topic, '', ctx.lessonOlder, en) : go('plan')
            }
          >
            {book
              ? t('选读精选绘本', 'Browse featured books')
              : topic
                ? t('查看新版模板', 'See new template')
                : t('另选主题', 'Choose a topic')}
          </Button>
        </div>
      ))}
    </details>
  )
}
