import { Button, Radio, RadioGroup } from './Controls'
import { LegacyShelf } from './LegacyShelf'
import { readingAction } from './readingProgress'
import { BookImage, coverFor, warmImage } from './BookImage'
import React, { useState } from 'react'
import { ArrowRight, BookOpen, Sparkle, Cloud, SpeakerHigh } from '@phosphor-icons/react'
import { ageHint, descriptions } from './guide'
import { booksForAge } from './pictureBooks'
import { featured, title } from './catalog'
import { shelf, currentBook, approvedBook } from './library'
import { AgePick, Picture, Favorite } from './Commons'
import { GuideCard } from './GuideCards'
import { sequences } from './materials'
import { StoryCard } from './StoryCard'
import { StoryEditor, NewStory } from './StoryStudio'
import { Reader } from './Reader'

import { DeleteBook } from './PrivateBooks'
function FeaturedRead({ ctx, book }) {
  const { t, en, go } = ctx
  const name = title(book, en)
  return (
    <article className="shelfFeature">
      <Button
        className="featureArt"
        onClick={() => go('stories', book.id)}
        aria-label={name + ' · ' + readingAction(book, true, t)}
      >
        <BookImage priority src={coverFor(book)} alt="" width={440} height={440} />
      </Button>
      <div className="featureText">
        <span className="eyebrow">
          <span>{t('数学新书', 'New · Math')}</span>
          <span>
            {ageHint(book.age, en, book.maxAge)} · {book.pages.length}{t(' 页', ' pages')}
          </span>
        </span>
        <h2>{name}</h2>
        <p>{t(...book.about)}</p>
      </div>
      <div className="featureActions">
        <Button variant="primary" onClick={() => ctx.listenBook(book.id)}>
          <SpeakerHigh weight="duotone" />
          {t('连续听', 'Listen')}
        </Button>
        <Button variant="secondary" onClick={() => go('stories', book.id)}>
          <BookOpen />
          {readingAction(book, true, t)}
        </Button>
        <Button className="more" onClick={() => go('math', 'boots')}>
          {t('玩雨靴配对', 'Play the matching game')}
          <ArrowRight />
        </Button>
      </div>
      <Favorite name={name} slug="stories/boots" ctx={ctx} />
    </article>
  )
}
function StoriesHome({ ctx, mine }) {
  const { go, en, t, age, owner, live } = ctx
  const [selected, select] = useState(null)
  React.useEffect(() => {
    if (!mine) featured.forEach((b) => warmImage(coverFor(b)))
  }, [mine])
  const stored = owner.session ? shelf() : []
  const privateBooks = stored.filter(currentBook)
  const legacyBooks = stored.filter((b) => !currentBook(b))
  const eligible = booksForAge(age)
  const lead = eligible.find((b) => b.id === 'boots')
  const recommended = eligible.filter((b) => b !== lead)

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
          <Button
            variant="primary"
            className="quotaLocked"
            disabled={ctx.noStories}
            onClick={() => {
              ctx.clearStorySeed()
              go('stories', 'new')
            }}
          >
            <Sparkle />
            {ctx.noStories
              ? t('暂不能新建绘本', 'New books unavailable')
              : t('AI 创作绘本', 'Create AI story')}
          </Button>
        )}
      </div>
      {owner.session && (
        <RadioGroup aria-label={t('绘本来源', 'Book source')} className="chips">
          <Radio checked={!mine} onClick={() => go('stories')}>
            {t('精选绘本', 'Featured')}
          </Radio>
          <Radio checked={mine} onClick={() => go('stories', 'mine')}>
            {t('我的创作', 'My books')} · {privateBooks.length}
          </Radio>
        </RadioGroup>
      )}
      {mine ? (
        <>
          <p className="subtitle">
            {t(
              '文字存在本机。插画由本站服务器提供，只有登录后才能查看。',
              'Text is saved here. Private illustrations require sign-in to this site.',
            )}
          </p>
          <LegacyShelf ctx={ctx} books={legacyBooks} />
          {privateBooks.length ? (
            books(privateBooks, false)
          ) : (
            <div className="empty center">
              <BookOpen size={72} weight="duotone" />
              <h2>{t('本机还没有自制绘本', 'No creations on this device yet')}</h2>
              <Button variant="secondary" onClick={() => go('stories')}>
                {t('先读精选绘本', 'Read a featured story')}
              </Button>
            </div>
          )}
          <Button variant="link" className="serverLink" onClick={() => go('data')}>
            <Cloud />
            {t('管理服务器文件', 'Manage server files')}
          </Button>
        </>
      ) : (
        <>
          <div className="shelfIntro">
            <p>{t('切换中英朗读，读完再动手玩。', 'Read in two languages, then try a hands-on activity.')}</p>
            <AgePick ctx={ctx} />
          </div>
          {lead && <FeaturedRead ctx={ctx} book={lead} />}
          {books(recommended, true)}
          {(!age || age >= descriptions.sequence[0]) && (
            <div className="storySequence">
              <GuideCard row={sequences} ctx={ctx} slug="activities/sequence" />
            </div>
          )}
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
  if (publicBook && !edit) return <Reader key={publicBook.id} ctx={ctx} published book={publicBook} />
  if (!id) return <StoriesHome ctx={ctx} />
  if (owner.pending)
    return (
      <main className="sheet">
        <div className="skeleton loadingPanel">{t('正在读取……', 'Loading…')}</div>
      </main>
    )
  if (owner.session) {
    if (id === 'mine') return <StoriesHome ctx={ctx} mine />
    if (id === 'new' && live) return <NewStory ctx={ctx} />
    const saved = shelf().find((b) => b.id === id)
    if (saved && !currentBook(saved))
      return (
        <main className="sheet">
          <h1>{t('此书已移出书架', 'Book withdrawn')}</h1>
          <LegacyShelf ctx={ctx} books={[saved]} />
          <Button variant="secondary" onClick={() => go('stories', 'mine')}>
            {t('我的创作', 'My books')}
          </Button>
        </main>
      )
    if (saved)
      return !edit && approvedBook(saved) ? (
        <Reader key={saved.id} ctx={ctx} book={saved} />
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
      <Button variant="primary" onClick={() => go('stories')}>
        {t('回绘本馆', 'Browse stories')}
        <ArrowRight />
      </Button>
      {!owner.session && (
        <Button variant="link" onClick={() => owner.showLogin(true)}>
          {t('站长登录', 'Owner sign-in')}
        </Button>
      )}
    </main>
  )
}
