import React, { useEffect, useState, useRef } from 'react'
import { UserCircle, SignOut, X, LockKey } from '@phosphor-icons/react'
import { request } from './catalog'

export function useOwner() {
  const [session, update] = useState(null)
  const generation = useRef(0)
  function set(value) {
    generation.current++
    update(value)
  }
  useEffect(() => {
    let alive = true
    function refresh() {
      const ticket = ++generation.current
      if (!document.hidden)
        request('session')
          .then((data) => {
            if (alive && ticket === generation.current) update(data.authenticated ? data : null)
          })
          .catch(() => {
            if (alive && ticket === generation.current) update(null)
          })
    }
    function clear() {
      set(null)
    }
    refresh()
    const timer = setInterval(refresh, 60000)
    window.addEventListener('kb-expired', clear)
    window.addEventListener('focus', refresh)
    return () => {
      alive = false
      clearInterval(timer)
      window.removeEventListener('kb-expired', clear)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return { session, set }
}

export function OwnerMenu({ ctx }) {
  const { t, owner, go } = ctx
  const modal = useRef(null)
  const [error, show] = useState(''),
    [busy, work] = useState(false)
  const current = owner.session
  async function submit(e) {
    e.preventDefault()
    const form = e.currentTarget
    if (busy) return
    work(true)
    show('')
    try {
      if (current) {
        await request('logout', {})
        owner.set(null)
        window.dispatchEvent(new Event('kb-expired'))
      } else {
        const data = await request('login', Object.fromEntries(new FormData(form)))
        owner.set(data)
      }
      form.reset()
      modal.current.close()
      go('plan')
    } catch (e) {
      show(
        e.status === 401
          ? t('用户名或密码不正确。', 'Check your username and password.')
          : e.status === 429
            ? t('尝试次数较多，请稍后再试。', 'Too many attempts. Please try later.')
            : t('登录服务暂不可用，请稍后重试。', 'Sign-in unavailable. Please try later.'),
      )
    } finally {
      work(false)
    }
  }
  return (
    <>
      <button
        className="ownerLink"
        onClick={() => {
          show('')
          modal.current.showModal()
        }}
      >
        <UserCircle />
        {current ? t('站长', 'Owner') : t('登录', 'Sign in')}
      </button>
      <dialog
        className="ownerBox"
        ref={modal}
        aria-label={t('站长登录', 'Owner sign-in')}
        onClose={() => modal.current.querySelector('form')?.reset()}
      >
        <div className="spread">
          <h2>{current ? current.username : t('站长登录', 'Owner sign-in')}</h2>
          <button className="ico" aria-label={t('关闭', 'Close')} onClick={() => modal.current.close()}>
            <X />
          </button>
        </div>
        <form onSubmit={submit}>
          {current ? (
            <p>
              {current.ai
                ? t('AI 私测已开启，只有此账号可使用。', 'Private AI access enabled for this account.')
                : t('本站已登录，实时生成未开放。', 'Signed in. Live generation is off on this site.')}
            </p>
          ) : (
            <>
              <p className="note">
                {t(
                  '仅限站长内测。公开内容无需登录。',
                  'Private pilot. Public lessons are available without signing in.',
                )}
              </p>
              <label>
                {t('用户名', 'Username')}
                <input name="username" required autoComplete="username" maxLength={80} />
              </label>
              <label>
                {t('密码', 'Password')}
                <input
                  name="password"
                  required
                  type="password"
                  autoComplete="current-password"
                  maxLength={256}
                />
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary">
            {current ? <SignOut /> : <LockKey />}
            {current ? t('退出登录', 'Sign out') : busy ? t('验证中…', 'Checking…') : t('登录', 'Sign in')}
          </button>
        </form>
      </dialog>
    </>
  )
}
