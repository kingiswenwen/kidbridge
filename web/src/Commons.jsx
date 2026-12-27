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
import { ageHint, lengthLabel, showAge, spot } from './guide'
import { subjects } from './materials'
import { subjectIntro } from './guide'

// A tiny rendition travels with the app, so the first paint and a failed
// full-size download both show the actual icon rather than a broken glyph.
const inline = import.meta.glob('./inline-art/*.webp', { eager: true, query: '?inline', import: 'default' })
function InlineFirst({ src, mini, priority, className, width, height, alt, ...props }) {
  const [full, show] = useState(false)
  useEffect(() => {
    let active = true
    const img = new Image()
    img.fetchPriority = priority ? 'high' : 'auto'
    img.onload = () => {
      if (active) show(true)
    }
    img.src = src
    return () => {
      active = false
      img.onload = null
    }
  }, [src, priority])
  return (
    <img
      {...props}
      width={width}
      height={height}
      className={className + ' artReady'}
      alt={alt}
      src={full ? src : mini}
      onError={() => show(false)}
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
  const mini =
    src?.startsWith('/static/kb2-art/') &&
    inline['./inline-art/' + src.slice('/static/kb2-art/'.length).replace('/', '-')]
  if (mini)
    return <InlineFirst key={src} {...{ src, mini, priority, className, width, height, alt }} {...props} />
  return <PictureSource key={src} {...{ src, alt, priority, className, width, height }} {...props} />
}
function PictureSource({ src, alt, priority, className, width, height, ...props }) {
  const [loaded, setLoaded] = useState('')
  const [failed, setFailed] = useState('')
  const [retry, again] = useState(0)
  if (!src || failed === src)
    return (
      <span
        role="img"
        aria-label={alt || (document.documentElement.lang === 'en' ? 'Image unavailable' : '图片暂不可用')}
        className={'artFallback ' + className}
      >
        <ImageBroken />
        <span>{alt}</span>
      </span>
    )
  return (
    <img
      key={src + ':' + retry}
      src={src}
      alt={alt}
      width={width}
      height={height}
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      className={className + (loaded === src ? ' artReady' : ' artWaiting')}
      onLoad={() => setLoaded(src)}
      onError={() => {
        if (!retry) again(1)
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
        <button type="button" className="ico" disabled={busy} aria-label={t('关闭', 'Close')} onClick={close}>
          <X />
        </button>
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
        <button className="secondary" data-first onClick={close}>
          {t('取消', 'Cancel')}
        </button>
        <button className="primary danger" onClick={confirm}>
          {label || t('删除', 'Delete')}
        </button>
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
export function AgePick({ ctx, small = false }) {
  const { t, en, age, setAge } = ctx
  return (
    <div
      className={'ages' + (small ? ' smallAges' : '')}
      role="group"
      aria-label={t('适合年龄', 'Suggested age')}
    >
      {[0, 3, 4, 5, 6].map((year) => (
        <button key={year} aria-pressed={age === year} onClick={() => setAge(year)}>
          {showAge(year, en)}
        </button>
      ))}
    </div>
  )
}
export function Back({ ctx, label, to = 'home' }) {
  return (
    <button className="back" onClick={() => ctx.go(...to.split('/'))}>
      <ArrowLeft />
      {label || ctx.t('返回首页', 'Home')}
    </button>
  )
}
export function Favorite({ ctx, slug, name }) {
  const active = ctx.favorites.includes(slug)
  const label = active ? ctx.t('取消收藏', 'Unsave') : ctx.t('收藏', 'Save')
  return (
    <button
      className="bookmark"
      title={label}
      aria-label={label + ' · ' + name}
      aria-pressed={active}
      onClick={() => ctx.toggleFavorite(slug)}
    >
      <BookmarkSimple weight={active ? 'fill' : 'regular'} />
    </button>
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
      {subjects.map(([slug, zh, en, num]) => (
        <button key={slug} className={'subjectCard ' + slug} onClick={() => go(slug)}>
          <Picture src={spot(num)} width={224} height={224} priority />
          <span>
            <strong>{t(zh, en)}</strong>
            <small>{t(...subjectIntro[slug])}</small>
          </span>
          <CaretRight />
        </button>
      ))}
    </div>
  )
}
export function CreationLinks({ ctx, at }) {
  const { t, go, live } = ctx
  if (!live) return null
  return (
    <div className="creatorTabs" role="group" aria-label={t('AI 创作', 'AI Studio')}>
      <button aria-pressed={at === 'plan'} onClick={() => go('plan')}>
        <Sparkle />
        {t('AI 备课', 'AI lessons')}
      </button>
      <button aria-pressed={at === 'stories'} onClick={() => go('stories', 'new')}>
        <BookOpen />
        {t('AI 绘本', 'AI stories')}
      </button>
    </div>
  )
}
