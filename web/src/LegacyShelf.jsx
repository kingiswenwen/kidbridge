import React from 'react'
import { titleOf, topicOf } from './lessons'

export function LegacyShelf({ ctx, lessons = [], books = [], expanded = false }) {
  const { en, t, go } = ctx
  if (!lessons.length && !books.length) return null
  return (
    <details className="legacyShelf" open={expanded || undefined}>
      <summary>
        {t('旧版原件 · 已移出课堂', 'Earlier copies · Off the active shelf')} ({lessons.length + books.length}
        )
      </summary>
      <p>
        {t(
          '这些原件未通过本版核验。保留在原浏览器，仅供成人核对，不能直接播放。可先导出备份，再用原主题另备新课。',
          'These copies predate the current checks. They stay in this browser for adult review only. Export a backup or start a separate draft from the topic.',
        )}
      </p>
      <button className="link" onClick={() => go('data')}>
        {t('查看清单并导出备份', 'Inventory and backup')}
      </button>
      {lessons.map((b) => (
        <details key={b.id}>
          <summary>
            {titleOf(b)} ·{' '}
            {b.generationId
              ? t('旧版生成记录', 'Earlier generation')
              : b.tasks
                ? t('来源待确认', 'Source unknown')
                : t('旧版本机课', 'Earlier local lesson')}
          </summary>
          <p>
            {t('原主题', 'Original topic')} · {topicOf(b)}
          </p>
          <ol>
            {b.lines.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
          <button className="secondary" onClick={() => ctx.startTopic(topicOf(b), '', ctx.lessonOlder, b.en)}>
            {t('仅带入主题，重新备课', 'Start over with the topic only')}
          </button>
        </details>
      ))}
      {books.map((b) => (
        <details key={b.id}>
          <summary>
            {(en && b.english) || b.title} · {b.pages.length} {t('页', 'pages')}
          </summary>
          <p>
            {t(
              '旧版私人绘本，原插图仅保留在受保护的存储中。',
              'Earlier private book. Original artwork remains in protected storage.',
            )}
          </p>
          <ol>
            {b.pages.map((page, i) => (
              <li key={i}>{(en && page.en) || page.zh}</li>
            ))}
          </ol>
        </details>
      ))}
    </details>
  )
}
