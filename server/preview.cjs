// CPU-bound decoding and encoding run off the HTTP event loop. Only the
// authenticated image route supplies paths, never a client-supplied filename.
const { parentPort, workerData } = require('node:worker_threads')
const { readFileSync, statSync } = require('node:fs')
const { PNG } = require('pngjs')
const encode = require('jpeg-js/lib/encoder')

function preview(file) {
  if (statSync(file).size > 12 * 1024 * 1024) throw Error('oversize')
  const src = readFileSync(file)
  const pixels = src.readUInt32BE(16) * src.readUInt32BE(20)
  if (!pixels || pixels > 4096 * 4096) throw Error('dimensions')
  const image = PNG.sync.read(src)
  const read = resize(image, 720, 74)
  const tiny = resize(image, 112, 45)
  return { read, tiny }
}
function resize(image, edge, quality) {
  const scale = Math.max(1, Math.max(image.width, image.height) / edge)
  const width = Math.max(1, Math.round(image.width / scale))
  const height = Math.max(1, Math.round(image.height / scale))
  const data = Buffer.alloc(width * height * 4, 255)
  for (let y = 0; y < height; y++) {
    const top = Math.floor((y * image.height) / height)
    const bottom = Math.floor(((y + 1) * image.height) / height)
    for (let x = 0; x < width; x++) {
      const left = Math.floor((x * image.width) / width)
      const right = Math.floor(((x + 1) * image.width) / width)
      const offset = 4 * (y * width + x)
      for (let c = 0; c < 3; c++) {
        let sum = 0
        for (let sy = top; sy < bottom; sy++) {
          for (let sx = left; sx < right; sx++) {
            const i = 4 * (sy * image.width + sx)
            sum += 255 - ((255 - image.data[i + c]) * image.data[i + 3]) / 255
          }
        }
        data[offset + c] = Math.round(sum / ((bottom - top) * (right - left)))
      }
    }
  }
  return encode({ width, height, data }, quality).data
}
parentPort.postMessage(preview(workerData))
