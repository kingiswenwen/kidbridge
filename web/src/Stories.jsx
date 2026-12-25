import React, { useState } from 'react'
import { ArrowRight, BookOpen, Sparkle, Cloud } from '@phosphor-icons/react'
import { featured } from './catalog'
import { shelf, isComplete } from './library'
import { AgePick } from './Commons'
import { GuideCard } from './GuideCards'
import { sequences } from './materials'
import { StoryCard } from './StoryCard'
import { StoryEditor, NewStory } from './StoryStudio'
import { Reader } from './Reader'

import { DeleteBook } from './PrivateBooks'
function StoriesHome({ ctx, mine }) {
  const { go, en, t, age, owner, live } = ctx
  const [selected, select] = useState(null)
  const privateBooks = owner.session ? shelf() : []
  const recommended = featured.filter((b) => !age || b.age <= age)
  const rest = featured.filter((b) => !recommended.includes(b))
  const books = (array, published) => (
    <div className="storyShelf">
      {array.map((b) => (
        <StoryCard book={b} ctx={ctx} key={b.id} published={published} erase={() => select(b)} />
      ))}
    </div>
  )
  return (
    <main className="sheet stories">
      <div className="sectionBar">
        <h1>{t('绘本馆', 'Stories')}</h1>
        {live && (
          <button
            className="primary"
            onClick={() => {
              ctx.clearStorySeed()
              go('stories', 'new')
            }}
          >
            <Sparkle />
            {t('AI 创作绘本', 'Create AI story')}
          </button>
        )}
      </div>
      {owner.session && (
        <div className="chips">
          <button aria-pressed={!mine} onClick={() => go('stories')}>
            {t('精选绘本', 'Featured')}
          </button>
          <button aria-pressed={mine} onClick={() => go('stories', 'mine')}>
            {t('我的创作', 'My books')} · {privateBooks.length}
          </button>
        </div>
      )}
      {mine ? (
        <>
          <p className="subtitle">
            {t(
              '文字存在本机。插画由本站服务器提供，只有登录后才能查看。',
              'Text is saved here. Private illustrations require sign-in to this site.',
            )}
          </p>
          {privateBooks.length ? (
            books(privateBooks, false)
          ) : (
            <div className="empty center">
              <BookOpen size={72} weight="duotone" />
              <h2>{t('本机还没有自制绘本', 'No creations on this device yet')}</h2>
              <button className="secondary" onClick={() => go('stories')}>
                {t('先读精选绘本', 'Read a featured story')}
              </button>
            </div>
          )}
          <button className="link serverLink" onClick={() => go('data')}>
            <Cloud />
            {t('管理服务器文件', 'Manage server files')}
          </button>
        </>
      ) : (
        <>
          <div className="shelfIntro">
            <p>
              {t(
                '每本 8 页，可切换中英文。读完还有一个小实验。',
                'Eight pages each. Choose a language and try a related experiment.',
              )}
            </p>
            <AgePick ctx={ctx} small />
          </div>
          {books(recommended, true)}
          {rest.length > 0 && (
            <details className="later">
              <summary>
                {t('适合大一点的孩子', 'For older children')} · {rest.length}
              </summary>
              {books(rest, true)}
            </details>
          )}
          <div className="storySequence">
            <GuideCard row={sequences} ctx={ctx} slug="activities/sequence" />
          </div>
          <p className="note">
            {t(
              '绘本含 AI 生成内容，请家长陪伴阅读。',
              'Stories include AI-generated content. Please read together.',
            )}
          </p>
        </>
      )}
      {selected && (
        <DeleteBook ctx={ctx} book={selected} close={() => select(null)} onDone={() => select(null)} />
      )}
    </main>
  )
}
export function Stories({ ctx, id, edit }) {
  const { owner, t, go, live } = ctx
  const publicBook = featured.find((b) => b.id === id)
  if (publicBook && !edit) return <Reader ctx={ctx} published book={publicBook} />
  if (!id) return <StoriesHome ctx={ctx} />
  if (owner.pending)
    return (
      <main className="sheet">
        <div className="skeleton loadingPanel">{t('正在读取…', 'Loading…')}</div>
      </main>
    )
  if (owner.session) {
    if (id === 'mine') return <StoriesHome ctx={ctx} mine />
    if (id === 'new' && live) return <NewStory ctx={ctx} />
    const saved = shelf().find((b) => b.id === id)
    if (saved)
      return !edit && isComplete(saved) ? (
        <Reader ctx={ctx} book={saved} />
      ) : (
        <StoryEditor ctx={ctx} saved={saved} />
      )
  }
  return (
    <main className="sheet empty center">
      <h1>{t('暂时无法打开', 'Unavailable here')}</h1>
      <p>
        {!owner.session
          ? t(
              '自制绘本仅限站长在原浏览器登录后查看。精选绘本可直接阅读。',
              'Private drafts require owner sign-in and the original browser. Featured stories are open to all.',
            )
          : t(
              '请确认是否在原浏览器、原站点打开，或查看本站创作权限。',
              'Check the site, browser and whether creation is enabled here.',
            )}
      </p>
      <button className="primary" onClick={() => go('stories')}>
        {t('回绘本馆', 'Browse stories')}
        <ArrowRight />
      </button>
      {!owner.session && (
        <button className="link" onClick={() => owner.showLogin(true)}>
          {t('站长登录', 'Owner sign-in')}
        </button>
      )}
    </main>
  )
}
