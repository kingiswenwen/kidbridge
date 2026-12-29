// Usage after npm ci: node scripts/package-api.mjs <empty staging directory>
import { build } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
const dir = resolve(process.argv[2])
mkdirSync(dir, { recursive: true })
if (readdirSync(dir).length) throw Error('Use an empty output directory')
const modules = [
  'activity',
  'countLesson',
  'http',
  'index',
  'owner',
  'pinyinLesson',
  'provider',
  'service',
  'taskBrief',
].map((n) => n + '.mjs')
for (const file of modules) copyFileSync('server/' + file, resolve(dir, file))
const require = createRequire(import.meta.url)
const licenses = ['pngjs', 'jpeg-js'].map((pkg) => {
  const version = require(pkg + '/package.json').version
  if (version !== require('../package.json').devDependencies[pkg])
    throw Error('Install locked dependencies first')
  return readFileSync(require.resolve(pkg + '/LICENSE'), 'utf8')
})
await build({
  entryPoints: ['server/preview.cjs'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: resolve(dir, 'preview.cjs'),
  banner: {
    js: licenses
      .map((l) =>
        l
          .split('\n')
          .map((line) => '// ' + line)
          .join('\n'),
      )
      .join('\n'),
  },
})
execFileSync('tar', ['-czf', 'backend.tar.gz', ...modules, 'preview.cjs'], {
  cwd: dir,
  env: { ...process.env, COPYFILE_DISABLE: '1' },
})
for (const name of ['activate-api.py', 'activate-server.py'])
  copyFileSync('scripts/' + name, resolve(dir, name))
