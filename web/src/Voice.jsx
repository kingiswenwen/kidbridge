import React, { useSyncExternalStore, useEffect } from 'react'
import { SpeakerHigh, SpeakerSlash, StopCircle, SpinnerGap } from '@phosphor-icons/react'
import { speak, stopSpeech, snapshot, subscribe } from './speech'

export function useSpeech() {
  return useSyncExternalStore(subscribe, snapshot)
}
// A touch or navigation cancels the whole cue. Only a completed line can start the next one.
export function speakStep(line, en, prelude, clip) {
  if (!prelude) return speak(line, en, { clip })
  const next = () => speak(line, en, { clip })
  return speak(prelude, en, { onEnd: next, onError: next })
}
export function Voice({
  line,
  en,
  t,
  auto = false,
  prelude,
  label,
  compact = false,
  clip,
  className = 'secondary listen',
  onError,
}) {
  const speech = useSpeech()
  const same = speech.line === line && speech.en === en
  const playing = same && speech.status === 'playing'
  const loading = same && speech.status === 'starting'
  const failed = same && speech.status === 'unavailable'
  const active = loading || playing
  useEffect(() => {
    if (!auto) return
    speakStep(line, en, prelude, clip)
    return stopSpeech
  }, [line, en, auto, clip, prelude])
  const copy = loading
    ? t('准备中', 'Loading')
    : playing
      ? t('停止朗读', 'Stop')
      : failed
        ? t('再试一次', 'Retry')
        : label || t('朗读', 'Listen')
  const Icon = loading ? SpinnerGap : playing ? StopCircle : failed ? SpeakerSlash : SpeakerHigh
  return (
    <button
      type="button"
      className={className + ' voiceBtn'}
      aria-label={compact ? copy + ' · ' + line : undefined}
      aria-pressed={!!active}
      onClick={() => (active ? stopSpeech() : speak(line, en, { clip, onError }))}
    >
      <Icon weight="duotone" className={loading ? 'spinning' : ''} />
      {!compact && copy}
    </button>
  )
}

export function SpeechLifecycle() {
  const { status } = useSpeech()
  useEffect(() => {
    if (status !== 'unavailable') return
    const timeout = window.setTimeout(stopSpeech, 4800)
    return () => window.clearTimeout(timeout)
  }, [status])
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) stopSpeech()
    }
    window.addEventListener('pagehide', stopSpeech)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('pagehide', stopSpeech)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [])
  return null
}

// Keep controls within the page so a status message can never steal a child's tap.
export function SpeechNotice({ t, children = null, compact = false }) {
  const { status } = useSpeech()
  if (status === 'idle') return children
  if (status === 'unavailable') {
    const explanation = t(
      '暂时无法朗读，可以和大人看着图文一起读。',
      'Audio unavailable. Read the words together with a grown-up.',
    )
    return (
      <span className="speechInline failed" role="status" aria-label={explanation} title={explanation}>
        <SpeakerSlash />
        {compact ? t('一起读', 'Read together') : t('未能播放，请看文字', 'Read together for now')}
      </span>
    )
  }
  const title = status === 'starting' ? t('准备朗读', 'Loading') : t('正在朗读', 'Playing')
  return (
    <button
      className="speechInline"
      type="button"
      title={title}
      aria-label={title + ' · ' + t('停止', 'Stop')}
      onClick={stopSpeech}
    >
      <StopCircle weight="fill" />
      {!compact && title + ' · '}
      {t('停止', 'Stop')}
    </button>
  )
}
