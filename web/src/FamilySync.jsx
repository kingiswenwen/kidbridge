import { Button, CheckField, TextField } from './Controls'
import React, { useState, useRef, useEffect } from 'react'
import { progressKey } from './courseProgress'
import { linked, exchange, newCode, snapshot } from './syncStorage.js'
import { aiEnabled } from './catalog'
import { learners } from './learning'
import { Confirm } from './Commons'

export function useFamilySync(learning, view, setAge) {
  const i = learning.index
  const [state, set] = useState({})
  const active = useRef(new Set())
  const selected = useRef(i)
  selected.current = i
  const channel = linked(i)
  const stateFor = state[i] || ''
  async function run(mode, code = '') {
    if (active.current.has(i)) return false
    active.current.add(i)
    const mark = (status) => set((old) => ({ ...old, [i]: status }))
    if (!['background', 'auto'].includes(mode)) mark('busy')
    try {
      const received = await exchange(i, mode, code.trim())
      if (received) {
        const settings = learning.reload()
        if (selected.current === i) setAge(settings[i].age)
        window.dispatchEvent(new Event('kb-library'))
        const current = snapshot(localStorage, i).lesson
        if (current)
          try {
            sessionStorage.removeItem(progressKey(current, i))
          } catch {}
      }
      mark(linked(i) ? 'ok' : '')
      return true
    } catch (e) {
      mark(
        e.status === 404
          ? 'missing'
          : e.status === 409
            ? 'conflict'
            : e.status === 429
              ? 'rate'
              : e.status === 413
                ? 'size'
                : ['size', 'code', 'changed', 'occupied', 'conflict'].includes(e.message)
                  ? e.message
                  : 'offline',
      )
      return false
    } finally {
      active.current.delete(i)
    }
  }
  useEffect(() => {
    if (!aiEnabled || !channel) return
    const canRead = ['family', 'library', 'home', 'data'].includes(view)
    const refresh = () => {
      if (!document.hidden && linked(i) && !['conflict', 'missing'].includes(stateFor))
        run(canRead ? 'auto' : 'background')
    }
    let timeout
    const schedule = () => {
      clearTimeout(timeout)
      timeout = setTimeout(refresh, 550)
    }
    schedule()
    const timer = setInterval(refresh, view === 'family' ? 10000 : 30000)
    window.addEventListener('online', schedule)
    window.addEventListener('kb-sync-step', schedule)
    window.addEventListener('visibilitychange', schedule)
    return () => {
      clearTimeout(timeout)
      clearInterval(timer)
      window.removeEventListener('online', schedule)
      window.removeEventListener('kb-sync-step', schedule)
      window.removeEventListener('visibilitychange', schedule)
    }
  }, [
    i,
    channel?.code,
    view,
    learning.data,
    learning.settings,
    stateFor === 'conflict',
    stateFor === 'missing',
  ])
  return { channel, run, status: stateFor }
}
export function FamilySync({ ctx }) {
  const { t, learning, sync } = ctx
  const [code, type] = useState('')
  const [show, reveal] = useState(false)
  const [consent, agree] = useState(false)
  const [ask, confirm] = useState('')
  const [copied, copy] = useState(false)
  if (!aiEnabled) return null
  const { channel, status, run } = sync
  const busy = status === 'busy'
  const feedback = {
    busy: t('正在同步…', 'Syncing…'),
    ok: t('已同步', 'Synced'),
    code: t('请核对完整同步码。', 'Check the full code.'),
    occupied: t(
      '请选空白代号，且不要重复连接同一同步码。',
      'Use an empty profile and a code not already linked here.',
    ),
    missing: t('未找到这份云端档案，请核对站点和同步码。', 'Profile unavailable. Check your site and code.'),
    offline: t(
      '同步未完成，本机可继续使用。请检查网络和存储。',
      'Sync incomplete. Check your connection and storage. Local use is unaffected.',
    ),
    rate: t('请稍后再同步。', 'Try again shortly.'),
    changed: t('本机刚有变化，请重新同步。', 'Local changes detected. Sync again.'),
    size: t('课程过大，未同步。', 'Lesson too large to sync.'),
    conflict: t(
      '两台设备都有更改。请选择保留哪一份。',
      'Both devices changed. Choose which version to keep.',
    ),
  }
  const actions = {
    disconnect: t('断开本机', 'Disconnect here'),
    delete: t('删除云端副本', 'Delete cloud copy'),
    pull: t('用云端覆盖本机', 'Keep cloud version'),
    push: t('用本机覆盖云端', 'Keep local version'),
  }
  return (
    <details className="syncCard">
      <summary>
        {t('跨设备同步', 'Sync across devices')} · {t(...learners[learning.index])} ·{' '}
        {channel ? t('已连接', 'Linked') : t('未开启', 'Off')}
      </summary>
      <p>
        {t(
          '同一站点的设备可同步年龄、预设兴趣、最近 5 次摘要和最近上过的 1 节已审核家庭 AI 课及进度。自填的兴趣目标、具体错答、原始提问、草稿和图片留在本机。',
          'Devices on this site can sync age, preset interests, five recent summaries and the latest approved family AI lesson played, including progress. Your interest goal, exact mistakes, original questions, drafts and images stay here.',
        )}
      </p>
      <p className="note">
        {t(
          '浏览器加密后上传，90 天未更新失效。同步码相当于钥匙，持有人可读取、修改或删除副本。只在家长自己的设备使用，勿分享。',
          'Encrypted before upload. Copies expire after 90 days without updates. Anyone with the code can read, edit or delete the copy. Keep it private on a guardian’s devices.',
        )}
      </p>
      {channel ? (
        <>
          <p>
            {t(
              '在另一台设备打开同一站点，选空白档案，输入此码连接。打开档案会自动更新，也可手动同步。',
              'On another device open this site, select an empty profile and enter this code. Profiles refresh automatically or on demand.',
            )}
          </p>
          {show && <code>{channel.code}</code>}
          <div className="actions">
            <Button variant="link" onClick={() => reveal(!show)}>
              {show ? t('隐藏同步码', 'Hide code') : t('查看同步码', 'Show code')}
            </Button>
            <Button
              variant="link"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(channel.code)
                  copy(true)
                } catch {
                  reveal(true)
                }
              }}
            >
              {copied ? t('已复制', 'Copied') : t('复制同步码', 'Copy code')}
            </Button>
            <Button loading={busy} variant="secondary" disabled={busy} onClick={() => run('sync')}>
              {t('立即同步', 'Sync now')}
            </Button>
          </div>
          <div className="actions">
            {(status === 'conflict' ? ['push', 'pull', 'disconnect'] : ['disconnect', 'delete']).map((k) => (
              <Button disabled={busy} key={k} variant="link" onClick={() => confirm(k)}>
                {actions[k]}
              </Button>
            ))}
          </div>
        </>
      ) : (
        <>
          <label className="consentLine">
            <CheckField type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} />
            {t(
              '我是监护人，同意将上述内容在本站加密同步。',
              'I am the guardian and agree to encrypted sync on this site.',
            )}
          </label>
          <Button
            variant="secondary"
            disabled={busy || !consent || !!code}
            onClick={async () => {
              if (await run('create', newCode())) reveal(true)
            }}
          >
            {t('为此档案生成同步码', 'Create a sync code')}
          </Button>
          <label className="learnerSelect">
            {t('已有同步码？请先选空白档案', 'Already have a code? Select an empty profile first')}
            <TextField
              type="password"
              autoComplete="off"
              maxLength={60}
              value={code}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <Button
            disabled={busy || !consent || !code.trim()}
            variant="secondary"
            onClick={async () => {
              if (await run('join', code)) type('')
            }}
          >
            {t('连接另一台设备', 'Link this device')}
          </Button>
        </>
      )}
      <p role="status">
        {feedback[status]} {channel && ' · v' + channel.version}
      </p>
      {ask && (
        <Confirm
          ctx={ctx}
          title={actions[ask]}
          label={actions[ask]}
          message={
            ask === 'delete'
              ? t(
                  '同一同步码将失效。已下载的本机内容保留。',
                  'This invalidates the code. Downloaded copies remain.',
                )
              : ask === 'disconnect'
                ? t('云端和本机内容保留。请先保管好同步码。', 'Both copies remain. Save the code first.')
                : t('被覆盖的档案更改无法恢复。', 'Overwritten profile changes cannot be recovered.')
          }
          close={() => confirm('')}
          confirm={() => {
            run(ask)
            confirm('')
          }}
        />
      )}
    </details>
  )
}
