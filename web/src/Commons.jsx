import { Button, Radio, RadioGroup, Toggle } from './Controls'
import { thumbnail, displaySource } from './artPreviews'
import { useDecodedImage } from './imageCache'
import React, { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  BookmarkSimple,
  CaretRight,
  Clock,
  ImageBroken,
  WarningCircle,
  BookOpen,
  Sparkle,
  X,
} from '@phosphor-icons/react'
import { activityCount, ageHint, lengthLabel, showAge, spot } from './guide'
import { subjects, catalogs, slides } from './materials'
import { subjectIntro } from './guide'

// A tiny rendition travels with the app, so the first paint and a failed
// full-size download both show the actual icon rather than a broken glyph.
function InlineFirst({ src, mini, priority, className, width, height, alt, ...props }) {
  const [full] = useDecodedImage(src, priority)
  // A src change rejects pending decode() calls on the old DOM image.
  // Replace the node only after the full-size blob has decoded.
  return (
    <img
      key={full || 'preview'}
      {...props}
      width={width}
      height={height}
      className={className + ' artReady'}
      alt={alt}
      data-preview={full ? undefined : 'inline'}
      src={full || mini}
    />
  )
}
// Explicit dimensions keep the text in place on slow connections.
export function Picture({
  src,
  alt = '',
  priority = false,
  className = '',
  width = 400,
  height = 400,
  ...props
}) {
  const mini = thumbnail(src) || thumbnail(displaySource(src))
  src = displaySource(src)
  if (mini)
    return <InlineFirst key={src} {...{ src, mini, priority, className, width, height, alt }} {...props} />
  return <PictureSource key={src} {...{ src, alt, priority, className, width, height }} {...props} />
}
function PictureSource({ src, alt, priority, className, width, height, ...props }) {
  const [loaded, setLoaded] = useState('')
  const [failed, setFailed] = useState('')
  const [retry, again] = useState(0)
  useEffect(() => {
    if (!failed || !src?.startsWith('/static/')) return
    const reconnect = () => {
      setFailed('')
      again((v) => v + 1)
    }
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [failed, src])
  if (!src || failed === src)
    return (
      <span
        role="img"
        aria-label={alt || (document.documentElement.lang === 'en' ? 'Image unavailable' : '图片暂不可用')}
        className={'artFallback ' + className}
      >
        <ImageBroken />
        <span>
          {alt || (document.documentElement.lang.startsWith('en') ? 'Image unavailable' : '图片暂不可用')}
        </span>
      </span>
    )
  return (
    <img
      key={src + ':' + retry}
      src={
        retry && src.startsWith('/static/') ? src + (src.includes('?') ? '&' : '?') + 'retry=' + retry : src
      }
      alt={alt}
      width={width}
      height={height}
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      className={className + (loaded === src ? ' artReady' : ' artWaiting')}
      onLoad={() => setLoaded(src)}
      onError={() => {
        if (retry < 2) again(retry + 1)
        else setFailed(src)
      }}
      {...props}
    />
  )
}
export function Dialog({ title, close, t, children, className = '', busy = false }) {
  const node = useRef(null)
  useEffect(() => {
    const dialog = node.current
    const trigger = document.activeElement
    dialog.showModal()
    const first = dialog.querySelector('[data-first]')
    if (first) first.focus({ preventScroll: true })
    return () => {
      dialog.close()
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      className={className}
      ref={node}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      aria-label={title}
    >
      <div className="spread dialogTop">
        <h2>{title}</h2>
        <Button type="button" variant="ico" disabled={busy} aria-label={t('关闭', 'Close')} onClick={close}>
          <X />
        </Button>
      </div>
      {children}
    </dialog>
  )
}
export function Confirm({ ctx, title, close, message, confirm, label }) {
  const { t } = ctx
  return (
    <Dialog title={title} close={close} t={t}>
      <p>{message}</p>
      <div className="actions confirmActions">
        <Button variant="secondary" data-first onClick={close}>
          {t('取消', 'Cancel')}
        </Button>
        <Button variant="primary" className="danger" onClick={confirm}>
          {label || t('删除', 'Delete')}
        </Button>
      </div>
    </Dialog>
  )
}
export function ErrorNote({ children }) {
  return children ? (
    <p className="trouble" role="alert">
      <WarningCircle weight="fill" />
      <span>{children}</span>
    </p>
  ) : null
}
export function AgeNotice({ ctx }) {
  const { t, age, en, previousAge } = ctx
  return (
    <div className="ageNotice">
      <span role="status">
        {showAge(age, en)}
        {previousAge !== null
          ? t(' · 已同步到首页和全站', ' · Synced site-wide, including Home.')
          : t(' · 更改会同步到首页和全站', ' · Applies site-wide, including Home.')}
      </span>
      {previousAge !== null && (
        <Button
          type="button"
          variant="link"
          className="undoAge"
          onClick={() => ctx.setAge(previousAge, true)}
        >
          {t('撤销', 'Undo')}
        </Button>
      )}
      <span className="ageRule">
        {age
          ? t(
              '显示建议年龄包含 ' + age + ' 岁的内容，例如 3–7 岁。',
              'Shows ranges that include age ' + age + ', such as ages 3–7.',
            )
          : t(
              '显示所有年龄段的活动和绘本。卡片标注建议年龄范围。',
              'No age filter. Each card shows the recommended age range.',
            )}
      </span>
    </div>
  )
}
export function AgePick({ ctx, small = false }) {
  const { t, en, age, setAge } = ctx
  return (
    <div className="ageControl">
      <RadioGroup
        className={'ages' + (small ? ' smallAges' : '')}
        aria-label={t('适合年龄', 'Suggested age')}
      >
        {[0, 3, 4, 5, 6, 7].map((year) => (
          <Radio key={year} checked={age === year} onClick={() => setAge(year)}>
            {showAge(year, en)}
          </Radio>
        ))}
      </RadioGroup>
      <AgeNotice ctx={ctx} />
    </div>
  )
}
export function Back({ ctx, label, to = 'home' }) {
  return (
    <Button className="back" onClick={() => ctx.go(...to.split('/'))}>
      <ArrowLeft />
      {label || ctx.t('返回首页', 'Home')}
    </Button>
  )
}
export function Favorite({ ctx, slug, name }) {
  const active = ctx.favorites.includes(slug)
  const label = active ? ctx.t('取消收藏', 'Unsave') : ctx.t('收藏', 'Save')
  return (
    <Toggle
      className="bookmark"
      title={label}
      aria-label={label + ' · ' + name}
      pressed={active}
      onClick={() => ctx.toggleFavorite(slug)}
    >
      <BookmarkSimple weight={active ? 'fill' : 'regular'} />
    </Toggle>
  )
}
export function Meta({ en, min, minutes }) {
  return (
    <span className="activityMeta">
      {ageHint(min, en)}
      <span>·</span>
      <Clock />
      {lengthLabel(minutes, en)}
    </span>
  )
}
export function SubjectCards({ ctx }) {
  const { t, go } = ctx
  return (
    <div className="subjectCards">
      {[...subjects, ['activities', '科学', 'Science', 6]].map(([slug, zh, en, num]) => (
        <Button key={slug} className={'subjectCard ' + slug} onClick={() => go(slug)}>
          <Picture src={spot(num)} width={224} height={224} priority />
          <span>
            <strong>{t(zh, en)}</strong>
            <small className="ageCount">
              {activityCount(slug === 'activities' ? slides : catalogs[slug], ctx.age, ctx.en)}
            </small>
            <small>
              {slug === 'math' && !ctx.en ? (
                <>
                  点数、比较、<b className="keepWord">分一分</b>
                </>
              ) : (
                t(...subjectIntro[slug])
              )}
            </small>
          </span>
          <CaretRight />
        </Button>
      ))}
    </div>
  )
}
export function CreationLinks({ ctx, at }) {
  const { t, go, live } = ctx
  if (!live) return null
  return (
    <RadioGroup className="creatorTabs" aria-label={t('AI 创作', 'AI Studio')}>
      <Radio checked={at === 'plan'} onClick={() => go('plan')}>
        <Sparkle />
        {ctx.noLessons ? t('本机模板', 'Local templates') : t('AI 备课', 'AI lessons')}
      </Radio>
      <Radio checked={at === 'stories'} onClick={() => go('stories', ctx.noStories ? 'mine' : 'new')}>
        <BookOpen />
        {ctx.noStories ? t('我的绘本', 'My books') : t('AI 绘本', 'AI stories')}
      </Radio>
    </RadioGroup>
  )
}
