// CI release verification. Only navigate the public, read-only course catalog.
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const root = new URL(process.env.DEPLOY_URL || 'https://kidbridge.wynsunny.cn/')
const expected = process.env.GITHUB_SHA
assert.match(expected, /^[a-f0-9]{40}$/)
const output = process.env.PRODUCTION_SMOKE_ARTIFACTS || 'artifacts/production-smoke'
const international = process.env.KIDBRIDGE_REGION === 'international'
const routes = [
  ['plan', '生成课程大纲', 'Create lesson outline'],
  ['subjects','学科乐园','Subjects'],
  ['math/count','数一数','How many'],
  ['pinyin/spell','看图拼读','Blend sounds'],
  ['english/animals','动物朋友','Animal friends'],
  ['stories/tree','团团的小树','Tuantuan'],
  ['stories/moon','米米的影子剧场','Mimi'],
  ['activities/sun','地球','Earth'],
  ['activities/gear','齿轮','gears'],
  ['library','我的课','My lessons'],
]
await mkdir(output,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const page=await browser.newPage({viewport:{width:390,height:844}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',res=>{if(res.status()>=400&&res.url().startsWith(root.origin))errors.push(res.url())})
try {
 for (const [path,cn,en] of routes){
   const url=new URL(root)
   url.hash=path
   await page.goto(url.href)
   await page.waitForFunction(label=>document.body.innerText.includes(label),international?en:cn)
   assert.equal(await page.locator('meta[name="kidbridge-release"]').getAttribute('content'),expected)
   assert.equal(await page.locator('meta[name="kidbridge-region"]').getAttribute('content'),international?'international':'domestic')
   await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())))
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,path)
   await page.screenshot({path:output+'/'+path.replace('/','-')+'.png'})
 }
 assert.deepEqual(errors,[])
 await writeFile(output+'/result.json',JSON.stringify({release:expected,routes,errors},null,2))
} finally { await browser.close() }
