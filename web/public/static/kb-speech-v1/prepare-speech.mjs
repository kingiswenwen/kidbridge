// Rebuild the standalone eSpeak NG worker assets from a verified npm archive.
// Usage from web/: node public/static/kb-speech-v1/prepare-speech.mjs /path/to/echogarden-espeak-ng-emscripten-0.3.5.tgz
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const archive = process.argv[2]
const hash = createHash('sha512').update(readFileSync(archive)).digest('base64')
assert.equal(hash, 'Izbkm7NWccwb//RKgOp1/0k21StKN1DFIn+K7GU1XN7n6pmSi4bsk/0tYUsgQbysC4GVyrVompNmLInU/BFE+A==')
const unpack = (name) =>
  execFileSync('tar', ['-xOzf', archive, 'package/' + name], { maxBuffer: 32 * 1024 * 1024 })
const out = 'public/static/kb-speech-v1/'
const src = unpack('espeak-ng.js').toString()
const data = unpack('espeak-ng.data')
const files = [],
  chunks = []
let offset = 0
for (const [, filename, a, b] of src.matchAll(/{filename:"([^"]+)",start:(\d+),end:(\d+)}/g)) {
  if (filename.endsWith('_dict') && !/\/(cmn|en)_dict$/.test(filename)) continue
  const bytes = data.subarray(+a, +b)
  chunks.push(bytes)
  files.push({ filename, start: offset, end: (offset += bytes.length) })
}
assert.equal(files.filter((f) => f.filename.endsWith('_dict')).length, 2)
const bundle = src
  .replace(
    /loadPackage\(\{files:\[.*?\],remote_package_size:\d+\}\)/,
    'loadPackage(' + JSON.stringify({ files, remote_package_size: offset }) + ')',
  )
  .replaceAll('import.meta.url', 'self.location.href')
  .replace('export default Module;', 'self.createSpeechModule = Module;')
assert(!bundle.includes('24014553})'))
writeFileSync(
  out + 'espeak-ng.js',
  '// eSpeak NG, GPL-3.0. KidBridge, 2026-12-26: classic worker, en/cmn dictionaries. See SOURCE.txt.\n' +
    bundle,
)
writeFileSync(out + 'espeak-ng.data', Buffer.concat(chunks))
writeFileSync(out + 'COPYING.txt', unpack('COPYING'))
