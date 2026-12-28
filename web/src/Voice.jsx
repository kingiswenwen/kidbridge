import { Button, Toggle } from './Controls'
import React, { useSyncExternalStore, useEffect, useState, useRef } from 'react'
import { SpeakerHigh, SpeakerSlash, StopCircle, SpinnerGap } from '@phosphor-icons/react'
import { words } from './materials'
import {
  speak,
  stopSpeech,
  snapshot,
  subscribe,
  clipFor,
  unlockSpeech,
  warmVoices,
  preparePreview,
} from './speech'

// Trial narration is opt-in per tap. Never persist it across reopen, reset
// or a change of activity. Ordinary lessons keep their guided narration.
export const ManualNarration = React.createContext(false)
export function useLessonFeedback() {
  return React.useContext(ManualNarration) ? stopSpeech : speak
}

export function useSpeech() {
  return useSyncExternalStore(subscribe, snapshot)
}
// A touch or navigation cancels the whole cue. Only a completed line can start the next one.
export function speakStep(line, en, prelude, clip, control) {
  if (!prelude) return speak(line, en, { clip, control })
  const next = () => speak(line, en, { clip, control })
  return speak(prelude, en, { onEnd: next, onError: next })
}
// Keep feedback visible even if a short recording ends between taps.
export function tapMessage(t, status = snapshot().status) {
  const detail =
    status === 'starting'
      ? t('已收到朗读请求，连点不会重复播放。', 'Preparing audio. Extra taps won’t queue a replay.')
      : status === 'playing'
        ? t('正在朗读，连点不会重复播放。', 'Already reading. Extra taps won’t queue a replay.')
        : status === 'paused'
          ? t('已暂停，点“继续朗读”即可。', 'Paused. Tap Resume to continue.')
          : t('请勿连点，本次不会重复播放。', 'Repeated tap ignored. No replay queued.')
  window.dispatchEvent(new CustomEvent('kb-read-tap', { detail }))
}
export function useReadTap(t) {
  const last = useRef({})
  return (key) => {
    const now = performance.now()
    const rapid = last.current.key === key && now - last.current.at < 850
    last.current = { key, at: now }
    const state = snapshot()
    if (!rapid || state.status === 'unavailable') return false
    tapMessage(t)
    return true
  }
}
export function Voice({
  line,
  en,
  t,
  auto = false,
  preview = false,
  controlId,
  prelude,
  label,
  compact = false,
  clip,
  className = 'secondary listen',
  onError,
}) {
  const speech = useSpeech()
  const manual = React.useContext(ManualNarration)
  const generated = React.useId()
  const control = controlId ?? generated
  const same = speech.line === line && speech.en === en && (!speech.control || speech.control === control)
  const playing = same && speech.status === 'playing'
  const loading = same && speech.status === 'starting'
  const failed = same && speech.status === 'unavailable'
  const active = loading || playing
  const repeated = useReadTap(t)
  function tap() {
    if (preview && loading && speech.retrying) return stopSpeech()
    if (repeated(line)) return
    if (active) stopSpeech()
    else if (failed) speech.retry()
    else speak(line, en, { clip, onError, control, preview })
  }
  useEffect(() => {
    if (preview) preparePreview(line, en, clip)
    if (auto && !manual) speakStep(line, en, prelude, clip, control)
    return () => {
      if ((auto && !manual) || snapshot().control === control) stopSpeech()
    }
  }, [line, en, auto, clip, prelude, manual, control, preview])
  const copy =
    loading && preview
      ? t('取消朗读', 'Cancel')
      : loading
        ? speech.method === 'local'
          ? t('正在合成语音', 'Preparing local speech')
          : t('准备中', 'Loading')
        : playing
          ? t('停止朗读', 'Stop')
          : failed
            ? speech.reason === 'blocked'
              ? t('点按播放', 'Tap to play')
              : t('再试一次', 'Retry')
            : label || t('朗读', 'Listen')
  const Icon = loading ? SpinnerGap : playing ? StopCircle : failed ? SpeakerSlash : SpeakerHigh
  const button = (
    <Toggle
      aria-busy={loading || undefined}
      type="button"
      className={className + ' voiceBtn' + (compact ? ' compactVoice' : '')}
      aria-label={compact ? copy + ' · ' + line : undefined}
      pressed={!!active}
      onClick={tap}
    >
      <Icon weight="duotone" className={loading ? 'spinning' : ''} />
      {!compact && copy}
    </Toggle>
  )
  if (!preview) return button
  const message = loading
    ? speech.retrying
      ? t('朗读未能启动，正在自动重试一次……', 'Audio didn’t start. Retrying once…')
      : speech.method === 'local'
        ? t(
            '正在准备朗读，首次加载语音包可能需要几秒……',
            'Preparing audio. The first voice download may take a few seconds…',
          )
        : t('正在加载朗读音频……', 'Loading audio…')
    : failed
      ? speech.reason === 'blocked'
        ? t('浏览器暂时阻止了朗读，请点按播放。', 'Playback was blocked. Tap to play.')
        : speech.retried
          ? t(
              '自动重试后仍无法朗读。请检查网络和声音设置。',
              'Audio is still unavailable after one retry. Check your connection and sound settings.',
            )
          : t('朗读中断了，请点“再试一次”重新播放。', 'Audio was interrupted. Tap Retry to play again.')
      : ''
  return (
    <>
      {button}
      <p className="previewAudioStatus" role="status" aria-live="polite">
        {message}
      </p>
    </>
  )
}

export function SpeechLifecycle() {
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let timer
    const clear = () => {
      clearTimeout(timer)
      setNotice('')
    }
    const show = ({ detail }) => {
      clearTimeout(timer)
      setNotice(detail)
      timer = setTimeout(clear, 2200)
    }
    window.addEventListener('kb-read-tap', show)
    window.addEventListener('hashchange', clear)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('kb-read-tap', show)
      window.removeEventListener('hashchange', clear)
    }
  }, [])
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) stopSpeech()
    }
    const gestures = ['touchend', 'click', 'keydown']
    for (const type of gestures) document.addEventListener(type, unlockSpeech, true)
    document.addEventListener('WeixinJSBridgeReady', unlockSpeech)
    window.addEventListener('pageshow', warmVoices)
    window.addEventListener('pagehide', stopSpeech)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      for (const type of gestures) document.removeEventListener(type, unlockSpeech, true)
      document.removeEventListener('WeixinJSBridgeReady', unlockSpeech)
      window.removeEventListener('pageshow', warmVoices)
      window.removeEventListener('pagehide', stopSpeech)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [])
  return notice ? (
    <div className="readTapNotice" role="status">
      {notice}
    </div>
  ) : null
}

export function failureReason(reason, t) {
  if (reason === 'silent') return t('设备语音提前结束，未能读完。', 'The device voice ended too soon.')
  if (reason === 'blocked') return t('浏览器阻止了播放，请点按重试。', 'Playback blocked. Tap to retry.')
  return t(
    '暂时无法朗读，可以和大人看着图文一起读。',
    'Audio unavailable. Read the words together with a grown-up.',
  )
}

// These are isolated recorded cues, never a synthesized substitute for a story.
export function LessonAudioClue({ task, t, en }) {
  const { status, reason } = useSpeech()
  if (status !== 'unavailable') return null
  const item = words.find((word) => word.en === task?.object)
  const parts =
    task?.lab === 'share' && item
      ? [String(task.target), en ? item.en : item.zh, String(task.shares || 2)]
      : []
  function play(index) {
    speak(parts[index], en, {
      onEnd: () => {
        if (index + 1 < parts.length) play(index + 1)
      },
    })
  }
  return (
    <div className="audioClue" role="status">
      {failureReason(reason, t)}
      {parts.length > 0 && parts.every((part) => clipFor(part, en)) && (
        <Button variant="link" onClick={() => play(0)}>
          {t('听录音线索 · 总数、物品、人数', 'Hear clues · total, item, friends')}
        </Button>
      )}
    </div>
  )
}

// Keep controls within the page so a status message can never steal a child's tap.
export function SpeechNotice({ t, children = null, compact = false }) {
  const { status, line, retry, reason, control } = useSpeech()
  // The inline player already owns this line. Reserve the header control
  // for standalone cues, e.g. feedback without a matching playback button.
  if (status === 'idle' || control) return children
  if (status === 'unavailable') {
    const explanation = failureReason(reason, t)
    if (compact)
      return (
        <Button
          type="button"
          className="speechInline failed"
          onClick={retry}
          title={explanation}
          aria-label={t('重试朗读', 'Retry audio') + ' · ' + line}
        >
          <SpeakerSlash />
          {t('重试', 'Retry')}
        </Button>
      )
    return (
      <span className="speechInline failed" role="status" aria-label={explanation} title={explanation}>
        <SpeakerSlash />
        <Button type="button" onClick={retry}>
          {t('重试朗读', 'Retry audio')}
        </Button>
        <span lang={/[一-龥]/.test(line) ? 'zh-CN' : 'en'}>{line}</span>
      </span>
    )
  }
  const title = status === 'starting' ? t('准备朗读', 'Loading') : t('正在朗读', 'Playing')
  return (
    <Button
      className="speechInline"
      type="button"
      title={title}
      aria-label={title + ' · ' + t('停止', 'Stop')}
      onClick={stopSpeech}
    >
      <StopCircle weight="fill" />
      {!compact && title + ' · '}
      {t('停止', 'Stop')}
    </Button>
  )
}
