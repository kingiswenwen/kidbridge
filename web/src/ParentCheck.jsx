import React, { useState } from 'react'
import { ArrowLeft, Lock } from '@phosphor-icons/react'

const storageKey = 'kidbridge-web-parent-v1'
let validUntil = 0
document.addEventListener('visibilitychange', () => {
  if (document.hidden) validUntil = 0
})
async function derive(code, salt) {
  const source = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, [
    'deriveBits',
  ])
  const data = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new Uint8Array(salt), iterations: 210000, hash: 'SHA-256' },
    source,
    256,
  )
  return Array.from(new Uint8Array(data)).join('-')
}

// Device-local accidental touch guard. APIs separately enforce device and global limits.
export function ParentCheck({ ctx, children }) {
  const { t, go } = ctx
  const [open, unlock] = useState(() => Date.now() < validUntil)
  const [code, setCode] = useState(''),
    [again, confirm] = useState('')
  const [error, notify] = useState(''),
    [busy, wait] = useState(false)
  const setup = !localStorage.getItem(storageKey)
  async function enter(e) {
    e.preventDefault()
    if (busy) return
    wait(true)
    try {
      if (!/^\d{6}$/.test(code) || (setup && code !== again)) {
        notify(t('请输入相同的 6 位数字。', 'Use the same six digits.'))
        return
      }
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
      const salt = saved?.salt || Array.from(crypto.getRandomValues(new Uint8Array(16)))
      const hash = await derive(code, salt)
      if (saved && saved.hash !== hash) {
        notify(t('家长 PIN 不正确。', 'Check the parent PIN.'))
        return
      }
      if (!saved) localStorage.setItem(storageKey, JSON.stringify({ salt, hash }))
      validUntil = Date.now() + 600000
      unlock(true)
    } catch {
      notify(t('请允许本站使用本地存储。', 'Please allow storage on this browser.'))
    } finally {
      setCode('')
      confirm('')
      wait(false)
    }
  }
  if (open) return children
  return (
    <main className="sheet studio">
      <button className="back" onClick={() => go('stories')}>
        <ArrowLeft />
        {t('返回', 'Back')}
      </button>
      <h2>
        <Lock /> {setup ? t('设置本机家长 PIN', 'Set a parent PIN') : t('家长验证', 'Parent check')}
      </h2>
      <p>
        {t('仅用于避免误操作，不会发送给模型。', 'Helps prevent accidental use. Never sent to the model.')}
      </p>
      <form onSubmit={enter}>
        <label>
          {t('六位数字', 'Six digits')}
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        {setup && (
          <label>
            {t('确认 PIN', 'Confirm PIN')}
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={again}
              onChange={(e) => confirm(e.target.value)}
            />
          </label>
        )}
        <p role="alert">{error}</p>
        <button className="primary" disabled={busy}>
          {t('继续', 'Continue')}
        </button>
      </form>
    </main>
  )
}
