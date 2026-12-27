import { localVoice, wave } from './localVoice.js'
import { lessonClip } from './lessonClips.js'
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
      : mandarin.get(line) || teacherClip(line) || lessonClip(line, false)
  const key = /^([1-9]|10)$/.test(line) ? digits[Number(line)] : line.trim().toLowerCase()
  return clips.has(key)
    ? '/static/kb-voice/' + key + '.mp3'
    : teacherClip(line, true) || lessonClip(line, true)
}

// Play Mandarin example characters. A bare Latin letter can be pronounced as
// an English letter even when given to a Chinese browser voice.
export function phoneticClip(mode, key, index) {
  const slug = mode === 'tone' ? 'ma' + (index + 1) : key === 'ü' ? 'v' : key
  return '/static/kb-voice/han-' + slug + '.mp3'
}
export function createSpeaker(host) {
  const now = () => host.performance?.now?.() ?? Date.now()
  const local = localVoice(host)
  const unreliable = new Set()
  let current,
    player,
    context,
    activated = false
  let state = { status: 'idle' }
  const listeners = new Set()
  function publish(value) {
    state = value
    listeners.forEach((fn) => fn())
  }
  function preparePreview(line, en, clip) {
    if (!line || clip || clipFor(line, en) || host.navigator?.connection?.saveData) return
    try {
      local.prepare()
    } catch {
      // A restricted WebView may still allow device narration after a tap.
    }
  }
  function warmVoices() {
    try {
      host.speechSynthesis?.getVoices?.()
    } catch {
      /* partial WebView */
    }
  }
  warmVoices()

  // Capture the actual gesture before React effects, hash changes or a fetch.
  // iOS may put a previously unlocked context in the "interrupted" state.
  function unlock(event) {
    if (event?.type === 'WeixinJSBridgeReady' && !activated) return
    activated = true
    const Context = host.AudioContext || host.webkitAudioContext
    if (!Context || current?.paused) return
    try {
      if (!context || context.state === 'closed') context = new Context()
      if (context.state !== 'running') {
        context.resume()?.catch(() => {})
        const prime = context.createBufferSource()
        prime.buffer = context.createBuffer(1, 1, context.sampleRate)
        prime.connect(context.destination)
        prime.start(0)
      }
    } catch {
      /* HTML audio can still play */
    }
  }
  function release() {
    const old = current
    current = null
    if (!old) return
    clearTimeout(old.timer)
    old.dispose?.()
    if (old.paused && context?.state === 'suspended') context.resume()?.catch(() => {})
  }
  function stop() {
    release()
    if (state.status !== 'idle') publish({ status: 'idle' })
  }
  function pause() {
    if (state.status !== 'playing' || !current?.pause) return false
    return current.pause()
  }
  function resume() {
    if (state.status !== 'paused' || !current?.resume) return false
    return current.resume()
  }
  function speak(line, en, options = {}) {
    if (!line?.trim()) return false
    release()
    if (host.navigator?.userActivation?.isActive) unlock()
    const source = options.clip || clipFor(line, en)
    const token = (current = { attempt: 0 })
    const lang = en ? 'en-US' : 'zh-CN'
    const change = (status, method) =>
      publish({ line, en, status, method, control: options.control, retrying: !!token.retried })
    function end(ok, reason) {
      if (current !== token) return
      // A single restart belongs to the original tap. Cancelling that token also
      // cancels the delay. A blocked browser needs a real gesture, not a timer.
      if (
        !ok &&
        options.preview &&
        !options.systemDefault &&
        !token.retried &&
        reason !== 'blocked' &&
        (!token.started || reason === 'silent')
      ) {
        token.retried = true
        token.timer = setTimeout(() => {
          if (current === token) startLine()
        }, 350)
        change('starting', 'retry')
        return
      }
      release()
      if (ok) {
        publish({ status: 'idle' })
        options.onEnd?.()
      } else {
        publish({
          line,
          en,
          status: 'unavailable',
          retried: !!token.retried,
          control: options.control,
          reason,
          retry: () =>
            speak(line, en, {
              clip: options.clip,
              systemDefault: true,
              control: options.control,
              preview: options.preview,
            }),
        })
        options.onError?.()
      }
    }
    // One attempt owns every callback. Invalidate it before calling pause/cancel,
    // which can synchronously dispatch another error or end in some WebViews.
    function attempt(method, limit, next, start) {
      if (current !== token) return
      const number = ++token.attempt
      const active = () => current === token && token.attempt === number
      let started, pausedAt, limitMs
      const fail = (reason = 'unavailable') => {
        if (!active()) return
        token.attempt++
        token.paused = false
        token.pause = token.resume = null
        clearTimeout(token.timer)
        token.dispose?.()
        token.dispose = null
        if (next) next(reason)
        else end(false, reason)
      }
      const watchdog = (ms) => {
        clearTimeout(token.timer)
        limitMs = ms
        token.timer = setTimeout(() => fail('timeout'), ms)
      }
      const playing = (duration) => {
        if (!active() || started !== undefined) return
        started = now()
        token.started = true
        change('playing', method)
        watchdog(Math.max(12000, duration ? duration * 1600 + 4000 : line.length * 850 + 8000))
      }
      const finish = (minimum = 0) => {
        if (!active()) return
        if (started === undefined || now() - started < minimum) fail('silent')
        else end(true)
      }
      function control(onPause, onResume) {
        token.pause = () => {
          if (!active() || started === undefined || token.paused) return false
          try {
            token.paused = true
            pausedAt = now()
            clearTimeout(token.timer)
            change('paused', method)
            onPause()?.catch(() => fail('interrupted'))
            return true
          } catch {
            fail('interrupted')
            return false
          }
        }
        token.resume = () => {
          if (!active() || !token.paused) return false
          token.paused = false
          started += now() - pausedAt
          watchdog(limitMs)
          change('playing', method)
          try {
            onResume()?.catch(() => fail('blocked'))
            return true
          } catch {
            fail('blocked')
            return false
          }
        }
      }
      change('starting', method)
      watchdog(limit)
      try {
        const job = start({
          active,
          control,
          fail,
          playing,
          finish,
          dispose(fn) {
            if (active()) token.dispose = fn
          },
        })
        job?.catch?.(() => fail())
      } catch {
        fail()
      }
    }
    function playElement(url, isBlob, next) {
      attempt(
        isBlob ? 'local-wav' : 'recording',
        6500,
        next,
        ({ active, fail, playing, finish, dispose, control }) => {
          const audio = (player ??= new host.Audio())
          const monitor = setInterval(() => {
            if (active() && !token.paused && audio.ended) audio.onended?.()
          }, 300)
          const detach = () => {
            clearInterval(monitor)
            audio.onplaying = audio.onended = audio.onerror = null
            if (options.preview) audio.muted = true
            audio.pause()
            // Clear buffered and pending media even when play() hasn't resolved.
            if (options.preview) {
              audio.removeAttribute?.('src')
              audio.load?.()
            }
            if (isBlob) host.URL.revokeObjectURL(url)
          }
          dispose(detach)
          audio.setAttribute?.('playsinline', '')
          audio.setAttribute?.('webkit-playsinline', '')
          audio.preload = 'auto'
          audio.muted = false
          audio.src = url
          control(
            () => audio.pause(),
            () => audio.play(),
          )
          audio.onplaying = () => playing(audio.duration)
          audio.onerror = () => fail()
          audio.onended = () => {
            if (!active()) return
            const duration = audio.duration
            if (Number.isFinite(duration) && audio.currentTime + 0.25 < duration) return fail('silent')
            finish(Number.isFinite(duration) ? duration * 600 : 50)
          }
          audio.play()?.catch((error) => fail(error?.name === 'NotAllowedError' ? 'blocked' : 'unavailable'))
        },
      )
    }
    // Decode a recording ourselves if the media element was blocked or stalled.
    // The same context also plays locally synthesized PCM.
    function playBuffer(buffer, controls) {
      const { active, dispose, fail, playing, finish } = controls
      if (!active()) return
      if (context.state !== 'running' || !(buffer.duration > 0)) return fail('blocked')
      const node = context.createBufferSource()
      node.buffer = buffer
      node.connect(context.destination)
      const session = host.navigator?.audioSession
      let restore
      if (session?.type === 'auto') {
        try {
          session.type = 'playback'
          restore = () => {
            if (session.type === 'playback') session.type = 'auto'
          }
        } catch {
          /* Some builds expose a read-only session. */
        }
      }
      dispose(() => {
        node.onended = null
        try {
          node.stop()
        } catch {}
        node.disconnect()
        try {
          restore?.()
        } catch {}
      })
      const at = context.currentTime
      node.onended = () => {
        if (context.currentTime - at + 0.06 < buffer.duration) return fail('silent')
        finish(buffer.duration * 600)
      }
      controls.control(
        () => context.suspend(),
        () => context.resume(),
      )
      node.start(0)
      playing(buffer.duration)
    }
    const failed = (reason) => end(false, reason)
    function offline(reason, fallback = failed) {
      if (!host.Worker || (!host.Audio && !context)) return fallback(reason)
      if (!activated && reason === 'blocked') return fallback(reason)
      let rendered
      attempt(
        'local',
        18000,
        (why) => {
          if (rendered && host.Audio && host.URL?.createObjectURL) {
            const url = host.URL.createObjectURL(wave(rendered.pcm, rendered.rate))
            playElement(url, true, fallback)
          } else fallback(why)
        },
        async (controls) => {
          let loading = true
          controls.dispose(() => {
            if (loading) local.reset()
          })
          rendered = await local.render(line, en)
          loading = false
          if (!controls.active()) return
          if (!context || context.state !== 'running') return controls.fail('blocked')
          const { pcm, rate } = rendered
          const buffer = context.createBuffer(1, pcm.length, rate)
          const channel = buffer.getChannelData(0)
          for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 32768
          playBuffer(buffer, controls)
        },
      )
    }
    function native(reason, fallback = offline) {
      if (!options.systemDefault && !token.retried && unreliable.has(lang)) return fallback(reason)
      if (!host.SpeechSynthesisUtterance || !host.speechSynthesis) return fallback(reason)
      attempt(
        'device',
        3200,
        (why) => {
          if (why === 'silent' || why === 'timeout') unreliable.add(lang)
          fallback(why)
        },
        ({ fail, playing, finish, dispose, control }) => {
          const synth = host.speechSynthesis
          const voice = new host.SpeechSynthesisUtterance(line)
          // Keep the utterance alive until its final callback.
          dispose(() => {
            voice.onstart = voice.onerror = voice.onend = null
            try {
              synth.cancel()
            } catch {}
          })
          if (synth.pause && synth.resume)
            control(
              () => synth.pause(),
              () => synth.resume(),
            )
          voice.lang = lang
          const choices = (synth.getVoices?.() || []).filter(
            (v) => v.localService && v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase(),
          )
          const narrator =
            choices.find((v) => v.default) ||
            choices.find((v) =>
              /^(Samantha|Tingting|婷婷|Ava|Alex|Microsoft (?:Huihui|Zira))/iu.test(v.name || ''),
            ) ||
            (choices.length === 1 ? choices[0] : null)
          if (narrator && !options.systemDefault) voice.voice = narrator
          voice.rate = 0.88
          voice.onstart = () => playing()
          voice.onerror = (e) => fail(e?.error === 'not-allowed' ? 'blocked' : 'unavailable')
          voice.onend = (e) => {
            const min = Math.max(90, line.trim().length * (en ? 18 : 52))
            if (e?.elapsedTime > 0 && e.elapsedTime * 1000 < min) return fail('silent')
            finish(min)
          }
          if (synth.paused) synth.resume()
          synth.speak(voice)
        },
      )
    }
    // Device narration may drain the current sentence after cancel().
    // For unrecorded previews use a stoppable local buffer first. If local
    // rendering is unavailable, try the device once, without looping.
    const synthesize =
      options.preview && !options.systemDefault
        ? (reason) => offline(reason, (why) => native(why, failed))
        : native
    function decode(reason) {
      if (!context || !host.fetch) return synthesize(reason)
      attempt('decoded', 8500, synthesize, async (controls) => {
        const abort = new AbortController()
        controls.dispose(() => abort.abort())
        const res = await host.fetch(source, { signal: abort.signal, credentials: 'same-origin' })
        if (!res.ok) throw Error()
        const bytes = await res.arrayBuffer()
        const buffer = await new Promise((resolve, reject) => context.decodeAudioData(bytes, resolve, reject))
        playBuffer(buffer, controls)
      })
    }
    function startLine() {
      if (source && host.Audio) playElement(source, false, decode)
      else if (source) decode()
      else synthesize()
    }
    startLine()
    return state.status !== 'unavailable'
  }
  return {
    speak,
    pause,
    resume,
    stop,
    unlock,
    warmVoices,
    preparePreview,
    snapshot: () => state,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}
const engine = createSpeaker(globalThis)
export const {
  speak,
  pause: pauseSpeech,
  resume: resumeSpeech,
  stop: stopSpeech,
  unlock: unlockSpeech,
  warmVoices,
  preparePreview,
  snapshot,
  subscribe,
} = engine
