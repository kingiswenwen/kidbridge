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
  ['home', '体验互动样课', 'Explore sample'],
  ['terms', '练习与探索', 'Learning together'],
  ['family', '从一次分水果开始', 'Start by sharing fruit'],
  ['inquiry/share-9-apple-3', '9 个苹果', '9 apples'],
  ['discover/paint', '先试试哪一种', 'Which paint would you try first'],
  ['inquiry/shadow', '小车没变', 'Why did the little car'],
  ['discover/shadow', '小车往灯那边开', 'What happens to the shadow'],
  ['today', '下一步', 'Next'],
  ['plan', '用模板备课', 'Use lesson template'],
  ['subjects', '学科乐园', 'Subjects'],
  ['math/count', '数一数', 'How many'],
  ['pinyin/spell', '看图拼读', 'Blend sounds'],
  ['pinyin/initials', '全部声母', 'All sounds'],
  ['english/animals', '动物朋友', 'Animal friends'],
  ['stories/boots', '另一只雨靴呢', 'Where’s the Other Boot'],
  ['math/boots', '雨靴找朋友', 'Pair the boots'],
  ['stories/tree', '团团的小树', 'Tuantuan'],
  ['stories/moon', '米米的影子剧场', 'Mimi'],
  ['activities/sun', '地球', 'Earth'],
  ['activities/gear', '齿轮', 'gears'],
  ['library', '我的内容', 'My content'],
  ['stories/mix', '绿色躲在哪儿', 'Where Is Green Hiding'],
  ['stories/luna', '栗栗的月亮日记', 'Moon Diary'],
  ['activities/paint', '小象调色盘', 'Mix paint'],
  ['activities/sprout', '豆子发芽了', 'Growing beans'],
  ['activities/shadows', '小车与影子', 'Shadows & light'],
  ['activities/phases', '月亮变变变', 'Moon phases'],
  ['english/listen', '开始听', 'Start listening'],
  ['privacy', '隐私与儿童信息', 'Privacy & children'],
]
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('response', (res) => {
  if (res.status() >= 400 && res.url().startsWith(root.origin)) errors.push(res.url())
})
try {
  for (const [path, cn, en] of routes) {
    const url = new URL(root)
    url.hash = path
    await page.goto(url.href)
    await page.waitForFunction((label) => document.body.innerText.includes(label), international ? en : cn)
    if (path === 'home') {
      assert.doesNotMatch(
        await page.locator('body').innerText(),
        /正在连接 AI|核对中|Checking AI access|Checking…/,
      )
      await page.locator('.familyOffer [role=status]').waitFor()
      if (await page.locator('.familyOffer [data-ready]').count()) {
        // Inspect the inline consent without submitting a family job.
        const action = page.locator('.askPaper .quickGenerate')
        await action.waitFor()
        assert.equal(
          (await action.innerText()).trim(),
          international ? 'Agree and create this lesson' : '同意并生成这一课',
        )
        assert.equal(await action.getAttribute('type'), 'button')
        assert.equal(await action.getAttribute('aria-describedby'), 'guardianConsent lessonBlockReason')
        const reason = page.locator('.askPaper #lessonBlockReason')
        assert.equal(await reason.isVisible(), true)
        assert.match(await reason.innerText(), international ? /age/i : /年龄/)
        assert.equal(await page.locator('.askPaper #guardianConsent').isVisible(), true)
        assert.equal(await action.isDisabled(), true)
        const age = page.getByRole('combobox', { name: international ? 'Child’s age' : '孩子的年龄' })
        await age.click()
        await page.getByRole('option', { name: international ? 'Age 7' : '7 岁' }).click()
        await page.locator('.askPaper .quickGenerate:enabled').waitFor()
        assert.equal(await action.getAttribute('aria-describedby'), 'guardianConsent')
        assert.equal(await reason.count(), 0)
        await age.click()
        await age.press('Escape')
        await page.getByRole('listbox').waitFor({ state: 'hidden' })
        assert.equal(await age.evaluate((node) => node === document.activeElement), true)
        await age.click()
        await page.getByRole('option', { name: international ? 'All ages' : '全部年龄' }).click()
      } else {
        const action = page.locator('.questActions button[type="submit"]')
        assert.equal(await action.isEnabled(), true)
        assert.match(await action.innerText(), international ? /Plan on device/ : /本机智能组课/)
      }
    }
    if (path === 'math/count') {
      const answers = page.locator('.options[role="radiogroup"][data-graded]')
      await answers.waitFor()
      assert.equal(await answers.getByRole('radio').count(), 3)
      assert.equal(await answers.locator('[aria-checked="true"]').count(), 0)
    }
    if (path === 'family') {
      const settings = page.getByRole('radiogroup', { name: international ? 'Favorite setting' : '喜欢的情境' })
      const interest = settings.getByRole('radio')
      await interest.first().waitFor()
      const names = (await interest.allTextContents()).map((label) =>
        label.trim().normalize('NFKC').toLowerCase(),
      )
      assert.ok(names.length >= 6)
      assert.equal(new Set(names).size, names.length)
      assert.equal(await settings.getByRole('radio', { checked: true }).count(), 1)
      await interest.first().press('ArrowRight')
      assert.equal(await interest.nth(1).getAttribute('aria-checked'), 'true')
      assert.equal(await interest.nth(1).evaluate((node) => node === document.activeElement), true)
      await interest.nth(1).press('Home')
      assert.equal(await interest.first().getAttribute('aria-checked'), 'true')
      assert.equal(await interest.first().evaluate((node) => node === document.activeElement), true)
    }
    if (['home', 'terms', 'family', 'plan', 'privacy'].includes(path))
      assert.doesNotMatch(
        await page.locator('body').innerText(),
        /家长预览|正式上课|parent preview|preview lesson|试课|试播|试玩|\btrial\b|[¥￥]|(?:US|CN)?\$\d|课包|价格|绑卡|付费|退款|续费|pricing|four-pack|refund|renewal/i,
      )
    assert.equal(await page.locator('meta[name="kidbridge-release"]').getAttribute('content'), expected)
    assert.equal(
      await page.locator('meta[name="kidbridge-region"]').getAttribute('content'),
      international ? 'international' : 'domestic',
    )
    assert.equal(
      await page
        .locator('select, button:not(.kbButton), input:not([data-kb]), textarea:not([data-kb])')
        .count(),
      0,
      path,
    )
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      true,
      path,
    )
    await page.screenshot({ path: output + '/' + path.replace('/', '-') + '.png' })
  }
  assert.deepEqual(errors, [])
  await writeFile(output + '/result.json', JSON.stringify({ release: expected, routes, errors }, null, 2))
} finally {
  await browser.close()
}
