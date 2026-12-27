import { edition, validCover } from '../../server/taskBrief.mjs'
import React, { useState, useEffect, useRef } from 'react'
import { request, problemText } from './catalog'
import { validLesson, courseKey, safeList, updateItem } from './guide'
import { shelf, writeBook, mergeImages } from './library'

const key = (k) => 'kb-work-v2-' + k
export function draft(k) {
  try {
    return JSON.parse(sessionStorage.getItem(key(k)) || 'null')
  } catch {
    return null
  }
}
export function remember(k, value) {
  try {
    if (value) sessionStorage.setItem(key(k), JSON.stringify(value))
    else sessionStorage.removeItem(key(k))
    return true
  } catch {
    return false
  }
}
function record(k, value) {
  if (!remember('job-' + k, value)) throw new DOMException('Cannot save', 'QuotaExceededError')
  window.dispatchEvent(new Event('kb-work'))
}
export function trackImages(id, reviewKey) {
  record('images', { kind: 'images', id, reviewKey, at: Date.now(), state: 'running' })
}
export function finishImages(id, info) {
  const old = draft('job-images')
  if (old?.id === id && old.state === 'running' && !info.running)
    record('images', {
      id,
      kind: 'images',
      at: old.at,
      state: 'done',
      target: id,
      partial: info.urls.some((u) => !u) || !!info.message,
    })
}
export function clearForms() {
  for (const k of ['plan', 'current-plan', 'story']) remember(k, null)
}
function save(job, data) {
  if (job.kind === 'story') {
    const id = data.storyId
    if (!shelf().some((b) => b.id === id)) {
      const form = job.form
      writeBook(
        {
          id,
          generationId: job.id,
          edition: job.edition,
          title: data.title,
          english: data.english,
          name: form.name,
          settings: form,
          style: form.style,
          bilingual: true,
          ageGroup: form.age >= 5 ? '5-6' : '3-4',
          createdAt: job.at,
          started: false,
          pages: data.scenes.map((p) => ({ ...p, imageUrl: '' })),
        },
        { create: true },
      )
    }
    return id
  }
  if (
    job.form.edition === edition &&
    (data.edition !== edition || data.origin !== 'model' || !validCover(data.cover) || !data.title)
  )
    throw Error('Model result was not verified')
  const b = {
    ...job.form,
    origin: data.origin,
    edition: data.edition,
    cover: data.cover,
    generationId: job.id,
    createdAt: job.at,
    coach: data.coach,
    scene: data.scene,
    tasks: data.tasks,
    title: data.title,
    illustration: data.illustration,
    lines: data.lines,
  }
  if (!b.coach?.paths || !validLesson(b)) throw Error('invalid')
  if (!safeList(courseKey).some((row) => row?.id === b.id)) updateItem(courseKey, b)
  return b.id
}
const readJobs = () => ['story', 'plan', 'images'].map((k) => draft('job-' + k)).filter(Boolean)
export function useGeneration(owner, go, view, item) {
  const [jobs, setJobs] = useState(readJobs)
  const [retry, check] = useState(0)
  const [trouble, error] = useState({})
  const latest = useRef(owner)
  latest.current = owner
  useEffect(() => {
    const sync = () => setJobs(readJobs())
    window.addEventListener('kb-work', sync)
    return () => window.removeEventListener('kb-work', sync)
  }, [])
  const signed = !!owner.session
  const running = jobs
    .filter((j) => j.state === 'running')
    .map((j) => j.id)
    .join()
  useEffect(() => {
    if (!signed) return
    let active = true
    const timers = []
    async function poll(job) {
      const { kind, id } = job
      const valid = () =>
        active &&
        owner.isCurrent() &&
        draft('job-' + kind)?.id === id &&
        draft('job-' + kind)?.state === 'running'
      if (!valid()) return
      const later = (ms) => timers.push(setTimeout(() => poll(job), ms))
      try {
        if (kind === 'images') {
          if (view === 'studio' && item === id) return
          const info = await request('images?storyId=' + encodeURIComponent(id), undefined, 12000)
          if (!valid()) return
          const b = shelf().find((b) => b.id === id)
          if (!b) {
            record(kind, null)
            return
          }
          latest.current.applyQuota(info.quota)
          if (!info.started && Date.now() - job.at < 15000) return later(1200)
          const next = mergeImages(b, info)
          if (JSON.stringify(b) !== JSON.stringify(next)) writeBook(next)
          if (info.running) return later(2000)
          finishImages(id, info)
        } else {
          const info = await request('jobs?id=' + encodeURIComponent(id), undefined, 12000)
          if (!valid()) return
          error((old) => (old[id] ? { ...old, [id]: false } : old))
          latest.current.applyQuota(info.quota)
          if (info.state === 'running') return later(1300)
          if (info.id !== id || info.kind !== kind) throw Error('Mismatched job')
          if (info.state === 'done') {
            if (info.charge && info.charge.settlement !== 'spent') throw Error('Unsettled result')
            const target = save(job, info.data)
            record(kind, { kind, id, state: 'done', target, at: Date.now() })
            request('ack', { id }, 12000)
              .then(() => latest.current.refresh())
              .catch(() => {})
            if (kind === 'story') remember('story', null)
            if (location.hash === job.route) go(kind === 'story' ? 'studio' : 'outline', target)
          } else if (info.state === 'saved') record(kind, null)
          else
            record(kind, {
              kind,
              id,
              state: 'failed',
              charge: info.charge,
              error: info.error || { status: 503, message: '生成已中断或结果已过期，请检查已有作品。' },
            })
        }
        latest.current.refresh()
      } catch (e) {
        if (!valid()) return
        if (e.status === 404 && Date.now() - job.at < 20000) return later(1200)
        error((old) => ({ ...old, [id]: true }))
        if ((!e.status || e.status >= 500) && e.name !== 'QuotaExceededError') later(6000)
      }
    }
    for (const job of readJobs()) if (job.state === 'running') timers.push(setTimeout(() => poll(job), 500))
    return () => {
      active = false
      timers.forEach(clearTimeout)
    }
  }, [signed, running, retry, view, item])
  function busy(kind) {
    return signed && jobs.some((j) => j.kind === kind && j.state === 'running')
  }
  function start(kind, input, form) {
    if (!owner.isCurrent() || !owner.session.features?.jobs) throw Error('incompatible')
    if (draft('job-' + kind)?.state === 'running') return
    const id = crypto.randomUUID()
    record(kind, { kind, id, form, edition, route: location.hash, state: 'running', at: Date.now() })
    // Only this deliberate action may start work. A lost reply only triggers status reads.
    request('jobs', { id, kind, input }, 20000)
      .then(() => latest.current.refresh())
      .catch((e) => {
        if (
          !owner.isCurrent() ||
          draft('job-' + kind)?.id !== id ||
          draft('job-' + kind)?.state !== 'running'
        )
          return
        if (e.status >= 400 && e.status < 500 && e.status !== 401)
          record(kind, { kind, id, state: 'failed', error: { status: e.status, message: e.message } })
      })
  }
  return {
    view,
    item,
    jobs: signed ? jobs : [],
    busy,
    start,
    trouble,
    check() {
      error({})
      check((n) => n + 1)
    },
  }
}
export function JobNotice({ ctx }) {
  const { t, go, generation: g } = ctx
  const last = g.jobs.filter((j) => j.state === 'done').sort((a, b) => b.at - a.at)[0]
  return g.jobs
    .filter(
      (j) =>
        j.state !== 'done' ||
        (j === last &&
          Date.now() - j.at < 3600000 &&
          (j.target === g.item || g.view === 'library' || g.view === 'create' || g.view === 'home')),
    )
    .map((j) => {
      const busy = j.state === 'running'
      const name =
        j.kind === 'story'
          ? t('绘本文字', 'Story')
          : j.kind === 'images'
            ? t('插画', 'Illustrations')
            : t('AI 备课', 'AI lesson')
      const problem = busy && g.trouble[j.id]
      return (
        <div role="status" key={j.id} className="jobNotice">
          <strong>
            {name}
            {j.kind !== 'images' ? ' #' + j.id.slice(0, 8) : ''} ·{' '}
            {problem
              ? t('暂时无法核对或保存，未重复提交', 'Could not check or save. No duplicate request sent.')
              : busy
                ? t('生成中，刷新可继续查看', 'Generating. Progress survives reload.')
                : j.state === 'failed'
                  ? problemText(j.error, t)
                  : j.partial
                    ? t('待续画或核对', 'Review remaining pages')
                    : t('已保存', 'Saved')}
          </strong>{' '}
          {j.state === 'failed' && j.charge?.settlement === 'returned' && (
            <p>
              {t(
                '本次未生成新草稿。作品名额已释放，已计 ' +
                  j.charge.requests +
                  ' 次文字请求。重新生成将发起新请求。',
                'No new draft. Slot released. Text requests counted: ' +
                  j.charge.requests +
                  '. Generating again makes a new request.',
              )}
            </p>
          )}
          {problem && (
            <button className="link" onClick={g.check}>
              {t('再查进度', 'Check again')}
            </button>
          )}
          {(j.target || j.kind === 'images') && g.item !== (j.target || j.id) && (
            <button
              className="link"
              onClick={() => go(j.kind === 'plan' ? 'outline' : 'studio', j.target || j.id)}
            >
              {t('打开作品', 'Open work')}
            </button>
          )}
          <button className="link" onClick={() => go('library')}>
            {t('我的内容', 'My content')}
          </button>
          {(!busy || problem) && (
            <button
              className="link"
              onClick={() => {
                if (
                  !busy ||
                  window.confirm(
                    t(
                      '停止追踪将无法自动收回结果，服务器可能仍在生成。',
                      'Stop tracking? This may lose the result of a running job.',
                    ),
                  )
                )
                  record(j.kind, null)
              }}
            >
              {busy ? t('停止追踪', 'Stop tracking') : t('关闭', 'Dismiss')}
            </button>
          )}
        </div>
      )
    })
}
