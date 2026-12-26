import { OwnerMenu } from './Owner'
import { ServerFiles } from './PrivateBooks'
import React, { useState } from 'react'
import {
  ArrowRight,
  ArrowSquareOut,
  DownloadSimple,
  Trash,
  BookOpen,
  GraduationCap,
} from '@phosphor-icons/react'
import { contact, region, preferences } from './guide'
import { clearLocal, shelf } from './library'
import { Back, Confirm, ErrorNote } from './Commons'
import { Quota } from './Quota'

const cn = region === 'domestic'
const nav = [
  ['about', '关于彩虹桥', 'About'],
  ['privacy', '隐私与儿童信息', 'Privacy & children'],
  ['terms', '使用说明', 'Terms of use'],
  ['data', '本机数据', 'Device data'],
]
function Contact() {
  return <a href={'mailto:' + contact}>{contact}</a>
}
export function Footer({ ctx }) {
  const { t, go } = ctx
  return (
    <footer className="siteFooter">
      <div className="footerRow">
        <strong>
          {cn ? t('彩虹桥 · 国内站', 'KidBridge · China') : t('彩虹桥 · 国际站', 'KidBridge · International')}
        </strong>
        <OwnerMenu ctx={ctx} />
        {ctx.live && <button onClick={() => go('create')}>{t('站长 AI 创作', 'Owner AI Studio')}</button>}
        {nav.map(([id, zh, en]) => (
          <button key={id} onClick={() => go(id)}>
            {t(zh, en)}
          </button>
        ))}
        <a
          href={'https://kidbridge.wynsunny.' + (cn ? 'top' : 'cn') + '/'}
          target="_blank"
          rel="noopener noreferrer"
        >
          {cn ? t('国际站', 'International site') : t('国内站', 'China site')}
          <ArrowSquareOut />
        </a>
      </div>
      <div className="footerRow">
        <span>
          © {new Date().getFullYear()} <span lang="zh-CN">沙河口区之言百货商贸行</span>
        </span>
        <Contact />
      </div>
      {cn && (
        <div className="footerRow registration">
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
            辽ICP备2025069806号-1
          </a>
          <a
            href="https://beian.mps.gov.cn/#/query/webSearch?code=21020402001061"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img src="/static/kb2-art/beian-police.png" width="18" height="20" alt="" />
            辽公网安备21020402001061号
          </a>
        </div>
      )}
    </footer>
  )
}
export function DataControls({ ctx }) {
  const { t, go, books, owner } = ctx
  const [notice, set] = useState('')
  const [ask, open] = useState(false)
  const signed = !!owner.session
  const list = signed ? shelf() : []
  const hasData =
    books.length + list.length + ctx.favorites.length + Number(!!ctx.age || !!preferences().language)
  function exportLocal() {
    try {
      const data = JSON.stringify(
        { version: 1, lessons: books, books: list, favorites: ctx.favorites, preferences: preferences() },
        null,
        2,
      )
      const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'kidbridge-' + new Date().toISOString().slice(0, 10) + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 20000)
    } catch {
      set(t('本机导出失败。请检查下载权限。', 'Export failed. Check download permissions.'))
    }
  }
  function erase() {
    try {
      clearLocal(signed)
      ctx.resetDevice()
      go('library')
    } catch {
      set(t('操作没有完成，请检查浏览器的存储权限。', 'Unable to finish. Check site storage permissions.'))
    } finally {
      open(false)
    }
  }
  return (
    <>
      <p>
        {t(
          '这里只管理当前浏览器、当前站点的数据。换设备、切换国内站与国际站，或清除站点数据后，清单不会自动带过去。',
          'This page only manages this site in this browser. Data does not move to a different browser, device or region.',
        )}
      </p>
      <ul>
        <li>
          {t('课程', 'Lessons')} · {books.length}
        </li>
        <li>
          {t('收藏', 'Favorites')} · {ctx.favorites.length}
        </li>
        {signed && (
          <li>
            {t('自制绘本', 'Created books')} · {list.length}
          </li>
        )}
      </ul>
      <p>
        {t(
          '导出文件包含文字、清单和图片地址，不包含图片文件或登录凭据。保留插画请先在阅读器里保存长图。',
          'The export includes text, lists and image addresses, not image files or credentials. Save illustrated stories from the reader before clearing local data.',
        )}
      </p>
      <div className="actions">
        <button className="secondary" disabled={!hasData} onClick={exportLocal}>
          <DownloadSimple />
          {t('导出本机清单', 'Export local data')}
        </button>
        <button className="link" onClick={() => go('library')}>
          {t('逐项管理', 'Manage items')}
        </button>
      </div>
      <ServerFiles ctx={ctx} />
      <h2>{t('清理此浏览器', 'Clear this browser')}</h2>
      <p>
        {signed
          ? t(
              '删除本站本机的课程、绘本、收藏和偏好。不会删除账号、服务器插画或其他设备的数据。',
              'Remove lessons, books, bookmarks and preferences here. The account, server illustrations and other devices are unaffected.',
            )
          : t(
              '只清除本机模板课、收藏和偏好。站长的私有作品与旧版数据不会被删除。',
              'Remove local template lessons, favorites and preferences. Private owner content and earlier site data stay intact.',
            )}
      </p>
      <button className="link dangerLink" onClick={() => open(true)}>
        <Trash />
        {t('清理本机数据', 'Clear local data')}
      </button>
      <ErrorNote>{notice}</ErrorNote>
      {ask && (
        <Confirm
          ctx={ctx}
          title={t('确认清理本机数据？', 'Clear data on this device?')}
          message={t(
            '清理后无法在本站恢复。请先保存需要的内容。',
            'This cannot be undone. Save anything you need first.',
          )}
          close={() => open(false)}
          confirm={erase}
          label={t('确认清理', 'Clear data')}
        />
      )}
    </>
  )
}
export function Info({ ctx, view }) {
  const { t, go } = ctx
  const row = nav.find((r) => r[0] === view)
  return (
    <main className="sheet article">
      <Back ctx={ctx} />
      <h1>{t(row[1], row[2])}</h1>
      {view === 'data' && <DataControls ctx={ctx} />}
      {view === 'about' && (
        <>
          <p>
            {t(
              '彩虹桥为 3–6 岁孩子和家长提供免费、无广告的练习、双语绘本和动手实验。无需孩子注册或填写真实信息。',
              'KidBridge offers free, ad-free activities, hands-on experiments and bilingual stories for ages 3–6. Children do not need accounts or personal details.',
            )}
          </p>
          <h2>{t('想马上开始？', 'Ready to play?')}</h2>
          <p>
            {t(
              '在首页开始一节亲子课，或去学科乐园选数学、拼音、英语。喜欢的活动可收藏到“我的内容”。',
              'Start a family lesson or choose Math, Pinyin or English in Subjects. Save favorites in My content.',
            )}
          </p>
          <button className="primary" onClick={() => go('subjects')}>
            {t('去学科乐园', 'Explore subjects')}
            <ArrowRight />
          </button>
          <h2>{t('我们更新了什么', 'What changed')}</h2>
          <p>
            {t(
              '旧版网站导航和赛车已从新版移除。学科练习与互动实验分区呈现。新版没有错题本，也不为孩子建立成绩档案。本次升级不会主动清除旧版数据。',
              'The directory and racing features have retired. Subject practice and experiments have their own spaces. The new site does not create a child score history or erase earlier site data.',
            )}
          </p>
          <p>
            {t(
              '国内站和国际站分别运行。右上角的语言按钮只改变本站界面，不会把你送到另一个站点。',
              'Our China and international sites run separately. Switching language keeps you on the same site.',
            )}
          </p>
        </>
      )}
      {view === 'terms' && (
        <>
          <p>
            {t(
              '公开内容可直接体验，建议家长陪伴。年龄和时间为选课参考，请根据孩子的兴趣调整或休息。',
              'Public content is open without sign-in. Explore together, adapt suggested ages and durations, and pause whenever needed.',
            )}
          </p>
          <h2>{t('练习与探索', 'Learning together')}</h2>
          <p>
            {t(
              '请在屏幕内体验模拟实验。实物活动由成人陪同，避免孩子接触小零件或电器。课件使用简化示意，图示大小与时间不代表真实比例。',
              'Use experiments on screen. Adults should supervise real activities and keep small objects and electrical equipment out of reach. Illustrations and timing are simplified.',
            )}
          </p>
          <h2>{t('生成内容与分享', 'Generated material and sharing')}</h2>
          <p>
            {t(
              'AI 创作仅限授权站长内测。文字、译文和画面都可能有误，请成人先核对，尤其是科普内容。不要提交真实姓名、联系方式、照片、他人的隐私或未经允许的作品。',
              'AI creation is limited to the owner pilot. Check facts, translations and art before sharing with a child. Do not submit real names, contacts, photos, personal details or unauthorized works.',
            )}
          </p>
          <p>
            {t(
              '请仅分享有权分享的内容，保留生成标注，分享前确认不含隐私。',
              'Share only material you may share. Keep AI notices visible and check for private details first.',
            )}
          </p>
        </>
      )}
      {view === 'privacy' && (
        <>
          <p>
            {t(
              '公开练习不用登录。彩虹桥不要求儿童账号，不开启摄像头或麦克风，不保存孩子的逐题作答，也不根据答题建立画像。',
              'Public activities do not require sign-in, child accounts, microphones or cameras. We do not retain item-by-item answers or build learner profiles.',
            )}
          </p>
          <h2>{t('本机存储', 'In this browser')}</h2>
          <p>
            {t(
              '语言、年龄偏好、收藏、家长保存的课程和绘本文字存在本机浏览器，直至主动删除或浏览器清除。退出登录会隐藏私有作品，不会擦除本机副本。共享设备请在退出前检查和清理。',
              'Preferences, favorites, saved lessons and book text stay in this browser until removed. Signing out hides private creations without erasing local copies. On shared devices, review and remove copies before leaving.',
            )}
          </p>
          <button className="link" onClick={() => go('data')}>
            {t('管理本机数据', 'Manage data here')}
            <ArrowRight />
          </button>
          <p>
            {t(
              '本机保留最近打开的 12 项公开练习、实验和绘本及时间，可在“我的内容”清除。',
              'This browser keeps the last 12 public activities and books opened and their visit times. Clear them in My content.',
            )}
          </p>
          <h2>{t('声音与网站访问', 'Voices and visits')}</h2>
          <p>
            {t(
              '公开绘本和常用练习优先播放本站录音。其他内容使用设备语音，失败时浏览器可下载本站语音包并在本机合成。某些设备可能把要朗读的文字交给系统语音提供方。网站托管方可能记录 IP、访问时间与请求路径以保障运行。',
              'Public books and common activities use recordings. Other text can be spoken locally with a downloaded voice pack if the device voice fails. The browser may use a voice service, which may send text to a voice provider. Hosting logs may contain addresses, timestamps and request paths for site operations.',
            )}
          </p>
          <a href="/static/kb-speech-v1/SOURCE.txt" target="_blank" rel="noreferrer">
            {t('本机语音引擎源码和许可', 'Local speech engine source and license')} · eSpeak NG
          </a>
          <h2>{t('仅限站长的功能', 'Owner-only features')}</h2>
          <p>
            {t(
              '站长登录使用用户名与密码校验，服务端保存加盐密码哈希。会话 Cookie 最长 8 小时，退出立即撤销。没有公开注册或儿童账号。',
              'The owner signs in with a username and password. The service stores a salted password hash. A session cookie lasts up to eight hours and is revoked at sign-out. No public registration or child accounts.',
            )}
          </p>
          <p>
            {t(
              '启用 AI 时，主题、目标、虚构角色、年龄段、故事、插画要求和参考插图等必要素材会发送给 OpenAI。普通模板和练习不调用 AI。严禁上传儿童个人信息。',
              'For AI requests, necessary material such as topic, goal, fictional character, age band, text, art directions and reference illustration may be sent to OpenAI. Local templates and exercises do not use AI. Do not submit children’s personal information.',
            )}
          </p>
          <p>
            {t(
              'AI 输入草稿和进行中的任务标识暂存在当前标签页。为了在刷新后恢复，服务器暂存文字结果，本机确认保存后清除，最迟约一小时过期。生成调用明细保留不超过 30 天。角色卡等绘本元数据保留约 90 天。私人插图受登录保护，本机删除不会自动删掉服务器文件。可在“本机数据”单独删除服务器草稿和插画。超出管理期的图片可联系运营方申请删除。',
              'This tab keeps draft inputs and job IDs. The server buffers generated text until the browser confirms saving or for about an hour. Request records are kept up to 30 days, story metadata around 90 days. Generated illustrations require sign-in. Removing a local copy does not delete server files. Erase server files separately under Device data. Contact the operator for older files.',
            )}
          </p>
          <p>
            <a
              href="https://developers.openai.com/api/docs/guides/your-data"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('查看 OpenAI 的数据保留说明', 'OpenAI data retention policy')}
            </a>
          </p>
        </>
      )}
      <h2>{t('运营与联系', 'Operator & contact')}</h2>
      <p>
        沙河口区之言百货商贸行 · <Contact />
      </p>
      <p>
        {t(
          '如需更正或删除服务器内容、停用站长账号或反馈问题，请注明站点和作品标题，勿发送密码、密钥或孩子的个人信息。',
          'To correct or remove server content, disable the owner account or report a problem, include the site and the title. Never send passwords, keys or children’s personal data.',
        )}
      </p>
    </main>
  )
}

export function CreateHub({ ctx }) {
  const { t, go, live, owner } = ctx
  return (
    <main className="sheet creator">
      <Back ctx={ctx} />
      <h1>{live ? t('AI 创作', 'AI Studio') : t('家长备课', 'Plan a lesson')}</h1>
      <p className="subtitle">
        {live
          ? t(
              '从一个想法开始。先看文字，确认后再交给孩子。',
              'Start with an idea. Review the text before sharing with your child.',
            )
          : t(
              '选择模板，调整引导语。无需注册。',
              'Choose a template and adjust the prompts. No account needed.',
            )}
      </p>
      {live && <Quota ctx={ctx} />}
      <div className="creatorGrid">
        <button onClick={() => go('plan')}>
          <GraduationCap weight="duotone" />
          <strong>{live ? t('AI 备课', 'AI lesson') : t('模板备课', 'Use a template')}</strong>
          <span>
            {t(
              '先猜想，动手验证，再按需要拆成小步或挑战新情境。',
              'Make a prediction and experiment. Try a smaller step or a new challenge.',
            )}
          </span>
          <ArrowRight />
        </button>
        {live && (
          <button onClick={() => go('stories', 'new')}>
            <BookOpen weight="duotone" />
            <strong>{t('AI 绘本', 'AI storybook')}</strong>
            <span>
              {t(
                '选择主角，预览双语故事，再逐页绘图。',
                'Choose a character, edit a bilingual draft, then illustrate it.',
              )}
            </span>
            <ArrowRight />
          </button>
        )}
      </div>
      {!live && (
        <p className="notice">
          {t(
            '公开练习和模板免费。实时 AI 创作仅向已开通的站长账号开放。',
            'Public activities and templates are free. Live creation is a private owner feature.',
          )}
        </p>
      )}
      <button className="link" onClick={() => go('library')}>
        {t('我的内容', 'My content')}
        <ArrowRight />
      </button>
    </main>
  )
}
