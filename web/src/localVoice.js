// One independent worker per tab. Warming downloads assets but never speaks.
// Messages stay in this browser; the worker only downloads static runtime files.
export function localVoice(host) {
  let worker,
    serial = 0,
    pending
  function reset() {
    worker?.terminate()
    worker = null
    pending?.reject(Error('Local speech interrupted'))
    pending = null
  }
  function prepare() {
    if (worker || !host.Worker) return
    const active = (worker = new host.Worker('/static/kb-speech-v1/worker.js?v=2'))
    active.onerror = active.onmessageerror = () => {
      if (active === worker) reset()
    }
    active.onmessage = ({ data }) => {
      if (active !== worker) return
      if (data.initFailed) return reset()
      if (!pending || pending.id !== data.id) return
      const job = pending
      pending = null
      if (data.error) {
        reset()
        job.reject(Error('Local speech failed'))
      } else job.resolve(data)
    }
  }
  function render(text, english) {
    if (pending) reset()
    return new Promise((resolve, reject) => {
      const id = ++serial
      prepare()
      pending = { id, resolve, reject }
      worker.postMessage({ id, text, english })
    })
  }
  return { render, reset, prepare }
}

// Use a local WAV blob when a WebView cannot run Web Audio.
export function wave(pcm, rate) {
  const data = new DataView(new ArrayBuffer(44 + pcm.byteLength))
  const mark = (at, s) => [...s].forEach((v, i) => data.setUint8(at + i, v.charCodeAt(0)))
  mark(0, 'RIFF')
  data.setUint32(4, 36 + pcm.byteLength, true)
  mark(8, 'WAVEfmt ')
  data.setUint32(16, 16, true)
  data.setUint16(20, 1, true)
  data.setUint16(22, 1, true)
  data.setUint32(24, rate, true)
  data.setUint32(28, 2 * rate, true)
  data.setUint16(32, 2, true)
  data.setUint16(34, 16, true)
  mark(36, 'data')
  data.setUint32(40, pcm.byteLength, true)
  pcm.forEach((v, i) => data.setInt16(44 + i * 2, v, true))
  return new Blob([data], { type: 'audio/wav' })
}
