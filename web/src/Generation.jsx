import { Button } from './Controls'
import { Confirm } from './Commons'
import { edition, validCover } from '../../server/taskBrief.mjs'
import { countFor } from '../../server/countLesson.mjs'
import React, { useState, useEffect, useRef } from 'react'
import { request, problemText, aiEnabled } from './catalog'
import { validLesson, courseKey, safeList, updateItem, parseRoute } from './guide'
import { verifiedFamily } from './contentPolicy'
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
// Resume only a request submitted by this learner in this tab and UI language.
// An older ticket without this context may still be polled, never guessed.
export function familyDraft(job, learner, english) {
  const { form, options } = job || {}
  if (
    job?.family !== true ||
    job.kind !== 'plan' ||
    !['running', 'failed'].includes(job.state) ||
    !options ||
    options.learner !== learner ||
    options.english !== english ||
    form?.familyTrial !== true ||
    form.edition !== edition ||
    typeof form.topic !== 'string' ||
    typeof form.custom !== 'string' ||
    typeof form.en !== 'boolean' ||
    ![3, 4, 5, 6, 7].includes(form.ageYears) ||
    ![0, 1, 2].includes(form.teachingStyle) ||
    typeof options.interestGoal !== 'string' ||
    !['useInterest', 'useNext', 'include', 'editOptions'].every((k) => typeof options[k] === 'boolean')
  )
    return null
  return job
}
function failedJob(job, details) {
  const { kind, id, form, options } = job
  return {
    kind,
    id,
    route: job.route,
    state: 'failed',
    ...details,
    ...(job.family && options && { form, options }),
  }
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
  ) {
    if (job.family) return null
    throw Error('Model result was not verified')
  }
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
  // An older server may finish an unchecked lesson across a deployment.
  // End the job without saving or acknowledging a rejected draft.
  if (!b.coach?.paths || !validLesson(b) || (job.family && !verifiedFamily(b))) {
    if (job.family) return null
    throw Error('invalid')
  }
  if (!safeList(courseKey).some((row) => row?.id === b.id)) updateItem(courseKey, b)
  return b.id
}
// The public path has its own tracking key. A stale owner job never enters a family poll.
const readJobs = () => ['story', 'plan', 'images', 'family'].map((k) => draft('job-' + k)).filter(Boolean)
export function useFamilyTrial(owner, view) {
  const [status, set] = useState({ state: 'checking' })
  const [revision, reload] = useState(0)
  // Completing a job invalidates the previous availability check just as
  // the outline opens. Resolve it during the lesson, before the report can
  // send a question home. Home still rechecks and the API gates each POST.
  const checkForReport = status.state === 'checking' && ['outline', 'trial', 'play'].includes(view)
  useEffect(() => {
    if (!['running', 'busy', 'limited'].includes(status.state)) return
    const id = setTimeout(() => reload((n) => n + 1), status.state === 'limited' ? 60000 : 4000)
    return () => clearTimeout(id)
  }, [status])
  useEffect(() => {
    if (
      !aiEnabled ||
      owner.session ||
      (!checkForReport && !['home', 'plan', 'family', 'create', 'about', 'terms'].includes(view))
    )
      return
    let active = true
    request('family/status', undefined, 8000)
      .then((data) => {
        if (active) set(data.edition === edition ? data : { state: 'closed' })
      })
      .catch(() => {
        if (active) set({ state: 'offline' })
      })
    return () => {
      active = false
    }
  }, [view, !!owner.session, revision, checkForReport])
  return {
    state: !aiEnabled || owner.session ? 'closed' : status.state,
    acceptance: !!status.acceptance,
    attemptsLeft: status.attemptsLeft,
    refresh: (ended = false) => {
      if (ended === true) set((old) => ({ ...old, state: 'checking' }))
      reload((n) => n + 1)
    },
  }
}
export function useGeneration(owner, go, view, item, trial, learner) {
  const [jobs, setJobs] = useState(readJobs)
  const [retry, check] = useState(0)
  const [trouble, error] = useState({})
  const [progress, setProgress] = useState(null)
  const latest = useRef(owner)
  latest.current = owner
  useEffect(() => {
    const sync = () => setJobs(readJobs())
    window.addEventListener('kb-work', sync)
    return () => window.removeEventListener('kb-work', sync)
  }, [])
  const signed = !!owner.session
  const family = !signed && aiEnabled && !owner.pending
  const visible = jobs.filter((j) => (family ? j.family === true && j.kind === 'plan' : signed && !j.family))
  const path = family ? 'family/' : ''
  const slot = (kind) => (family ? 'family' : kind)
  const write = (kind, value) => record(slot(kind), value && { ...value, family })
  const refresh = (ended = false) => (family ? trial.refresh(ended) : latest.current.refresh())
  const running = visible
    .filter((j) => j.state === 'running')
    .map((j) => j.id)
    .join()
  useEffect(() => {
    if (!signed && !family) return
    let active = true
    const timers = []
    async function poll(job) {
      const { kind, id } = job
      const valid = () =>
        active &&
        (family || owner.isCurrent()) &&
        draft('job-' + slot(kind))?.id === id &&
        draft('job-' + slot(kind))?.state === 'running'
      if (!valid()) return
      const later = (ms) => timers.push(setTimeout(() => poll(job), ms))
      try {
        if (kind === 'images') {
          if (view === 'studio' && item === id) return
          const info = await request('images?storyId=' + encodeURIComponent(id), undefined, 12000)
          if (!valid()) return
          const b = shelf().find((b) => b.id === id)
          if (!b) {
            write(kind, null)
            return
          }
          if (!family) latest.current.applyQuota(info.quota)
          if (!info.started && Date.now() - job.at < 15000) return later(1200)
          const next = mergeImages(b, info)
          if (JSON.stringify(b) !== JSON.stringify(next)) writeBook(next)
          if (info.running) return later(2000)
          finishImages(id, info)
        } else {
          const info = await request(path + 'jobs?id=' + encodeURIComponent(id), undefined, 12000)
          if (!valid()) return
          error((old) => (old[id] ? { ...old, [id]: false } : old))
          if (!family) latest.current.applyQuota(info.quota)
          if (info.id !== id || info.kind !== kind) throw Error('Mismatched job')
          if (info.state === 'running') {
            // A second family request means the service is revising a rejected draft.
            // Do not infer stages from elapsed time or display provider usage.
            if (family) {
              const requests = info.charge?.requests
              const stage = requests === 0 ? 'connecting' : requests > 1 ? 'revising' : 'designing'
              setProgress((old) => (old?.id === id && old.stage === stage ? old : { id, stage }))
            }
            return later(1300)
          }
          if (info.state === 'done') {
            if (info.charge && info.charge.settlement !== 'spent') throw Error('Unsettled result')
            const target = save(job, info.data)
            if (target === null) {
              write(kind, failedJob(job, { reviewFailed: true, charge: info.charge }))
              refresh(true)
              return
            }
            const origin = job.options?.learner
            const open = location.hash === job.route && (origin == null || origin === learner)
            write(kind, {
              kind,
              id,
              state: 'done',
              target,
              at: Date.now(),
              learner: origin,
              ...(family && !open && { deferred: true }),
            })
            request(path + 'ack', { id }, 12000)
              .then(() => refresh())
              .catch(() => {})
            if (kind === 'story') remember('story', null)
            if (open) go(kind === 'story' ? 'studio' : 'outline', target)
          } else if (info.state === 'saved') write(kind, null)
          else if (['failed', 'interrupted', 'expired'].includes(info.state))
            write(
              kind,
              failedJob(job, {
                charge: info.charge,
                error: info.error || { status: 503, message: '生成已中断或结果已过期，请检查已有作品。' },
              }),
            )
          else throw Error('Unconfirmed job state')
        }
        refresh(true)
      } catch (e) {
        if (!valid()) return
        if (e.status === 404 && Date.now() - job.at < 20000) return later(1200)
        error((old) => ({ ...old, [id]: true }))
        if ((!e.status || e.status >= 500) && e.name !== 'QuotaExceededError') later(6000)
      }
    }
    for (const job of visible) if (job.state === 'running') timers.push(setTimeout(() => poll(job), 500))
    return () => {
      active = false
      timers.forEach(clearTimeout)
    }
  }, [signed, family, running, retry, view, item, learner])
  function busy(kind) {
    return visible.some((j) => j.kind === kind && j.state === 'running')
  }
  function start(kind, input, form, options) {
    if (
      family
        ? kind !== 'plan' || trial.state !== 'ready' || !form.familyTrial
        : !owner.isCurrent() || !owner.session.features?.jobs
    )
      throw Error('incompatible')
    if (draft('job-' + slot(kind))?.state === 'running') return
    const id = crypto.randomUUID()
    // Keep the learner index and prior recommendation in this tab. Only the
    // local lesson keeps an opt-out for its report. The API receives input.
    const job = {
      kind,
      id,
      form,
      edition,
      route: location.hash,
      state: 'running',
      at: Date.now(),
      ...(family && { family, options }),
    }
    write(kind, job)
    // Only this deliberate action may start work. A lost reply only triggers status reads.
    request(path + 'jobs', { id, kind, input, ...(family && { guardian: true }) }, 20000)
      .then(() => refresh())
      .catch((e) => {
        if (
          (!family && !owner.isCurrent()) ||
          draft('job-' + slot(kind))?.id !== id ||
          draft('job-' + slot(kind))?.state !== 'running'
        )
          return
        if (e.status >= 400 && e.status < 500 && ![401, 408].includes(e.status)) {
          write(kind, failedJob(job, { error: { status: e.status, message: e.message } }))
          refresh(true)
        }
      })
  }
  return {
    view,
    item,
    jobs: visible,
    dismiss: (kind) => write(kind, null),
    busy,
    start,
    trouble,
    progress,
    check() {
      error({})
      check((n) => n + 1)
    },
  }
}
function familyError(job, blocks, t) {
  const status = job.error?.status
  if (job.reviewFailed || job.charge?.failure === 'validation') {
    if (blocks?.scene)
      return t(
        'AI 写的情境没通过比较题核对，这节课未保存。问题和设置已保留，可以直接重试，或先练数量比较。',
        'The story didn’t pass the comparison check, so no lesson was saved. We kept your question and settings. Retry as is or practise comparing first.',
      )
    if (blocks?.kind === 'compare') {
      const fewer = blocks.direction === 'fewer'
      return t(
        '没法核对 AI 写的情境和积木题是否一致，这节课未保存。可以只问“比一比，哪组积木更' +
          (fewer ? '少' : '多') +
          '？”系统会自动选好每组的数量。',
        'We couldn’t verify that the AI draft matched the block activity, so it wasn’t saved. Try “Which group has ' +
          (fewer ? 'fewer' : 'more') +
          ' blocks?” We’ll choose both amounts.',
      )
    }
    if (blocks)
      return t(
        '无法确认 AI 写的内容和数数题一致，这节课未保存。可以只问“一共有几块积木？”',
        'We couldn’t verify the counting lesson, so it wasn’t saved. Try “How many blocks are there in all?”',
      )
    return t(
      'AI 写的内容没通过练习核对，这节课未保存。问题和设置已保留，可以直接重试。',
      'The AI draft didn’t pass the activity check, so no lesson was saved. We kept your question and settings. You can retry without editing them.',
    )
  }
  if (status === 504)
    return t(
      '等待 AI 回答超时，这节课未保存。问题已保留，可以先做练习，稍后再生成。',
      'The AI took too long. Your question is here, but no lesson was saved. Practise now or try again later.',
    )
  if (status === 429)
    return t(
      '暂时无法提交，请稍后重新检查可用状态。',
      'Submissions are paused. Check availability again later.',
    )
  if ([502, 503].includes(status))
    return t(
      '生成服务中断或结果已过期。请先查看“我的内容”，找不到这节课时再生成。',
      'The service stopped or the result expired. Check My content before creating the lesson again.',
    )
  return problemText(job.error, t)
}

function Elapsed({ at, t }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.floor((now - at) / 1000))
  return <span role="timer">{t('已等待 ' + seconds + ' 秒', seconds + ' s elapsed')}</span>
}

function progressText(job, progress, blocks, t) {
  if (progress?.id !== job.id) return t('正在确认提交状态……', 'Checking submission…')
  if (progress.stage === 'connecting') return t('正在连接生成服务……', 'Connecting to the lesson service…')
  if (progress.stage === 'revising')
    return t('初稿需要调整，AI 正在修改……', 'The AI is revising the first draft…')
  if (blocks?.scene)
    return t(
      'AI 正在编写配对故事和验证情境……',
      'The AI is writing a matching story and a new scene for the check…',
    )
  return blocks
    ? t('AI 正在为积木练习编写开场……', 'The AI is writing the opening for the block activity…')
    : t('AI 正在设计练习和提示……', 'The AI is designing activities and clues…')
}

// Keep the ticket for recovery, but show feedback next to its own question only.
export function FamilyJobNotice({ ctx, edit }) {
  const { t, go, generation: g, familyTrial } = ctx
  const job = g.jobs.find((j) => j.family)
  if (!job || (job.options?.learner ?? job.learner ?? ctx.learning.index) !== ctx.learning.index) return null
  const busy = job.state === 'running'
  const problem = busy && g.trouble[job.id]
  const failed = job.state === 'failed'
  if (failed && job.options && ctx.familyRequest?.id !== job.id) return null
  if (job.state === 'done' && !job.deferred) return null
  const blocks = countFor({ topic: job.form?.topic, goal: job.form?.custom })
  return (
    <div className="familyJob">
      <strong>
        {t('AI 备课', 'AI lesson')} #{job.id.slice(0, 8)}
      </strong>{' '}
      {problem ? (
        <>
          <p role="status">
            {t(
              '暂时无法核对或保存，未重复提交。请检查网络和本机存储空间。',
              'Could not check or save. No duplicate request sent. Check your connection and browser storage.',
            )}
          </p>
          <Button variant="link" onClick={g.check}>
            {t('再查进度', 'Check again')}
          </Button>
        </>
      ) : busy ? (
        <>
          <Elapsed key={job.id} at={job.at} t={t} />
          <p role="status">
            {progressText(job, g.progress, blocks, t)}{' '}
            {t(
              '完成后自动打开大纲。刷新只查进度。',
              'The outline will open here. Refreshing only checks progress.',
            )}
          </p>
        </>
      ) : failed ? (
        <>
          <p role="status">{familyError(job, blocks, t)}</p>
          {!familyTrial.acceptance && Number.isInteger(familyTrial.attemptsLeft) && (
            <p>
              {t(
                '当前还可提交 ' + familyTrial.attemptsLeft + ' 次。',
                'Submissions remaining · ' + familyTrial.attemptsLeft,
              )}
            </p>
          )}
          <Button variant="link" onClick={edit}>
            {t('修改问题', 'Edit question')}
          </Button>
          {blocks && (
            <Button variant="link" onClick={() => go('math', blocks.kind)}>
              {blocks.kind === 'compare'
                ? t('先练数量比较', 'Practise comparing')
                : t('先练数数', 'Practise counting')}
            </Button>
          )}
          <Button variant="link" onClick={() => go('library')}>
            {t('我的内容', 'My content')}
          </Button>
        </>
      ) : (
        <Button
          variant="link"
          onClick={() => {
            g.dismiss(job.kind)
            go('outline', job.target)
          }}
        >
          {t('已保存，查看大纲', 'Saved · Open outline')}
        </Button>
      )}
      {(!busy || problem) && <DismissJob ctx={ctx} busy={busy} kind={job.kind} />}
    </div>
  )
}

export function JobNotice({ ctx }) {
  const { t, go, generation: g } = ctx
  const last = g.jobs.filter((j) => j.state === 'done').sort((a, b) => b.at - a.at)[0]
  return g.jobs
    .filter((j) => {
      if (j.family) return false
      if (j.state === 'running') return true
      if (j.state === 'failed') {
        const [view, item] = parseRoute(typeof j.route === 'string' ? j.route : '')
        return g.view === view && g.item === item
      }
      return j === last && Date.now() - j.at < 3600000 && j.target === g.item
    })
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
            <Button variant="link" onClick={g.check}>
              {t('再查进度', 'Check again')}
            </Button>
          )}
          {(j.target || j.kind === 'images') && g.item !== (j.target || j.id) && (
            <Button
              variant="link"
              onClick={() => go(j.kind === 'plan' ? 'outline' : 'studio', j.target || j.id)}
            >
              {t('打开作品', 'Open work')}
            </Button>
          )}
          <Button variant="link" onClick={() => go('library')}>
            {t('我的内容', 'My content')}
          </Button>
          {(!busy || problem) && <DismissJob ctx={ctx} busy={busy} kind={j.kind} />}
        </div>
      )
    })
}

function DismissJob({ ctx, busy, kind }) {
  const { t, generation } = ctx
  const [asking, ask] = useState(false)
  const label = t('停止追踪', 'Stop tracking')
  const dismiss = () => generation.dismiss(kind)
  return (
    <>
      <Button variant="link" onClick={() => (busy ? ask(true) : dismiss())}>
        {busy ? label : t('关闭', 'Dismiss')}
      </Button>
      {asking && busy && (
        <Confirm
          ctx={ctx}
          title={label}
          label={label}
          close={() => ask(false)}
          confirm={dismiss}
          message={t(
            '停止追踪将无法自动收回结果，服务器可能仍在生成。',
            'Stop tracking? This may lose the result of a running job.',
          )}
        />
      )}
    </>
  )
}
