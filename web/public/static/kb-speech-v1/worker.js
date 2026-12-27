// SPDX-License-Identifier: GPL-3.0-or-later
// Standalone text -> mono PCM service. No network requests contain input text.
// Start the dictionary transfer before the synchronous script import.
const dictionary = fetch('./espeak-ng.data')
importScripts('./espeak-ng.js')
const ready = dictionary.then(async (response) => {
  if (!response.ok) throw Error('dictionary')
  const bytes = await response.arrayBuffer()
  const module = await self.createSpeechModule({ getPreloadedPackage: () => bytes })
  return new module.eSpeakNGWorker()
})
ready.catch(() => self.postMessage({ initFailed: true }))
self.onmessage = async ({ data: { id, text, english } }) => {
  try {
    const engine = await ready
    if (engine.set_voice(english ? 'en-us' : 'cmn', '') !== 0) throw Error('voice')
    engine.set_rate(english ? 150 : 160)
    const chunks = []
    let length = 0
    // Accept plain text only. Never interpret markup or embedded voice commands.
    const plain = text.replace(/[<>\[\]\u0000-\u001f]/g, ' ').replace(/→/g, english ? ', then ' : '，变成')
    if (plain.length > 4096) throw Error('length')
    engine.synthesize(plain, (data) => {
      if (data.length) {
        chunks.push(data)
        length += data.length
      }
    })
    const pcm = new Int16Array(length)
    let offset = 0
    for (const part of chunks) {
      pcm.set(part, offset)
      offset += part.length
    }
    if (!pcm.some((sample) => Math.abs(sample) > 32)) throw Error('silent')
    self.postMessage({ id, pcm, rate: engine.get_samplerate() }, [pcm.buffer])
  } catch {
    self.postMessage({ id, error: true })
  }
}
