import { Button, Radio, RadioGroup, TextField } from './Controls'
import { courseProgress, progressKey } from './courseProgress'
import { lessonAgeLabel } from './lessonAge'
import { teachingLanguage } from './topicSubjects'
import { LegacyShelf } from './LegacyShelf'
import { LessonCover } from './LessonCover'
import { isLocal } from './contentPolicy'
import { currentBook } from './library'
import { recent, activityName, clearRecent } from './activityLog'
import { discussionArt, discussionInventory } from './discussions'
import React, { useState } from 'react'
import { BookOpen, ArrowRight, NotePencil, Trash } from '@phosphor-icons/react'
import { LessonArt } from './Play'
import { Picture, Confirm, Dialog, ErrorNote } from './Commons'
import { shelf, writeBook } from './library'
import { gameList, GuideCard } from './GuideCards'
import { featured, title } from './catalog'
import { topics, titleOf, lessonCard, image } from './lessons'
import { spot } from './guide'
import { StoryCard } from './StoryCard'
import { DelayedStatus } from './routeLoading'

export function Library({ ctx, id, since }) {
  const { t, go, books, en, owner } = ctx
  function resume(b, trial) {
    const progress = courseProgress(progressKey(b, ctx.learning.index, trial))
    const page = progress?.page
    if (page === 4 && trial) return t('家长操作回顾', 'Parent summary')
    if (page === 4)
      return progress.completed?.includes('test')
        ? t('上课完成 · 查看回顾', 'Review child lesson')
        : t('查看上课回顾', 'Review child session')
    if (page) return trial ? t('继续核对', 'Continue checking') : t('继续上课', 'Resume child lesson')
    return trial ? t('家长先做一遍', 'Check the activities') : t('开始上课', 'Start lesson')
  }
  const [remove, request] = useState(null)
  const [error, show] = useState('')
  const [editing, rename] = useState(null)
  const [name, set] = useState('')
  const [history, updateHistory] = useState(recent)
  const stored = owner.session ? shelf() : []
  const privateBooks = stored.filter(currentBook)
  const legacyBooks = stored.filter((b) => !currentBook(b))
  const favorites = ctx.favorites
  const sections = [
    ['all', t('全部', 'All')],
    ['lessons', t('课程', 'Lessons')],
    ...(owner.session ? [['books', t('我的绘本', 'My books')]] : []),
    ['saved', t('收藏', 'Saved')],
  ]
  const page = sections.some((x) => x[0] === id) ? id : 'all'
  const has = (key) => page === key || page === 'all'
  const hasLessons = has('lessons') && books.length > 0
  const hasStories = has('books') && privateBooks.length > 0
  const likedStories = featured.filter((b) => favorites.includes('stories/' + b.id))
  const savedGames = gameList.filter((g) => favorites.includes(g.slug))
  const hasFav = has('saved') && (likedStories.length || savedGames.length)
  function save(e) {
    e.preventDefault()
    if (!name.trim()) return
    const value = { ...editing.item, localTitle: name.trim() }
    try {
      if (editing.book) {
        if (!writeBook(value)) throw Error('missing')
      } else if (!ctx.storeLesson(value)) return
      rename(null)
    } catch {
      show(t('未能保存名称，请检查本机存储。', 'Could not save the name. Check browser storage.'))
    }
  }
  const edit = (item, book = false) => {
    set(item.localTitle || (book ? title(item, en) : titleOf(item)))
    rename({ item, book })
  }
  return (
    <main className="sheet library">
      <div className="sectionBar">
        <h1>{t('我的内容', 'My content')}</h1>
        <Button variant="secondary" onClick={() => go('plan')}>
          <NotePencil />
          {t('备一节课', 'Plan a lesson')}
        </Button>
      </div>
      <Button variant="link" onClick={() => go('family')}>
        {t('学习档案与练习建议', 'Learning profiles and recommendations')} <ArrowRight />
      </Button>
      <p className="note storageNote">
        {t(
          '默认存本机。可在学习档案连接另一台设备，续上最近一节已审核家庭 AI 课。',
          'Saved locally by default. Link devices in Profiles to resume your last approved family AI lesson.',
        )}{' '}
        <Button variant="link" onClick={() => go('data')}>
          {t('管理数据', 'Manage data')}
        </Button>
      </p>
      {!owner.session && !owner.pending && !owner.unreachable && ctx.aiCapable && (
        <p className="libraryAccess">
          {t(
            '站长的私有课程和绘本需在原浏览器登录查看。',
            'Private lessons and books require owner sign-in in the original browser.',
          )}{' '}
          <Button variant="link" onClick={() => owner.showLogin(true)}>
            {t('站长登录', 'Owner sign-in')}
          </Button>
        </p>
      )}
      <details className="pageQuestion">
        <summary>
          {t('学习记录 · 最近打开', 'Learning history · Recently opened')} ({history.length})
        </summary>
        <p>
          {t(
            '仅本机保留最近 12 项公开练习、实验和绘本，不保存作答。',
            'This browser keeps the last 12 public activities and books. Answers stay private and unsaved.',
          )}
        </p>
        {history.map(({ route, time }) => (
          <div key={route}>
            <Button variant="link" onClick={() => go(...route.split('/'))}>
              {activityName(route, t)}
            </Button>{' '}
            · {new Date(time).toLocaleDateString(en ? 'en-US' : 'zh-CN')}
          </div>
        ))}
        {!!history.length && (
          <Button
            variant="secondary"
            onClick={() => {
              try {
                clearRecent()
                updateHistory([])
              } catch {
                show(t('无法清除记录', 'Cannot clear history'))
              }
            }}
          >
            {t('清除学习记录', 'Clear learning history')}
          </Button>
        )}
      </details>
      <RadioGroup className="chips" aria-label={t('筛选内容', 'Content filters')}>
        {sections.map(([key, label]) => (
          <Radio key={key} checked={page === key} onClick={() => go('library', key)}>
            {label}
          </Radio>
        ))}
      </RadioGroup>
      <LegacyShelf
        ctx={ctx}
        lessons={has('lessons') ? ctx.legacyLessons : []}
        books={has('books') ? legacyBooks : []}
      />
      <ErrorNote>{error}</ErrorNote>
      {owner.pending && page !== 'saved' && !hasLessons && !hasFav ? (
        <DelayedStatus since={since}>
          <div role="status" className="skeleton loadingPanel">
            {t('我的内容加载中……', 'Loading saved content…')}
          </div>
        </DelayedStatus>
      ) : !hasLessons && !hasStories && !hasFav ? (
        <div className="center empty">
          <Picture src={spot(8)} className="newArt" priority />
          <h2>
            {owner.unreachable && !owner.session && page !== 'saved'
              ? t('连接后可查看私有作品', 'Reconnect to see private work')
              : page === 'books'
                ? t('还没有自制绘本', 'No books created yet')
                : page === 'lessons'
                  ? t('还没有保存课程', 'No saved lessons')
                  : page === 'saved'
                    ? t('还没有收藏', 'No favorites yet')
                    : t('暂无新版作品', 'No current drafts')}
          </h2>
          <p>
            {owner.unreachable && !owner.session && page !== 'saved'
              ? t('等候时可以先看精选绘本或做练习。', 'You can still open a featured book or play a game.')
              : page === 'lessons'
                ? t(
                    '用本机模板准备一节课，随时回来查看。',
                    'Start with a local template and try your lesson here.',
                  )
                : t(
                    '喜欢的绘本、练习和实验，都可以点书签收藏。',
                    'Tap the bookmark on a story, game or experiment to save it here.',
                  )}
          </p>
          <div className="actions">
            <Button variant="primary" onClick={() => go(page === 'lessons' ? 'plan' : 'activities')}>
              {page === 'lessons'
                ? t('选择本机模板', 'Choose a local template')
                : t('体验精选样课', 'Try a featured lesson')}
              <ArrowRight />
            </Button>
            <Button variant="secondary" onClick={() => go('stories')}>
              {t('选绘本', 'Choose a story')}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {hasLessons && (
            <section>
              <h2>{t('我的课', 'My lessons')}</h2>
              {books.map((b) => {
                const card = lessonCard(b, en)
                return (
                  <article className="lessonItem" key={b.id}>
                    {b.cover ? (
                      <LessonCover lang={en} book={{ ...b, title: card.title, localTitle: null }} compact />
                    ) : b.tasks || discussionInventory(b) ? (
                      <LessonArt b={b} />
                    ) : (
                      <Picture
                        src={b.topic || b.custom ? discussionArt(b) : image(topics[b.index].image)}
                        alt=""
                      />
                    )}
                    <div>
                      <h3>{card.title}</h3>
                      <p>{card.description}</p>
                      <small>
                        {b.origin === 'adaptive'
                          ? t('本机智能组课', 'On-device lesson')
                          : !isLocal(b)
                            ? t('AI 生成', 'AI generated')
                            : t('本机模板 · 无 AI', 'Local template · No AI')}{' '}
                        ·{' '}
                        {b.origin !== 'adaptive' &&
                          !isLocal(b) &&
                          (b.generationId
                            ? '#' +
                              b.generationId.slice(0, 8) +
                              ' · ' +
                              new Date(b.createdAt).toLocaleString(en ? 'en-GB' : 'zh-CN', {
                                timeZone: 'Asia/Shanghai',
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: false,
                              }) +
                              ' · '
                            : t('历史作品 · ', 'Earlier work · '))}
                        {b.ready ? t('已审核', 'Approved') : t('草稿', 'Draft')} ·{' '}
                        {teachingLanguage(b)
                          ? t('授课语言为英语', 'Taught in English')
                          : t('授课语言为中文', 'Taught in Mandarin')}{' '}
                        · {lessonAgeLabel(b, en)}
                      </small>
                      <div className="actions">
                        <Button variant="primary" onClick={() => go('trial', b.id)}>
                          {resume(b, true)}
                          <ArrowRight />
                        </Button>
                        <Button variant="secondary" onClick={() => go(b.ready ? 'play' : 'outline', b.id)}>
                          {b.ready ? resume(b, false) : t('继续编辑', 'Edit draft')}
                          <ArrowRight />
                        </Button>
                        {b.ready && !b.index && !b.topic && !b.custom && !b.tasks && (
                          <Button variant="secondary" onClick={() => go('stories', 'tree')}>
                            <BookOpen />
                            {t('只听故事', 'Story only')}
                          </Button>
                        )}
                        <Button variant="link" onClick={() => ctx.planAgain(b)}>
                          {t('改编', 'Remix')}
                        </Button>
                        <Button variant="link" onClick={() => edit(b)}>
                          {t('改名', 'Rename')}
                        </Button>
                      </div>
                    </div>
                    <Button
                      variant="ico"
                      aria-label={t('删除课程', 'Delete lesson') + ' · ' + card.title}
                      onClick={() => request(b)}
                    >
                      <Trash />
                    </Button>
                  </article>
                )
              })}
            </section>
          )}
          {hasStories && (
            <section>
              <h2>{t('我的绘本', 'My books')}</h2>
              <div className="storyShelf">
                {privateBooks.map((b) => (
                  <StoryCard key={b.id} book={b} ctx={ctx} edit={() => edit(b, true)} />
                ))}
              </div>
              <Button variant="link" onClick={() => go('stories', 'mine')}>
                {t('管理自制绘本', 'Manage creations')}
                <ArrowRight />
              </Button>
            </section>
          )}
          {!!hasFav && (
            <section>
              <h2>{t('我的收藏', 'Saved favorites')}</h2>
              {likedStories.length > 0 && (
                <div className="storyShelf">
                  {likedStories.map((b) => (
                    <StoryCard key={b.id} ctx={ctx} book={b} published />
                  ))}
                </div>
              )}
              {savedGames.length > 0 && (
                <div className="shelves">
                  {savedGames.map((g) => (
                    <GuideCard key={g.slug} {...g} ctx={ctx} />
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
      {remove && (
        <Confirm
          title={t('从本机删除这节课？', 'Remove this lesson?')}
          message={titleOf(remove)}
          close={() => request(null)}
          ctx={ctx}
          confirm={() => {
            ctx.drop(remove)
            request(null)
          }}
        />
      )}
      {editing && (
        <Dialog t={t} title={t('修改本机名称', 'Rename on this device')} close={() => rename(null)}>
          <form onSubmit={save}>
            <label>
              {t('作品名称', 'Title')}
              <TextField
                data-first
                required
                maxLength={60}
                value={name}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <Button type="submit" disabled={!name.trim()} variant="primary" className="wide">
              {t('保存', 'Save')}
            </Button>
          </form>
        </Dialog>
      )}
    </main>
  )
}
