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
import { contact, region, preferences, courseKey, bookKey } from './guide'
import { currentBook } from './library'
import { clearLocal, shelf } from './library'
import { Back, Confirm, ErrorNote } from './Commons'
import { Quota } from './Quota'

const cn = region === 'domestic'
const nav = [
  ['about', '家长指南', 'Family guide'],
  ['privacy', '隐私与儿童信息', 'Privacy & children'],
  ['terms', '使用说明', 'Terms of use'],
  ['data', '本机数据', 'Device data'],
]
function Contact() {
  return <a href={'mailto:' + contact}>{contact}</a>
}
export function Footer({ ctx, compact = false }) {
  const { t, go } = ctx
  const release = document.querySelector('meta[name=kidbridge-release]')?.content
  return (
    <footer className={compact ? 'siteFooter detailFooter' : 'siteFooter'}>
      <div className="footerRow">
        <strong>
          {cn ? t('彩虹桥 · 国内站', 'KidBridge · China') : t('彩虹桥 · 国际站', 'KidBridge · International')}
        </strong>
        {release && (
          <span title={release} className="releaseTag">
            {t('版本', 'Version')} {release.slice(0, 7)}
          </span>
        )}
      </div>
      {!compact && (
        <div className="footerSession">
          <OwnerMenu ctx={ctx} />
          {ctx.live && (
            <button onClick={() => go('create')}>
              {ctx.noLessons && ctx.noStories
                ? t('额度和免费工具', 'Limits and free tools')
                : t('站长 AI 创作', 'Owner AI Studio')}
            </button>
          )}
        </div>
      )}
      <div className="footerRow footerLinks">
        {nav
          .filter(([id]) => !compact || id !== 'data')
          .map(([id, zh, en]) => (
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
          © {new Date().getFullYear()}{' '}
          {t('沙河口区之言百货商贸行', 'Shahekou District Zhiyan General Merchandise Trading Firm')}{' '}
          {ctx.en && <span lang="zh-CN">（沙河口区之言百货商贸行）</span>}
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
  const { t, go, owner } = ctx
  const books = [...ctx.books, ...ctx.legacyLessons]
  const [notice, set] = useState('')
  const [ask, open] = useState(false)
  const signed = !!owner.session
  const list = signed ? shelf() : []
  const hasData =
    books.length +
    list.length +
    ctx.favorites.length +
    Number(!!ctx.age || !!preferences().language) +
    Number(!!ctx.learning.settings?.some((row) => row.age || row.interest)) +
    Number(!!ctx.learning.data?.some((rows) => rows.length))
  function exportLocal() {
    try {
      const data = JSON.stringify(
        {
          version: 2,
          lessons: books,
          books: list,
          favorites: ctx.favorites,
          learning: ctx.learning.data,
          learnerPreferences: ctx.learning.settings,
          preferences: preferences(),
          ...(signed && {
            originals: { courses: localStorage.getItem(courseKey), books: localStorage.getItem(bookKey) },
          }),
        },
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
          '在此管理本机内容。清除本机数据会断开同步，云端副本需在学习档案单独删除。国内和国际站互不共享。',
          'Clearing this browser disconnects sync. Delete cloud copies separately in Profiles. Regions are separate.',
        )}
      </p>
      <p className="note">
        {t(
          '备份含此浏览器可见的新版与旧版原件。私人插图保留在本站服务器，导出文件仅包含图片地址。',
          'Export includes current and earlier records visible in this browser. Private images stay on this server. The backup contains their addresses only.',
        )}
      </p>
      <p className="note">
        {t('旧版隔离清单', 'Earlier records in review')} · {ctx.legacyLessons.length} {t('节课', 'lessons')}
        {signed && ' · ' + list.filter((b) => !currentBook(b)).length + t(' 本绘本', ' books')}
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
      <button className="link" onClick={() => go('family')}>
        {t('管理学习档案', 'Manage learning profiles')}
      </button>
      <ServerFiles ctx={ctx} />
      <h2>{t('清理此浏览器', 'Clear this browser')}</h2>
      <p>
        {signed
          ? t(
              '删除本站本机的课程、绘本、学习摘要、收藏和偏好。不会删除账号、服务器插画或其他设备的数据。',
              'Remove lessons, books, practice summaries, bookmarks and preferences here. The account, server illustrations and other devices are unaffected.',
            )
          : t(
              '只清除本机家庭课、模板课、学习摘要、收藏和偏好。站长的私有作品与旧版数据不会被删除。',
              'Remove local family lessons, templates, practice summaries, favorites and preferences. Private owner content and earlier site data stay intact.',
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
    <main className={'sheet article' + (view === 'about' ? ' familyGuide' : '')}>
      <Back ctx={ctx} />
      <h1>{t(row[1], row[2])}</h1>
      {view === 'data' && <DataControls ctx={ctx} />}
      {view === 'about' && (
        <>
          <p>
            {t(
              '彩虹桥为 3–7 岁孩子和家长提供免费、无广告的练习、双语绘本和动手实验。无需孩子注册或填写真实信息。',
              'KidBridge offers free, ad-free activities, hands-on experiments and bilingual stories for ages 3–7. Children do not need accounts or personal details.',
            )}
          </p>
          <section className="parentPaths">
            <h2>{t('从一次小发现开始', 'Start with one small discovery')}</h2>
            <ol>
              <li>
                <b>{t('先猜', 'Predict')}</b>
                {t(
                  '问“你觉得会发生什么？”让孩子选，也可以回答“我还不确定”。',
                  'Ask “What do you think will happen?” Let your child choose or say “I’m not sure yet.”',
                )}
              </li>
              <li>
                <b>{t('再试', 'Try')}</b>
                {t(
                  '让孩子自己点。卡住时点“提示”，看完示范再自己接着做。',
                  'Give your child a turn. Use Hint if needed, watch one move and let them try again.',
                )}
              </li>
              <li>
                <b>{t('讲一讲', 'Explain')}</b>
                {t(
                  '请孩子指给你看哪儿变了，再让孩子教你做一次。',
                  'Ask what changed. Your child can point to the difference or show you how to do it.',
                )}
              </li>
            </ol>
            <div className="actions">
              <button className="primary" onClick={() => go('inquiry', 'paint')}>
                {t('试试调颜色', 'Try mixing colors')}
                <ArrowRight />
              </button>
              <button className="secondary" onClick={() => go('subjects')}>
                {t('按年龄选练习', 'Browse by age')}
              </button>
            </div>
          </section>
          <h2>{t('朗读与跟读', 'Listening and speaking')}</h2>
          <p>
            {t(
              '试玩时点小喇叭听题。绘本可以单页朗读，也能连续听，随时可暂停或停止。跟读不需要打开麦克风，不录音、不打分。',
              'Tap a speaker to hear a trial prompt. In a book, read one page or listen continuously. Pause or stop anytime. Speaking practice uses no microphone, recordings or scores.',
            )}
          </p>
          <section className="guidePlan">
            <h2>{t('家长先看，再交给孩子', 'Review before handing over')}</h2>
            <p>
              {t(
                '样课、练习和模板免费，不用登录。首页可按平均分难点组课，云端 AI 试用以首页名额为准。请先核对题目、答案和插图，在“我的内容”里点“直接试玩”。',
                'Samples, activities and templates are free without sign-in. Plan a sharing lesson on Home, where you can check cloud trial availability. Check the questions, answers and pictures, then choose Try lesson in My content.',
              )}
            </p>
            <div className="guideActions">
              {ctx.noLessons ? (
                <button className="primary quotaLocked" disabled>
                  {t('AI 备课暂不可用', 'AI lessons unavailable')}
                </button>
              ) : (
                <span className="guideAccess" role="status">
                  {ctx.aiCapable && ctx.owner.pending
                    ? t('正在核对备课权限……', 'Checking access…')
                    : ctx.live
                      ? t('AI 备课已开放', 'AI lessons available')
                      : t('免费模板无需登录', 'Free templates need no sign-in.')}
                </span>
              )}
              <button className="link" onClick={() => go('plan')}>
                {ctx.noLessons ? t('免费模板备课', 'Use a free template') : t('去备课', 'Plan a lesson')}
                <ArrowRight />
              </button>
            </div>
          </section>
          <h2>{t('保存在这台设备上', 'What stays on this device')}</h2>
          <p>
            {t(
              '只在本浏览器记录最近打开的公开活动，家长可在学习档案开启同站跨设备同步。登录暂时失败时，私有作品会隐藏，重连后再查看。',
              'Recent public activities stay in this browser. Guardians can link devices on the same site in Profiles. If we cannot check your sign-in, private items stay hidden until you reconnect.',
            )}
          </p>
          <div className="guideActions">
            <a className="guidePrivacy" href="#privacy">
              <span>{t('查看隐私与儿童信息说明', 'Read about privacy and children')}</span>
              <ArrowRight />
            </a>
          </div>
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
          <h2>{t('价格、试用与退款', 'Pricing, trial and refunds')}</h2>
          <p>
            {t(
              '当前家庭版 ' +
                (cn ? '¥0' : 'US$0') +
                '。平均分智能组课、练习、报告和已保存课程可重复使用。云端 AI 可根据自写问题设计新课与引导语，服务状态以首页为准。',
              'Family access costs ' +
                (cn ? 'CN¥0' : 'US$0') +
                '. Repeat on-device sharing lessons, activities, reports and saved lessons. When Home shows the service is available, cloud AI designs a new lesson and guidance for your question.',
            )}
          </p>
          <p>
            {ctx.familyTrial.state === 'checking'
              ? t('正在核对试用状态……', 'Checking trial status…')
              : ctx.familyTrial.acceptance
                ? t(
                    '开放测试期间可反复生成，不限课次。短时密集提交会暂停，请等待当前任务完成。没有绑卡、订阅或自动扣款，也没有需办理退款的付费订单。如发现异常扣款请联系页末邮箱。',
                    'During open testing you can create repeat lessons at no charge. Wait for each job to finish. A burst of requests may pause submissions. No cards, subscriptions, automatic charges or paid orders to refund. Report unexpected charges via the email below.',
                  )
                : t(
                    '同一浏览器在本站每 28 天可成功试用 1 节云端课。失败释放课程名额，最多提交 3 次。同一网络 24 小时最多提交 4 次，另受全站预算限制。无绑卡、订阅或自动扣款。当前没有付费订单，无需办理退款。遇到异常扣款请联系页末邮箱，不要发送银行卡信息。',
                    'One successful cloud lesson per browser per site in 28 days, up to three submissions. Failures release the lesson slot. Four submissions per network per 24 hours and a site budget apply. No cards, subscriptions or recurring charges. There are no paid orders to refund. Report unexpected charges via the email below without card details.',
                  )}
          </p>
          <p>
            {t(
              '公开内容可直接体验，建议家长陪伴。年龄和时间为选课参考，请根据孩子的兴趣调整或休息。',
              'Public content is open without sign-in. Explore together, adapt suggested ages and durations, and pause whenever needed.',
            )}
          </p>
          <section className="learnerPrefs priceCard">
            <h2>{t('家庭课包 · 测试价预览', 'Family plans · Price preview')}</h2>
            <h3>
              {t('免费体验', 'Free access')} · {cn ? '¥0' : 'US$0'}
            </h3>
            <p>
              {t(
                '样课、本机练习、家长报告和已存课重玩免费。开放测试期间，单节 AI 专属课可重复生成，无需绑卡。',
                'Samples, local activities, reports and replay are free. Create individual AI lessons repeatedly during open testing. No card required.',
              )}
            </p>
            <h3>
              {t('家庭四课包', 'Family four-pack')} · {cn ? '¥9.90' : 'US$1.99'}{' '}
              {t('一次性 · 未开售', 'once · Not for sale')}
            </h3>
            <p>
              {t(
                '拟含 4 节连续 AI 课。围绕同一难点，依次找出错法、换教具拆解、换情境独立做、隔天复习，最后对照四次变化。失败不占课次，不自动续费。',
                'Four planned AI lessons on one skill. Identify an error, try a different tool, solve a new example independently and review the next day. Compare progress across all four. Failed lessons would not count. No automatic renewal.',
              )}
            </p>
            <details>
              <summary>{t('看一组课的例子', 'See an example sequence')}</summary>
              <ol>
                {[
                  t(
                    '用火车站钟面找出 3:30 读错在哪。',
                    'Find the misread hand at 3:30 on the station clock.',
                  ),
                  t('从 3:00 拨到 3:30，观察短针。', 'Move from 3:00 to 3:30 and watch the short hand.'),
                  t('独立拨出下一班车的 4:30。', 'Set the next departure to 4:30 independently.'),
                  t(
                    '隔天再看 5:30，比较提示次数与错法。',
                    'Revisit 5:30 the next day. Compare errors and hints.',
                  ),
                ].map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ol>
            </details>
            <h3>{t('付款和退款', 'Payment and refunds')}</h3>
            <p>
              {t(
                '测试期间不收款、不绑卡，无付费订单可退。四课包价格和权益为试评方案。拟支持未使用整包退款，生成失败不扣课。正式售价、退款期限和办理渠道将在开售前公布。',
                'No payment or card is taken during testing, so there are no paid orders to refund. The pack and price are proposals. A full refund for unused packs is proposed. Final pricing, refund window and process will be published before sales open.',
              )}
            </p>
            <p>
              {t('发现异常扣款请联系 ', 'Report unexpected charges to ')}
              <Contact />
              {t('，请勿发送银行卡信息。', '. Do not send card details.')}
            </p>
          </section>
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
              '云端 AI 试用仅供监护人备课。文字、译文和画面都可能有误，请成人先核对，尤其是科普内容。不要提交真实姓名、联系方式、照片、他人的隐私或未经允许的作品。',
              'Cloud trials are for guardians only. Check facts, translations and art before sharing with a child. Do not submit real names, contacts, photos, personal details or unauthorized works.',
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
              '家庭互动课按本机代号分别保存试播和正式课进度，包括完成或跳过的步骤，重开可继续。删除课程可清除进度，学习摘要在档案中另行清除。加减法和钟表每阶段最多记 6 个不同的已提交错答，具体错答只留本机，随摘要清除。',
              'Family lessons save preview and class progress separately by local profile, including completed and skipped steps. Delete a lesson to clear progress. Clear learning summaries separately in Profiles. For arithmetic and clocks, up to six distinct wrong checks per stage stay in the local summary only.',
            )}
          </p>
          <p>
            {t(
              '公开练习不用登录。彩虹桥不要求儿童账号，不开启摄像头或麦克风。课堂按本次操作调整，家庭 AI 课会在本机记录学习摘要。',
              'Public activities do not require sign-in, child accounts, microphones or cameras. Activities adapt during play. Family AI practice summaries are saved in this browser.',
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
          <p>
            {t(
              '编辑档案或确认家庭 AI 课时，本浏览器会记住代号对应的年龄和预设兴趣。家庭 AI 课的错法和完成情况自动更新到最近 5 次摘要，包含试播标记、起始策略、提示次数、教学目标、教法和各阶段错法类别。试播不计入独立完成次数。共用设备可见，可在学习档案清除，或在本机数据导出。只有家长确认的问题、可见教学目标（含所选兴趣和建议）、年龄段和语言会用于生成。',
              'Editing a profile or confirming a family AI lesson saves age and preset interests in this browser. Family AI activities automatically update the last five summaries with preview status, initial strategy, hint count, teaching targets, approach, error categories and progress. Previews do not count toward independent progress. Shared-device users can see summaries. Clear them in Profiles or export under Device data. Generation uses the confirmed question, visible goal (including selected interests and suggestions), age band and language.',
            )}
          </p>
          <h2>{t('可选的跨设备同步', 'Optional device sync')}</h2>
          <p>
            {t(
              '默认关闭。监护人可在学习档案为单个代号开启，同站配对后同步年龄、预设兴趣、最近 5 次摘要、最近上过的 1 节已审核家庭 AI 课与进度。浏览器加密后保存到本站，90 天无更新后失效。同步码存在已连接的浏览器，持码人可读取、改写或删除副本。断开不会删除副本，删除云端不会擦除已下载的本机内容。',
              'Off by default. A guardian can link one profile on this site. Age, preset interest, five summaries and the last approved family AI lesson played with progress are encrypted in the browser before upload. Copies expire after 90 days without updates. Anyone holding the code stored in a linked browser can read, change or remove the copy. Disconnecting keeps it. Deleting it does not remove downloaded copies.',
            )}
          </p>
          <h2>{t('声音与网站访问', 'Voices and visits')}</h2>
          <p>
            {t(
              '公开绘本和常用练习优先播放本站录音。无录音的预览会提前准备本站语音包，在本机合成。其他内容可使用设备语音或本地合成。某些设备可能把要朗读的文字交给系统语音提供方。网站托管方可能记录 IP、访问时间与请求路径以保障运行。',
              'Public books and common activities use recordings. Previews without recordings can preload a voice pack for local speech. Other activities may use the device voice or local synthesis. The browser may use a voice service, which may send text to a voice provider. Hosting logs may contain addresses, timestamps and request paths for site operations.',
            )}
          </p>
          <a href="/static/kb-speech-v1/SOURCE.txt" target="_blank" rel="noreferrer">
            {t('本机语音引擎源码和许可', 'Local speech engine source and license')} · eSpeak NG
          </a>
          <h2>{t('家庭组课与云端试用', 'Family lessons and cloud trials')}</h2>
          <p>
            {t(
              '本机平均分组课不上传问题。云端试用需监护人单独确认，只把问题、目标、年龄段和授课语言作为教学输入发给 OpenAI。请勿输入任何个人信息。草稿和成课保存在本浏览器，共用设备可见。服务端暂存结果至确认保存或约一小时。',
              'Local sharing plans stay on this device. For cloud lessons, a guardian confirms sending only the question, goal, age band and lesson language to OpenAI as lesson inputs. Omit personal information. Drafts and lessons are visible on this browser. Server results expire on save confirmation or after about one hour.',
            )}
          </p>
          <p>
            {t(
              '试用使用 28 天的随机 Cookie 区分浏览器。本站使用网络地址的加密摘要限流，保留不超过两天。任务标识、输入摘要与用量明细保留不超过 30 天。本机数据清除不会重置试用。',
              'Trials use a random 28-day cookie. A keyed digest of the network address limits requests for up to two days. Job IDs, input digests and usage records are retained for up to 30 days. Removing saved lessons does not reset the trial.',
            )}
          </p>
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
  const { t, go, live } = ctx
  const freeOnly = !live || ctx.noLessons
  const booksBlocked = ctx.noStories
  return (
    <main className="sheet creator">
      <Back ctx={ctx} />
      <h1>
        {live && !(freeOnly && booksBlocked) ? t('AI 创作', 'AI Studio') : t('家长备课', 'Plan a lesson')}
      </h1>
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
          <strong>{freeOnly ? t('免费模板备课', 'Use a free template') : t('AI 备课', 'AI lesson')}</strong>
          <span>
            {freeOnly
              ? t(
                  '选一个主题和目标，保存到本机后就能试玩。',
                  'Choose a topic and a goal. Save the lesson in this browser and try it.',
                )
              : t(
                  '先猜想，动手验证，再按需要拆成小步或挑战新情境。',
                  'Make a prediction and experiment. Try a smaller step or a new challenge.',
                )}
          </span>
          <ArrowRight />
        </button>
        {live && (
          <button onClick={() => go('stories', booksBlocked ? 'mine' : 'new')}>
            <BookOpen weight="duotone" />
            <strong>{booksBlocked ? t('我的绘本', 'My books') : t('AI 绘本', 'AI storybook')}</strong>
            <span>
              {booksBlocked
                ? t(
                    '暂不能新建，仍可查看本机保存的作品。',
                    'New books are unavailable. Open books saved here.',
                  )
                : t(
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
            '公开练习和模板免费。从首页查看家庭 AI 试用名额。',
            'Public activities and templates are free. Check Home for family AI trial availability.',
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
