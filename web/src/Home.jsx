import React from 'react'
import { BookOpen, Play, ArrowRight, Compass, NotePencil, Sparkle } from '@phosphor-icons/react'
import { Picture, SubjectCards, AgePick } from './Commons'
import { fileBase } from './guide'
import { featured, title } from './catalog'

export function Home({ ctx }) {
  const { t, en, go, age, live } = ctx
  const starter = t('小种子，怎么醒来？', 'What wakes a seed?')
  const cover = fileBase + '/small/cover-' + (en ? 'en' : 'zh') + '.webp'
  return (
    <main className="landing">
      <section className="garden">
        <button
          className="gardenCover"
          onClick={() => go('stories', 'tree')}
          aria-label={t('打开绘本《团团的小树》', 'Read Tuantuan’s Little Tree')}
        >
          <Picture
            src={cover}
            width={448}
            height={520}
            alt={t('团团的小树', 'Tuantuan’s Little Tree')}
            className="bookArt"
            priority
          />
        </button>
        <div className="welcome">
          <p className="promise">
            {t('3–6 岁亲子共学 · 免费 · 无广告 · 免登录', 'Ages 3–6 · Free · No ads · No sign-up')}
          </p>
          <h1>{starter}</h1>
          <p className="storyLead">
            {t(
              '跟团团做个实验，看看水能帮种子什么忙。',
              'Try an experiment with Tuantuan. Can a seed sprout without water?',
            )}
          </p>
          <div className="welcomeActions">
            <button className="primary" onClick={() => go('today')}>
              <Play weight="fill" />
              {t('开始亲子课', 'Play a lesson')} <span>{t('约 5 分钟', '5 min')}</span>
            </button>
            <button className="secondary" onClick={() => ctx.listenBook('tree')}>
              <BookOpen />
              {t('听绘本', 'Read aloud')}
            </button>
          </div>
          <button className="forParents" onClick={() => go('plan')}>
            {live ? <Sparkle /> : <NotePencil />}
            {live
              ? t('用 AI 为孩子定制一节课', 'Create a lesson with AI')
              : t('家长选主题，定制一节课', 'Plan a lesson for your child')}{' '}
            <ArrowRight />
          </button>
        </div>
      </section>
      <section className="quickStart">
        <div className="sectionBar">
          <h2>{t('选一门，直接玩', 'Pick a subject')}</h2>
          <AgePick ctx={ctx} small />
        </div>
        <SubjectCards ctx={ctx} />
      </section>
      <section className="spotlight">
        <div className="sectionBar">
          <h2>{t('读完故事，再动手试试', 'From stories to experiments')}</h2>
          <button className="more" onClick={() => go('activities')}>
            {t('全部探索', 'All activities')}
            <ArrowRight />
          </button>
        </div>
        <div className="specials">
          {['mix', 'luna'].map((id) => {
            const item = featured.find((b) => b.id === id)
            return (
              <article key={id}>
                <button className="spotCover" onClick={() => go('stories', id)} aria-label={title(item, en)}>
                  <Picture src={item.cover} alt={title(item, en)} />
                </button>
                <div>
                  <span className="eyebrow">{t('双语绘本', 'Bilingual story')}</span>
                  <h3>{title(item, en)}</h3>
                  <button className="more" onClick={() => go('activities', item.lab)}>
                    <Compass />
                    {id === 'mix'
                      ? t('试试调颜色', 'Mix colors')
                      : t('看看月亮怎么变', 'Explore Moon phases')}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>
    </main>
  )
}
