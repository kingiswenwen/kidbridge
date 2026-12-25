import { build } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
const revision =
  process.env.RELEASE_SHA || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
if (!/^[0-9a-f]{40}$/.test(revision)) throw Error('Invalid revision')
for (const [region, lang, title] of [
  ['domestic', 'zh-CN', '彩虹桥 · 亲子互动课堂'],
  ['international', 'en', 'KidBridge · Interactive lessons for families'],
]) {
  const dir = resolve('dist', region)
  const ai = process.env['KB_' + region.toUpperCase() + '_AI'] === 'on'
  await build({
    mode: region,
    define: { 'import.meta.env.VITE_KB_AI': JSON.stringify(ai ? 'on' : 'off') },
    build: { outDir: dir, emptyOutDir: true },
  })
  const index = resolve(dir, 'index.html')
  const html = readFileSync(index, 'utf8')
    .replace(/<html lang="[^"]+">/, '<html lang="' + lang + '">')
    .replace(/<meta name="description" content="([^"]+)"\s*\/?>/, (tag) =>
      region === 'domestic'
        ? tag
        : '<meta name="description" content="Play and learn with KidBridge. Free bilingual stories, hands-on experiments, math, Pinyin and English for families with children ages 3–6. No sign-up or ads.">',
    )
    .replace(/<title>.*?<\/title>/, '<title>' + title + '</title>')
    .replace(
      '</head>',
      '<meta name="kidbridge-release" content="' +
        revision +
        '"><meta name="kidbridge-region" content="' +
        region +
        '"></head>',
    )
  writeFileSync(index, html)
  writeFileSync(
    resolve(dir, 'kidbridge-release.json'),
    JSON.stringify({ commit: revision, region, ai }) + '\n',
  )
  const redirect = `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>${title}</title><script>
  const page=location.hash.split('?')[0].split('/')[2]
  const to=({english:'english',pinyin:'pinyin',math:'math',courseware:'activities',storybook:'stories'})[page]||'plan'
  location.replace('/#'+(typeof to==='string'?to:'plan'))
  </script><a href="/">KidBridge</a></html>`
  writeFileSync(resolve(dir, 'learning.html'), redirect)
  const file = resolve('dist', 'kidbridge-' + region + '.tar.gz')
  execFileSync(
    'tar',
    ['-czf', file, '-C', dir, 'index.html', 'learning.html', 'kidbridge-release.json', 'assets', 'static'],
    { env: { ...process.env, COPYFILE_DISABLE: '1' } },
  )
  console.log(region, lang, ai ? 'AI enabled' : 'offline content', file)
}
