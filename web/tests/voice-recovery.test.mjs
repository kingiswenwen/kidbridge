import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { clipFor, createSpeaker } from '../src/speech.js'
import { wave } from '../src/localVoice.js'
import { sampleLesson } from '../src/discoveries.js'
import { words } from '../src/materials.js'

const settle = () => new Promise((resolve) => setImmediate(resolve))
function device() {
  const calls = { buffers: [], requests: [], voices: [], now: 0 }
  class Context {
    constructor() {
      this.state = 'suspended'
      this.sampleRate = 44100
      calls.ctx = this
    }
    resume() {
      this.state = 'running'
      return Promise.resolve()
    }
    get currentTime() {
      return calls.now / 1000
    }
    createBuffer(n, len, rate) {
      const channel = new Float32Array(len)
      return { duration: len / rate, getChannelData: () => channel }
    }
    createBufferSource() {
      return {
        connect() {},
        start() {
          if (this.buffer.duration > 0.01) calls.buffers.push(this)
        },
        stop() {
          this.stopped = true
        },
        disconnect() {},
      }
    }
    decodeAudioData(bytes, resolve) {
      resolve(this.createBuffer(1, 22050, 22050))
    }
  }
  const host = {
    webkitAudioContext: Context,
    performance: { now: () => calls.now },
    navigator: { audioSession: { type: 'auto' } },
    speechSynthesis: {
      speak(v) {
        calls.voices.push(v)
      },
      cancel() {},
    },
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text
      }
    },
    Worker: class {
      constructor(url) {
        assert.equal(url, '/static/kb-speech-v1/worker.js?v=2')
      }
      postMessage(job) {
        calls.requests.push(job)
        queueMicrotask(() =>
          this.onmessage({ data: { id: job.id, pcm: new Int16Array(22050).fill(1000), rate: 22050 } }),
        )
      }
      terminate() {}
    },
  }
  const engine = createSpeaker(host)
  return { host, calls, engine }
}

test('gesture unlock survives delayed navigation and WeChat bridge recovery', () => {
  const { engine, calls } = device()
  engine.unlock({ type: 'WeixinJSBridgeReady' })
  assert(!calls.ctx)
  engine.unlock({ type: 'touchend' })
  assert.equal(calls.ctx.state, 'running')
  calls.ctx.state = 'interrupted'
  engine.unlock({ type: 'WeixinJSBridgeReady' })
  assert.equal(calls.ctx.state, 'running')
})
for (const en of [true, false])
  test(
    'early native end automatically speaks full ' + (en ? 'English' : 'Mandarin') + ' locally, once',
    async () => {
      const { engine, calls, host } = device()
      engine.unlock()
      const line = en ? 'A little dragon in my own story.' : '一只小恐龙踩在我的草地上。'
      let turns = 0
      engine.speak(line, en, { onEnd: () => turns++ })
      const v = calls.voices[0]
      const stale = v.onend
      v.onstart()
      calls.now = 4
      stale()
      await settle()
      assert.equal(turns, 0)
      assert.equal(engine.snapshot().method, 'local')
      assert.equal(calls.requests[0].text, line)
      assert.equal(calls.requests[0].english, en)
      const source = calls.buffers[0]
      assert(source.buffer.getChannelData(0)[5] > 0)
      stale()
      assert.equal(turns, 0)
      calls.now += 1001
      source.onended()
      assert.equal(turns, 1)
      assert.equal(host.navigator.audioSession.type, 'auto')
      engine.speak(line, en)
      await settle()
      assert.equal(calls.voices.length, 1)
      engine.stop()
    },
  )
test('end without start never flips a page, stop invalidates worker and PCM callbacks', async () => {
  const { engine, calls } = device()
  engine.unlock()
  let turns = 0
  const onEnd = () => turns++
  engine.speak('小雨滴去哪了？', false, { onEnd })
  calls.now += 8000
  calls.voices[0].onend()
  engine.stop()
  await settle()
  assert.equal(calls.buffers.length, 0)
  engine.speak('它飞到天上了。', false, { onEnd })
  await settle()
  const old = calls.buffers[0].onended
  engine.stop()
  calls.now += 2000
  old()
  assert.equal(turns, 0)
  assert.equal(engine.snapshot().status, 'idle')
})
test('blocked media plays original recording through Web Audio, never native TTS', async () => {
  const { host, engine, calls } = device()
  host.Audio = class {
    pause() {}
    play() {
      return Promise.reject({ name: 'NotAllowedError' })
    }
  }
  host.fetch = async (path) => {
    assert.equal(path, clipFor('apple', true))
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) }
  }
  engine.unlock()
  engine.speak('apple', true)
  await settle()
  assert.equal(engine.snapshot().method, 'decoded')
  assert.equal(engine.snapshot().status, 'playing')
  assert.equal(calls.voices.length, 0)
  engine.stop()
})
test('no Web Audio uses PCM in a local WAV blob and cleans up its URL', async () => {
  const { host, engine } = device()
  delete host.webkitAudioContext
  delete host.speechSynthesis
  let revoked
  host.URL = {
    createObjectURL(blob) {
      assert.equal(blob.type, 'audio/wav')
      return 'blob:local'
    },
    revokeObjectURL(url) {
      revoked = url
    },
  }
  host.Audio = class {
    pause() {}
    play() {
      this.onplaying()
      return Promise.resolve()
    }
  }
  engine.speak('一朵蓝色的小花。', false)
  await settle()
  assert.equal(engine.snapshot().method, 'local-wav')
  engine.stop()
  assert.equal(revoked, 'blob:local')
  const header = new DataView(await wave(Int16Array.of(-1, 32767), 22050).arrayBuffer())
  assert.equal(header.getUint32(24, true), 22050)
  assert.equal(header.getInt16(46, true), 32767)
})
test('public samples, English sentences and both editions of the tree story have real recordings', () => {
  const files = new Set()
  function check(line, en) {
    const file = clipFor(line, en)
    assert(file && existsSync('public' + file), line)
    files.add(file)
  }
  for (const en of [true, false]) {
    for (const slug of ['moon', 'seed', 'paint', 'shadow', 'share-5-apple', 'share-9-apple-3'])
      for (const older of [false, true]) {
        const lesson = sampleLesson(slug, en, older)
        check(lesson.lines[0] + ' ' + lesson.coach.question, en)
        for (const line of lesson.lines.slice(1)) check(line, en)
        for (const idea of lesson.coach.ideas) {
          check(idea.label, en)
          check(idea.reply, en)
        }
        for (const task of lesson.tasks) check(task.hint, en)
      }
    for (const page of JSON.parse(readFileSync('src/story.json'))) check(en ? page.en : page.zh, en)
  }
  for (const word of words) check(word.sentence, true)
  assert(files.size >= 150)
})

test('no start callback times out into speech, even if a late device callback arrives', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { engine, calls } = device()
  engine.unlock()
  engine.speak('试着把纸杯叠起来。', false)
  const stale = calls.voices[0].onend
  t.mock.timers.tick(3300)
  await settle()
  stale()
  assert.equal(engine.snapshot().method, 'local')
  assert.equal(engine.snapshot().status, 'playing')
  engine.stop()
})

test('a failed audio download and missing native voice still render the full line', async () => {
  const { engine, host, calls } = device()
  delete host.speechSynthesis
  host.Audio = class {
    pause() {}
    play() {
      this.onerror()
    }
  }
  host.fetch = async () => ({ ok: false })
  engine.unlock()
  const line = 'How many are there?'
  engine.speak(line, true)
  await settle()
  assert.equal(calls.requests[0].text, line)
  assert.equal(calls.buffers.length, 1)
  engine.stop()
})

test('each variable Mandarin arithmetic prompt has a dedicated lesson recording', () => {
  const paths = new Set()
  for (let n = 1; n <= 9; n++) {
    for (const line of [
      '谁排在 ' + n + ' 的后面？',
      '拿走 ' + n + ' 个，还剩几个？',
      '给右边分 ' + n + ' 个，左边还剩几个？',
    ]) {
      const path = clipFor(line, false)
      assert(path && existsSync('public' + path), line)
      paths.add(path)
    }
  }
  assert.equal(paths.size, 27)
})

test('recording can pause, resume and clear a missing ended event exactly once', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] })
  let audio,
    clock = 0,
    turns = 0
  const engine = createSpeaker({
    performance: { now: () => clock },
    Audio: class {
      constructor() {
        audio = this
        this.duration = 2
      }
      pause() {
        this.paused = true
      }
      play() {
        this.paused = false
        this.onplaying()
        return Promise.resolve()
      }
    },
  })
  engine.speak('apple', true, { onEnd: () => turns++ })
  clock = 800
  assert(engine.pause())
  assert(audio.paused)
  assert.equal(engine.snapshot().status, 'paused')
  t.mock.timers.tick(20000)
  clock += 20000
  assert(engine.resume())
  assert(!audio.paused)
  clock += 1200
  audio.currentTime = 2
  audio.ended = true
  t.mock.timers.tick(350)
  assert.equal(engine.snapshot().status, 'idle')
  assert.equal(turns, 1)
})

test('only the initiating button owns playback until stop; unrelated feedback has no owner', () => {
  const { engine } = device()
  engine.unlock()
  engine.speak('今天讲故事', false, { control: 'trial-1' })
  assert.equal(engine.snapshot().control, 'trial-1')
  engine.stop()
  assert.equal(engine.snapshot().status, 'idle')
  assert.equal(engine.snapshot().control, undefined)
  engine.speak('反馈', false)
  assert.equal(engine.snapshot().control, undefined)
  engine.stop()
})

test('preview stop cuts local playback and invalidates a late finish before trial', async () => {
  const { engine, calls } = device()
  engine.unlock()
  let ends = 0
  engine.speak('A new story in our forest shop.', true, { preview: true, onEnd: () => ends++ })
  await settle()
  assert.equal(calls.voices.length, 0)
  assert.equal(calls.buffers.length, 1)
  const node = calls.buffers[0],
    late = node.onended
  engine.stop()
  assert(node.stopped)
  assert.equal(node.onended, null)
  calls.now = 3000
  late()
  assert.equal(ends, 0)
  assert.equal(engine.snapshot().status, 'idle')
})
test('leaving while a preview renders cannot start playback or native fallback', async () => {
  const { engine, calls } = device()
  engine.unlock()
  engine.speak('森林水果店的小兔子正在忙。', false, { preview: true })
  engine.stop()
  await settle()
  assert.equal(calls.buffers.length, 0)
  assert.equal(calls.voices.length, 0)
  assert.equal(engine.snapshot().status, 'idle')
})
test('preview clears pending media, ignores late rejection and allows a fresh recording', async () => {
  const { host, engine, calls } = device()
  let audio, rejectPlay
  host.Audio = class {
    constructor() {
      audio = this
    }
    play() {
      return new Promise((_, reject) => {
        rejectPlay = reject
      })
    }
    pause() {
      this.paused = true
    }
    removeAttribute(name) {
      delete this[name]
    }
    load() {
      this.reset = true
    }
  }
  engine.unlock()
  engine.speak('apple', true, { preview: true })
  const stale = audio.onended
  engine.stop()
  assert(audio.muted && audio.paused && audio.reset && !audio.src)
  stale()
  rejectPlay(new Error('cancelled'))
  await settle()
  assert.equal(engine.snapshot().status, 'idle')
  assert.equal(calls.voices.length, 0)
  assert.equal(calls.requests.length, 0)
  engine.speak('apple', true, { preview: true })
  assert.equal(audio.muted, false)
  assert(audio.src)
  engine.stop()
})
test('preview without a local renderer can use and cancel the device exactly once', () => {
  const { host, engine, calls } = device()
  delete host.Worker
  let cancels = 0
  host.speechSynthesis.cancel = () => cancels++
  engine.speak('森林水果店的小兔子正在忙。', false, { preview: true })
  assert.equal(calls.voices.length, 1)
  const voice = calls.voices[0],
    late = voice.onend
  voice.onstart()
  engine.stop()
  engine.stop()
  late()
  assert.equal(cancels, 1)
  assert.equal(engine.snapshot().status, 'idle')
})

function intermittentRenderer(host, calls, failures) {
  delete host.speechSynthesis
  host.Worker = class {
    postMessage({ id }) {
      calls.requests.push(id)
      queueMicrotask(() =>
        this.onmessage({
          data:
            calls.requests.length <= failures
              ? { id, error: true }
              : { id, pcm: new Int16Array(22050).fill(1000), rate: 22050 },
        }),
      )
    }
    terminate() {}
  }
}
test('a transient preview failure retries once without a second tap or an early error', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { host, engine, calls } = device()
  intermittentRenderer(host, calls, 1)
  engine.unlock()
  let errors = 0
  engine.speak('森林里的水果店', false, { preview: true, control: 'preview', onError: () => errors++ })
  await settle()
  assert.equal(engine.snapshot().retrying, true)
  assert.equal(engine.snapshot().control, 'preview')
  assert.equal(calls.requests.length, 1)
  t.mock.timers.tick(350)
  await settle()
  assert.equal(engine.snapshot().status, 'playing')
  assert.equal(calls.requests.length, 2)
  assert.equal(calls.buffers.length, 1)
  assert.equal(errors, 0)
  engine.stop()
})
test('a persistent failure settles after one retry and a later manual retry is independent', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { host, engine, calls } = device()
  intermittentRenderer(host, calls, 2)
  engine.unlock()
  let errors = 0
  engine.speak('A quiet garden', true, { preview: true, onError: () => errors++ })
  await settle()
  t.mock.timers.tick(350)
  await settle()
  t.mock.timers.tick(60000)
  assert.equal(calls.requests.length, 2)
  assert.equal(engine.snapshot().status, 'unavailable')
  assert.equal(engine.snapshot().retried, true)
  assert.equal(errors, 1)
  engine.snapshot().retry()
  await settle()
  assert.equal(calls.buffers.length, 1)
  engine.stop()
})
test('leaving preview or playing another line invalidates a delayed retry', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const replace of [false, true]) {
    const { host, engine, calls } = device()
    intermittentRenderer(host, calls, 1)
    engine.unlock()
    engine.speak('原来的一句', false, { preview: true })
    await settle()
    if (replace) engine.speak('新的一句', false, { preview: true })
    else engine.stop()
    await settle()
    t.mock.timers.tick(500)
    await settle()
    assert.equal(calls.requests.length, replace ? 2 : 1)
    assert.equal(calls.buffers.length, replace ? 1 : 0)
    assert.equal(engine.snapshot().status, replace ? 'playing' : 'idle')
    engine.stop()
  }
})
test('cold preview tolerates more than six seconds and prewarming never sends text', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { host, engine, calls } = device()
  let worker
  host.Worker = class {
    constructor() {
      worker = this
    }
    postMessage({ id }) {
      calls.requests.push(id)
    }
    terminate() {}
  }
  engine.preparePreview('本地朗读测试', false)
  assert(worker)
  assert.equal(calls.requests.length, 0)
  assert.equal(engine.snapshot().status, 'idle')
  engine.unlock()
  engine.speak('本地朗读测试', false, { preview: true })
  t.mock.timers.tick(12000)
  assert.equal(calls.voices.length, 0)
  worker.onmessage({ data: { id: calls.requests[0], pcm: new Int16Array(22050).fill(1200), rate: 22050 } })
  await settle()
  assert.equal(engine.snapshot().status, 'playing')
  assert.equal(calls.buffers.length, 1)
  engine.stop()
})
test('gesture-blocked previews and ordinary narration do not enter an automatic retry loop', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { engine, host, calls } = device()
  delete host.Worker
  engine.speak('需要点按', false, { preview: true })
  calls.voices[0].onerror({ error: 'not-allowed' })
  assert.equal(engine.snapshot().reason, 'blocked')
  t.mock.timers.tick(1000)
  assert.equal(calls.voices.length, 1)
  engine.speak('普通课程', false)
  calls.voices[1].onerror({ error: 'unavailable' })
  assert.equal(engine.snapshot().status, 'unavailable')
  t.mock.timers.tick(1000)
  assert.equal(calls.voices.length, 2)
})
test('without a worker a silent preview can still retry the device once', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { engine, host, calls } = device()
  delete host.Worker
  engine.speak('中国语音', false, { preview: true })
  calls.voices[0].onend()
  t.mock.timers.tick(350)
  assert.equal(calls.voices.length, 2)
  calls.voices[1].onend()
  t.mock.timers.tick(10000)
  assert.equal(calls.voices.length, 2)
  assert.equal(engine.snapshot().status, 'unavailable')
})
