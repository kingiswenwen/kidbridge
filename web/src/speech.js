import { teacherClip } from './teacherAudio.js'
// One active sound for the entire site. Do not let an old completion callback
// move the reader forward after a page turn, language change or manual stop.
import { words } from './materials.js'
const clips = new Set([
  ...words.map((w) => w.en),
  ...'red yellow blue green pink purple black white one two three four five six seven eight nine ten'.split(
    ' ',
  ),
])
// Fixed, reviewed recordings only. Never build a resource URL from family input.
const mandarin = new Map(
  words.flatMap((w) => [
    [w.zh, '/static/kb-voice/mandarin/word-' + w.en + '.mp3'],
    [w.meaning, '/static/kb-voice/mandarin/example-' + w.en + '.mp3'],
  ]),
)
const digits = 'zero one two three four five six seven eight nine ten'.split(' ')
export function clipFor(line, en) {
  if (!en)
    return /^([1-9]|10)$/.test(line)
      ? '/static/kb-voice/num-' + line + '.mp3'
      : mandarin.get(line) || teacherClip(line)
  const key = /^([1-9]|10)$/.test(line) ? digits[Number(line)] : line.trim().toLowerCase()
  return clips.has(key) ? '/static/kb-voice/' + key + '.mp3' : teacherClip(line, true)
}

// Play Mandarin example characters. A bare Latin letter can be pronounced as
// an English letter even when given to a Chinese browser voice.
export function phoneticClip(mode, key, index) {
  const slug = mode === 'tone' ? 'ma' + (index + 1) : key === 'ü' ? 'v' : key
  return '/static/kb-voice/han-' + slug + '.mp3'
}
export function createSpeaker(host) {
  const now = () => host.performance?.now?.() ?? Date.now()
  // Warm the voice list without moving speak() outside the user's tap.
  try {
    host.speechSynthesis?.getVoices?.()
  } catch {
    /* partial WebView */
  }
  let current
  // Reuse the same audio element during a read-aloud session so subsequent
  // pages keep the playback permission granted by the initial tap.
  let player
  let state = { status: 'idle' }
  const listeners = new Set()
  const publish = (value) => {
    state = value
    listeners.forEach((fn) => fn())
  }
  function release() {
    const old = current
    current = null
    if (!old) return
    clearTimeout(old.timer)
    if (old.audio) {
      old.audio.onerror = old.audio.onended = old.audio.onplaying = null
      old.audio.pause()
    }
    if (old.utterance) {
      old.utterance.onstart = old.utterance.onerror = old.utterance.onend = null
      try {
        host.speechSynthesis.cancel()
      } catch {
        /* Some webviews expose partial support. */
      }
    }
  }
  function stop() {
    release()
    if (state.status !== 'idle') publish({ status: 'idle' })
  }
  function speak(line, en, options = {}) {
    if (!line) return false
    release()
    const token = { line, en }
    current = token
    const change = (status) =>
      publish({
        line,
        en,
        status,
        ...(status === 'unavailable' && {
          reason: token.reason,
          retry: () => speak(line, en, { clip: options.clip, systemDefault: true }),
        }),
      })
    const timeout = (ms, fn) => {
      clearTimeout(token.timer)
      token.timer = setTimeout(fn, ms)
    }
    const finish = () => {
      if (current !== token) return
      // Some webviews report available voices and end the utterance immediately
      // without delivering audio. Never skip through the pages on such a signal.
      const shortest = Math.min(1500, Math.max(90, line.trim().length * (en ? 14 : 40)))
      if (token.utterance && now() - (token.started ?? token.requested) < shortest) {
        token.reason = 'silent'
        fail()
        return
      }
      clearTimeout(token.timer)
      current = null
      publish({ status: 'idle' })
      options.onEnd?.()
    }
    const fail = () => {
      if (current !== token) return
      release()
      change('unavailable')
      options.onError?.()
    }
    const playing = () => {
      if (current !== token) return
      token.started ??= now()
      change('playing')
      timeout(Math.max(12000, line.length * 850 + 8000), fail)
    }
    const synthesize = () => {
      if (current !== token || token.utterance) return
      if (token.audio) {
        token.audio.onerror = token.audio.onended = token.audio.onplaying = null
        token.audio.pause()
        token.audio = null
      }
      try {
        const synth = host.speechSynthesis
        if (!synth || !host.SpeechSynthesisUtterance) {
          fail()
          return
        }
        const voice = new host.SpeechSynthesisUtterance(line)
        token.utterance = voice
        token.requested = now()
        token.started = null
        voice.lang = en ? 'en-US' : 'zh-CN'
        // Prefer an installed matching voice. Mobile browsers may populate their list lazily.
        const choices = (synth.getVoices?.() || []).filter(
          (v) => v.lang.replace('_', '-').toLowerCase() === voice.lang.toLowerCase(),
        )
        // Some systems sort novelty voices first. Prefer an installed default,
        // then a familiar reading voice. Otherwise let the OS choose by locale.
        const local = choices.filter((v) => v.localService)
        const narrator =
          local.find((v) => v.default) ||
          local.find((v) =>
            /^(Samantha|Tingting|婷婷|Ava|Alex|Microsoft (?:Huihui|Zira))\b/iu.test(v.name || ''),
          ) ||
          (local.length === 1 ? local[0] : null)
        if (narrator && !options.systemDefault) voice.voice = narrator
        voice.rate = 0.88
        voice.onstart = playing
        voice.onerror = (event) => {
          token.reason = event?.error === 'not-allowed' ? 'blocked' : 'unavailable'
          fail()
        }
        voice.onend = finish
        timeout(5000, fail)
        if (synth.paused) synth.resume()
        synth.speak(voice)
      } catch {
        fail()
      }
    }
    change('starting')
    const source = options.clip || clipFor(line, en)
    if (source && host.Audio) {
      try {
        if (!player) player = new host.Audio(source)
        else player.src = source
        const audio = (token.audio = player)
        audio.setAttribute?.('playsinline', '')
        audio.muted = false
        audio.onplaying = playing
        audio.onended = finish
        audio.onerror = synthesize
        timeout(3500, synthesize)
        audio.play()?.catch((error) => {
          if (error?.name === 'NotAllowedError' && current === token && !token.utterance) {
            token.reason = 'blocked'
            fail()
          } else synthesize()
        })
      } catch {
        synthesize()
      }
    } else synthesize()
    return state.status !== 'unavailable'
  }
  return {
    speak,
    stop,
    snapshot: () => state,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}
const engine = createSpeaker(globalThis)
export const { speak, stop: stopSpeech, snapshot, subscribe } = engine
