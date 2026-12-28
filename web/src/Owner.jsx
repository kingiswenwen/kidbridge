import { resumeAfterLogin } from './access'
import React, { useEffect, useRef, useState } from 'react'
import {
  UserCircle,
  SignOut,
  LockKey,
  Eye,
  EyeSlash,
  Key,
  BookOpenText,
  ArrowRight,
} from '@phosphor-icons/react'
import { request } from './catalog'
import { ErrorNote, Dialog } from './Commons'
import { Quota } from './Quota'

// A display hint only. Private views always wait for a fresh cookie check.
function lastOwner() {
  try {
    return sessionStorage.getItem('kb-owner-present') === 'yes'
  } catch {
    return false
  }
}
export function useOwner() {
  const [status, setStatus] = useState({ pending: true, session: null, unreachable: false })
  const [checking, markChecking] = useState(false)
  const [login, showLogin] = useState(false)
  const counter = useRef(0)
  const epoch = useRef(0)
  const currentEpoch = epoch.current
  const channel = useRef(null)
  function set(session) {
    markChecking(false)
    if (!session) epoch.current++
    counter.current++
    try {
      sessionStorage.setItem('kb-owner-present', session ? 'yes' : 'no')
    } catch {
      /* optional */
    }
    setStatus((old) => ({
      pending: false,
      unreachable: false,
      session:
        session && old.session?.quota?.asOf > session.quota?.asOf
          ? { ...session, quota: old.session.quota }
          : session,
    }))
  }
  function clear() {
    set(null)
    showLogin(false)
  }
  function accept(data) {
    epoch.current++
    set(data?.authenticated ? data : null)
    showLogin(false)
    channel.current?.postMessage(data?.authenticated ? 'login' : 'logout')
  }
  async function refresh() {
    const revision = ++counter.current
    if (status.unreachable) markChecking(true)
    try {
      const data = await request('session', undefined, 9500)
      if (revision !== counter.current) return
      if (typeof data?.authenticated !== 'boolean') throw Error('Invalid session response')
      set(data.authenticated ? data : null)
    } catch {
      if (revision === counter.current) markChecking(false)
      // A temporary connection failure must not wipe a form or grant new access.
      if (revision === counter.current) setStatus((old) => ({ ...old, pending: false, unreachable: true }))
    }
  }
  useEffect(() => {
    function visible() {
      if (!document.hidden) refresh()
    }
    function expire() {
      clear()
      channel.current?.postMessage('logout')
    }
    refresh()
    try {
      channel.current = new BroadcastChannel('kb-owner-status')
      channel.current.onmessage = ({ data }) => (data === 'logout' ? clear() : visible())
    } catch {
      /* focus refresh also works without BroadcastChannel */
    }
    const tick = setInterval(visible, 60000)
    window.addEventListener('kb-expired', expire)
    window.addEventListener('online', visible)
    window.addEventListener('focus', visible)
    document.addEventListener('visibilitychange', visible)
    return () => {
      counter.current++
      clearInterval(tick)
      window.removeEventListener('kb-expired', expire)
      window.removeEventListener('online', visible)
      window.removeEventListener('focus', visible)
      document.removeEventListener('visibilitychange', visible)
      channel.current?.close()
    }
  }, [])
  return {
    ...status,
    checking,
    applyQuota(quota) {
      if (!quota || epoch.current !== currentEpoch) return
      setStatus((old) =>
        old.session && !(old.session.quota?.asOf > quota.asOf)
          ? { ...old, session: { ...old.session, quota } }
          : old,
      )
    },
    remembered: lastOwner(),
    login,
    showLogin,
    accept,
    refresh,
    isCurrent: () => !!status.session && epoch.current === currentEpoch,
  }
}
function SecretInput({ t, id, label, autoComplete = 'current-password', inputRef, change }) {
  const [shown, toggle] = useState(false)
  return (
    <div className="loginField">
      <label htmlFor={id}>{label}</label>
      <div className="passwordRow">
        <input
          id={id}
          ref={inputRef}
          name={id}
          required
          type={shown ? 'text' : 'password'}
          maxLength={256}
          autoComplete={autoComplete}
          onChange={change}
        />
        <button
          type="button"
          title={shown ? t('隐藏密码', 'Hide password') : t('显示密码', 'Show password')}
          aria-label={shown ? t('隐藏密码', 'Hide password') : t('显示密码', 'Show password')}
          aria-pressed={shown}
          onClick={() => toggle(!shown)}
        >
          {shown ? <EyeSlash /> : <Eye />}
        </button>
      </div>
    </div>
  )
}
export function ConnectionNotice({ ctx }) {
  const { owner, t } = ctx
  if (!ctx.aiCapable || !owner.unreachable) return null
  return (
    <aside className="connectionNotice" role="status">
      <div>
        <strong>{t('暂时连不上站点服务', 'Connection interrupted')}</strong>
        <p>
          {owner.session
            ? t(
                '用量还未更新，AI 创作已暂停。已有课程可以继续使用。',
                'Limits may be out of date. AI creation is paused. Saved lessons still work.',
              )
            : t(
                '暂时无法确认登录状态，私有作品已隐藏。本机内容没有被删除。',
                'We can’t check your sign-in. Private work is hidden. Your saved items are still here.',
              )}
        </p>
      </div>
      <button className="secondary" onClick={owner.refresh} disabled={owner.checking}>
        {owner.checking ? t('正在重连……', 'Reconnecting…') : t('重新连接', 'Reconnect')}
      </button>
    </aside>
  )
}

export function OwnerMenu({ ctx }) {
  const { t, owner, go } = ctx
  const password = useRef(null)
  const [error, show] = useState('')
  const [busy, work] = useState(false)
  const current = owner.session
  function close() {
    show('')
    owner.showLogin(false)
  }
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const body = Object.fromEntries(new FormData(form))
    work(true)
    show('')
    try {
      const data = await request('login', body, 15000)
      form.reset()
      owner.accept(data)
      if (!resumeAfterLogin(location.hash)) go(ctx.aiCapable && data.ai ? 'create' : 'account')
    } catch (e) {
      show(
        e.status === 401
          ? t('用户名或密码不正确，请重新输入密码。', 'Check your username and enter your password again.')
          : e.status === 429
            ? t(
                '尝试次数过多，请稍后再试。15 分钟内最多尝试 6 次。',
                'Too many attempts. Try again later. Up to 6 attempts in 15 minutes.',
              )
            : t('登录服务暂不可用，请稍后重试。', 'Sign-in unavailable. Please try later.'),
      )
      if (password.current) {
        password.current.value = ''
        password.current.focus()
      }
    } finally {
      work(false)
    }
  }
  if (!ctx.aiCapable && owner.unreachable && !current)
    return <span className="devicePreview">{t('本地预览', 'Local preview')}</span>
  if (!current && owner.unreachable && owner.remembered)
    return <span role="status">{t('等待连接', 'Waiting for a connection')}</span>
  if (owner.pending)
    return (
      <span
        className="skeleton accountPending"
        role="status"
        aria-label={t('正在检查登录状态', 'Checking sign-in')}
      >
        {owner.remembered ? t('账号', 'Account') : t('核对中……', 'Checking…')}
      </span>
    )
  return (
    <>
      {current ? (
        <button className="ownerLink" onClick={() => go('account')}>
          <UserCircle />
          {t('账号', 'Account')}
          <span className="verifiedName" title={current.username}>
            {current.username}
          </span>
        </button>
      ) : (
        <button
          className="ownerLink"
          onClick={() => {
            show('')
            owner.showLogin(true)
          }}
        >
          <LockKey />
          {t('站长入口', 'Owner sign-in')}
        </button>
      )}
      {owner.login && !current && (
        <Dialog title={t('站长登录', 'Owner sign-in')} t={t} close={close} busy={busy} className="ownerBox">
          <form onSubmit={submit} aria-busy={busy}>
            <p className="note">
              {t(
                '仅限站长内测，不开放注册。练习、实验和双语绘本无需登录。',
                'Owner pilot only. No registration. Play, explore and read without an account.',
              )}
            </p>
            <p className="accessSummary">
              {ctx.aiCapable
                ? t(
                    '登录后可查看本站 AI 备课和绘本的开通状态与名额。',
                    'Sign in to check AI lesson and book access and limits for this site.',
                  )
                : t('本站只提供本机模板和公开体验。', 'Local templates and public activities only.')}
            </p>
            <label htmlFor="username">{t('用户名', 'Username')}</label>
            <input
              id="username"
              name="username"
              data-first
              autoComplete="username"
              maxLength={80}
              required
              autoCapitalize="none"
              spellCheck={false}
              onChange={() => show('')}
            />
            <SecretInput
              t={t}
              id="password"
              label={t('密码', 'Password')}
              inputRef={password}
              change={() => show('')}
            />
            <ErrorNote>{error}</ErrorNote>
            <p className="note">
              {t(
                '连续多次失败会暂时限制登录。登录不会同步本机内容。',
                'Repeated failures temporarily limit sign-in. Content stays in this browser.',
              )}
            </p>
            <button disabled={busy} className="primary wide">
              <LockKey />
              {busy ? t('验证中……', 'Checking…') : t('登录', 'Sign in')}
            </button>
          </form>
          <button
            className="link"
            onClick={() => {
              close()
              go('privacy')
            }}
          >
            {t('查看隐私说明', 'Privacy notice')}
          </button>
        </Dialog>
      )}
    </>
  )
}

function ModelStatus({ ctx }) {
  const { t, owner } = ctx
  const [state, update] = useState(null)
  const [pending, wait] = useState(false)
  const session = owner.session
  if (!session?.models) return null
  async function verify() {
    if (pending) return
    wait(true)
    update(null)
    try {
      const result = await request('connection', {}, 19000)
      if (ctx.stillSigned()) {
        update(result)
        owner.refresh()
      }
    } catch {
      update({ reachable: false })
    } finally {
      wait(false)
    }
  }
  const personal = state?.ownerPlan ?? session.quota?.ownerPlan
  const textOnly = !!session.quota?.textOnly
  const blockedPlan =
    personal &&
    !personal.ready &&
    (personal.mode === 'plan' ||
      (personal.mode === 'plan_first' && !(personal.connected && personal.reason === 'plan_limit')))
  const success = state?.text && state.image && state.authenticated && !blockedPlan
  const status =
    state && (!success || textOnly)
      ? blockedPlan
        ? t(
            '订阅当前不可用。请在项目模型中检查授权，备课与故事文字暂不可用。',
            'Plan unavailable. Check access in Project Models before creating lessons or stories.',
          )
        : textOnly
          ? t(
              '已使用个人套餐继续备课和故事创作，插画暂不可用。',
              'Using your plan for lessons and stories. Illustration generation is paused.',
            )
          : !state.reachable
            ? t('连接失败，请检查本站服务和网络。', 'Connection failed. Check the site service and network.')
            : !state.authenticated
              ? t(
                  '未完成模型鉴权，请检查服务端授权。',
                  'The service could not authenticate. Check server access.',
                )
              : t('部分模型不可用，请检查模型配置。', 'A model is unavailable. Check configuration.')
      : ''
  return (
    <section className="modelStatus">
      <h2>{t('AI 服务', 'AI service')}</h2>
      <p>
        {personal?.mode === 'plan_first'
          ? t(
              '备课和绘本文字优先使用 ChatGPT 订阅，达到订阅用量上限后才用 API。插画使用图片 API。',
              'Lessons and stories use your ChatGPT plan first, switching to the API only at the plan limit. Illustrations use the image API.',
            )
          : personal?.mode === 'plan'
            ? t(
                '备课和故事使用个人 ChatGPT 套餐，插画使用 OpenAI API。',
                'Your ChatGPT plan handles text. Illustrations use the OpenAI API.',
              )
            : personal?.ready && personal.mode !== 'api'
              ? t(
                  '优先使用 OpenAI API。密钥失效或额度用尽时，站长的文字创作会使用个人 ChatGPT 套餐。',
                  'OpenAI API first. Your ChatGPT plan backs up owner text requests if the key or credits are unavailable.',
                )
              : t('本站通过 OpenAI API 生成。', 'This site uses the OpenAI API.')}
      </p>
      {personal && (
        <p role="status">
          {personal.mode === 'api'
            ? t('仅使用 API', 'API only')
            : personal.ready
              ? personal.active
                ? t('正在使用 ChatGPT 套餐', 'Using ChatGPT plan')
                : t('ChatGPT 备用已就绪', 'ChatGPT fallback ready')
              : personal.reason === 'plan_limit'
                ? personal.mode === 'plan_first' && personal.connected && !session.quota?.planReason
                  ? t(
                      '订阅文字额度暂用完，已切换到 API，插画单独计量',
                      'Plan text limit reached. Text uses the API. Images have their own allowance.',
                    )
                  : t(
                      'ChatGPT 文字订阅暂不可用，插画额度独立计算',
                      'ChatGPT text plan unavailable. Image limits are separate.',
                    )
                : personal.reason === 'not_linked'
                  ? t('ChatGPT 套餐尚未授权', 'ChatGPT plan not connected')
                  : t('请在站长工具检查 ChatGPT 授权', 'Check ChatGPT access in your owner tools')}
          {' · '}
          <a href="https://chatgpt.com/settings/usage" target="_blank" rel="noreferrer">
            {t('管理用量', 'Manage usage')}
          </a>
        </p>
      )}
      {session.features?.checkModels && (
        <>
          <div className="actions">
            <button className="secondary" disabled={pending} onClick={verify}>
              {pending ? t('检查中……', 'Checking…') : t('检查 AI 连接', 'Check AI connection')}
            </button>
            <span role="status">
              {success && !textOnly
                ? t(
                    'API 已认证，模型已列出。未测试生成。',
                    'API verified. Models listed. Generation was not tested.',
                  )
                : null}
            </span>
          </div>
          <ErrorNote>{status}</ErrorNote>
          <small>
            {t(
              '这里只查 API 模型列表和订阅状态。实际生成测试请在管理后台的「项目模型」中操作。',
              'Only checks the API model list and plan status. Test generation in Project Models in the admin dashboard.',
            )}
          </small>
        </>
      )}
    </section>
  )
}
export function Account({ ctx }) {
  const { t, owner, go } = ctx
  const [editing, edit] = useState(false)
  const [error, show] = useState('')
  const [busy, work] = useState(false)
  const current = owner.session
  async function logout() {
    show('')
    work(true)
    try {
      await request('logout', {}, 12000)
      owner.accept(null)
      go('home')
    } catch {
      show(t('尚未退出，请检查网络后重试。', 'Still signed in. Check your connection and retry.'))
    } finally {
      work(false)
    }
  }
  async function changePassword(event) {
    event.preventDefault()
    const { currentPassword, password, confirm } = Object.fromEntries(new FormData(event.currentTarget))
    show('')
    if (password !== confirm || password.trim().length < 12 || password === currentPassword) {
      show(
        t(
          '请输入相同的新密码，至少 12 个字符，且不能与旧密码相同。',
          'Enter matching new passwords of 12 or more characters, different from the old one.',
        ),
      )
      return
    }
    work(true)
    try {
      await request('password', { currentPassword, password }, 15000)
      owner.accept(null)
      go('home')
      owner.showLogin(true)
    } catch (e) {
      show(
        e.status === 429
          ? t('尝试次数过多，请稍后再试。', 'Too many attempts. Try later.')
          : t('未能修改密码，请检查原密码。', 'Could not update password. Check your current password.'),
      )
    } finally {
      work(false)
    }
  }
  if (!current)
    return (
      <main className="sheet">
        <h1>{t('站长账号', 'Owner account')}</h1>
        <p className="subtitle">
          {t(
            '公开内容可以直接体验，AI 创作暂限站长。',
            'Public activities are open to everyone. AI creation is a private pilot.',
          )}
        </p>
        <button className="primary" onClick={() => owner.showLogin(true)}>
          {t('站长登录', 'Owner sign-in')}
        </button>
      </main>
    )
  return (
    <main className="sheet account">
      <div className="spread">
        <h1>{t('账号', 'Account')}</h1>
        <button className="secondary" disabled={busy} onClick={logout}>
          <SignOut />
          {t('退出登录', 'Sign out')}
        </button>
      </div>
      <p className="subtitle">
        <b>{current.username}</b> ·{' '}
        {ctx.isInternational ? t('国际站', 'International site') : t('国内站', 'China site')}
      </p>
      {ctx.live ? (
        <>
          <ModelStatus ctx={ctx} />
          <Quota ctx={ctx} showPlanStatus={false} />
          {ctx.noLessons && ctx.noStories ? (
            <div className="actions">
              <button className="primary quotaLocked" disabled>
                <LockKey />
                {current.quota?.textRemaining === 0
                  ? t('AI 创作 · 本月文字额度已用完', 'AI creation · No text requests left this month')
                  : t('AI 创作暂不可用', 'AI creation unavailable')}
              </button>
              <button className="secondary" onClick={() => go('plan')}>
                {t('本机模板备课', 'Use a local template')}
              </button>
            </div>
          ) : (
            <button className="primary" onClick={() => go('create')}>
              {t('进入 AI 创作', 'Open AI Studio')}
              <ArrowRight />
            </button>
          )}
        </>
      ) : (
        <p className="notice">
          {t(
            '本站当前未开放实时生成，模板和已有作品仍可使用。',
            'Live creation is off. You can still use templates and saved content.',
          )}
        </p>
      )}
      <h2>{t('本机内容', 'On this device')}</h2>
      <p>
        {t(
          '登录验证的是站长权限。课程、绘本文字、收藏都保存在当前浏览器，不会自动同步到其他设备或另一站点。生成的插画由本站服务器提供。',
          'Sign-in verifies owner access. Lessons, book text and favorites are saved in this browser. They do not sync to other devices or domains. Generated illustrations are served from this site.',
        )}
      </p>
      <div className="actions">
        <button className="secondary" onClick={() => go('library')}>
          <BookOpenText />
          {t('我的内容', 'My content')}
        </button>
        <button className="link" onClick={() => go('data')}>
          {t('导出或删除本机内容', 'Export or remove local content')}
        </button>
      </div>
      <h2>{t('登录与隐私', 'Access & privacy')}</h2>
      <p>
        {t(
          '会话有效期为 8 小时。修改密码会退出本站所有设备，另一站密码不变。请勿在公用设备上保存密码。',
          'Sessions last 8 hours. Changing the password signs out every session on this site only. Avoid saving it on shared devices.',
        )}
      </p>
      <button className="link" onClick={() => go('privacy')}>
        {t('隐私与停用说明', 'Privacy and account closure')}
      </button>
      {' · '}
      {current.features?.password ? (
        <button
          className="link"
          onClick={() => {
            edit(!editing)
            show('')
          }}
        >
          <Key />
          {t('修改本站密码', 'Change password here')}
        </button>
      ) : (
        <p className="note">
          {t(
            '这是单一维护账号。请通过站点管理员处理改密或停用，不要通过邮件发送密码。',
            'For this single maintenance account, contact the operator to change credentials or disable access. Never email your password.',
          )}
        </p>
      )}
      {editing && (
        <form className="ownerBox" onSubmit={changePassword}>
          <SecretInput id="currentPassword" t={t} label={t('当前密码', 'Current password')} />
          <SecretInput
            id="password"
            t={t}
            autoComplete="new-password"
            label={t('新密码（至少 12 位）', 'New password (12+ characters)')}
          />
          <SecretInput
            id="confirm"
            t={t}
            autoComplete="new-password"
            label={t('确认新密码', 'Repeat new password')}
          />
          <button className="primary" disabled={busy}>
            {t('保存并重新登录', 'Save and sign in again')}
          </button>
        </form>
      )}
      <ErrorNote>{error}</ErrorNote>
    </main>
  )
}
