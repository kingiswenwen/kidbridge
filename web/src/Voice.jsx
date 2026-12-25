import React, { useSyncExternalStore, useEffect } from 'react'
import { SpeakerHigh, SpeakerSlash, StopCircle, SpinnerGap } from '@phosphor-icons/react'
import { speak, stopSpeech, snapshot, subscribe } from './speech'

export function useSpeech() {
  return useSyncExternalStore(subscribe, snapshot)
}
export function Voice({
  line,
  en,
  t,
  auto = false,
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
    speak(line, en, { clip })
    return stopSpeech
  }, [line, en, auto, clip])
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

export function SpeechStatus({ t, reader = false }) {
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
  // The reader already has inline play, stop and recovery controls.
  if (status === 'idle' || reader) return null
  const fail = status === 'unavailable'
  return (
    <aside className={'soundStatus' + (fail ? ' failed' : '')}>
      <span role="status">
        {fail
          ? t('暂时无法朗读，请看文字和图片。', 'Audio unavailable. Follow the text and pictures.')
          : status === 'starting'
            ? t('准备朗读…', 'Preparing audio…')
            : t('正在朗读', 'Playing')}
      </span>
      <button onClick={stopSpeech}>{fail ? t('知道了', 'Dismiss') : t('停止', 'Stop')}</button>
    </aside>
  )
}
