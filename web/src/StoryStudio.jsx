import React, { useState, useRef, useEffect } from 'react'
import {
  ArrowRight,
  PaintBrush,
  Sparkle,
  CheckCircle,
  Clock,
  Pause,
  ArrowClockwise,
  BookOpen,
  ImageSquare,
} from '@phosphor-icons/react'
import { title, request, problemText, reasonText } from './catalog'
import { shelf, finished, isComplete, writeBook, mergeImages } from './library'
import { Back, CreationLinks, Picture, ErrorNote, Dialog } from './Commons'
import { Quota } from './Quota'
import { olderBand } from './guide'
import { imageSource } from './library'

const species = [
  ['rabbit', '小兔', 'Bunny'],
  ['cat', '小猫', 'Kitten'],
  ['hedgehog', '小刺猬', 'Hedgehog'],
  ['elephant', '小象', 'Elephant'],
  ['panda', '小熊猫', 'Red panda'],
  ['bear', '小熊', 'Bear cub'],
]
const wardrobe = [
  ['yellow', '黄围巾', 'Yellow scarf'],
  ['red', '红围巾', 'Red scarf'],
  ['blue', '蓝围巾', 'Blue scarf'],
  ['green', '绿围巾', 'Green scarf'],
]
const pronouns = [
  ['neutral', '用昵称', 'Neutral'],
  ['she', '她 · she', 'She / her'],
  ['he', '他 · he', 'He / him'],
]
const styles = [
  ['watercolor', '水彩', 'Watercolor'],
  ['cartoon', '卡通', 'Cartoon'],
  ['ink', '国风', 'Ink wash'],
]
const inUse = (v, list) => list.find((entry) => entry[0] === v)
function Select({ t, label, value, options, update }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => update(e.target.value)}>
        {options.map(([v, z, a]) => (
          <option key={v} value={v}>
            {t(z, a)}
          </option>
        ))}
      </select>
    </label>
  )
}
function Adult({ t, checked, onChange, art = false }) {
  return (
    <label className="consentLine">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {art
          ? t(
              '我已逐页审核，同意把故事、角色设定和参考插画发给 OpenAI。开始绘制后文字将锁定。',
              'I reviewed each page. Send the story, character and reference art to OpenAI. Text locks once illustration begins.',
            )
          : t(
              '我是成人，确认只提交虚构素材给 OpenAI，不含孩子的真实姓名或其他个人信息。',
              'I am an adult. Send fictional material only to OpenAI. No real names or personal details.',
            )}
      </span>
    </label>
  )
}
function Retention({ t }) {
  return (
    <p className="note">
      {t(
        '文字仅存本机。本站服务器保留约 90 天角色设定，私人插画需另行删除。',
        'Text stays in this browser. This site keeps character details for about 90 days. Private illustrations can be deleted separately.',
      )}{' '}
      <a href="#privacy" target="_blank" rel="noreferrer">
        {t('隐私说明', 'Privacy details')}
      </a>
    </p>
  )
}
export function NewStory({ ctx }) {
  const { t, en, owner, go } = ctx
  const [form, set] = useState(() => ({
    name: '',
    idea: '',
    age: ctx.age || 4,
    pages: 8,
    style: 'watercolor',
    animal: 'rabbit',
    color: 'yellow',
    pronoun: 'neutral',
    science: false,
    ...ctx.storySeed,
  }))
  const [busy, work] = useState(false)
  const [adult, agree] = useState(false)
  const [problem, warn] = useState('')
  const [unsaved, retain] = useState(null)
  const lock = useRef(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(() => {
    if (!(busy || unsaved)) return
    const block = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', block)
    return () => window.removeEventListener('beforeunload', block)
  }, [busy, unsaved])
  const quota = owner.session.quota
  const ideaSize = [...form.idea.trim().normalize('NFKC')].length
  const missing =
    ideaSize > 120
      ? t('请缩短故事想法。', 'Shorten the story idea.')
      : !form.name.trim()
        ? t('请填虚构昵称。', 'Add a made-up name.')
        : !form.idea.trim()
          ? t('写下一个故事想法。', 'Describe a story idea.')
          : !adult
            ? t('请先确认下方的隐私说明。', 'Confirm the privacy statement.')
            : null
  const blocked =
    !quota ||
    !!quota.reason ||
    (!quota.textOnly && (quota.requestRemaining ?? quota.imageRemaining) < form.pages) ||
    owner.unreachable
  const change = (key, v) => {
    if (key !== 'age') agree(false)
    warn('')
    set((old) => ({ ...old, [key]: v }))
  }
  function save(draft) {
    try {
      writeBook(draft, { create: true })
    } catch (e) {
      if (alive.current) {
        retain(draft)
        warn(
          t(
            '故事已写好，本机存储不足。请保留页面，腾出空间后重试保存。',
            'Story ready. Keep this page open, free up browser storage and retry saving.',
          ),
        )
      }
      return
    }
    if (alive.current) {
      ctx.clearStorySeed()
      go('studio', draft.id)
    }
  }
  async function create(e) {
    e.preventDefault()
    if (lock.current || missing || blocked || unsaved) return
    lock.current = true
    work(true)
    warn('')
    try {
      const fresh = await request('quota', undefined, 15000)
      if (!alive.current || !ctx.stillSigned()) return
      if (
        fresh.reason ||
        (!fresh.textOnly && (fresh.requestRemaining ?? fresh.imageRemaining) < form.pages)
      ) {
        warn(reasonText(fresh.reason || '插画名额', t))
        return
      }
      const input = {
        ...form,
        name: form.name.trim(),
        idea: form.idea.trim(),
        bilingual: true,
        ageGroup: olderBand(form.age) ? '5-6' : '3-4',
      }
      const data = await request('story', input, 195000)
      if (!ctx.stillSigned()) return
      const book = {
        id: data.storyId,
        title: data.title,
        english: data.english,
        name: input.name,
        style: form.style,
        settings: form,
        bilingual: true,
        ageGroup: input.ageGroup,
        createdAt: Date.now(),
        started: false,
        pages: data.scenes.map((p) => ({ ...p, imageUrl: '' })),
      }
      save(book)
    } catch (e) {
      if (alive.current) warn(problemText(e, t))
    } finally {
      lock.current = false
      if (alive.current) work(false)
      owner.refresh()
    }
  }
  return (
    <main className="sheet studio">
      <CreationLinks ctx={ctx} at="stories" />
      <Back ctx={ctx} to="stories" label={t('绘本馆', 'Stories')} />
      <h1>{t('创作一本双语绘本', 'Create a bilingual story')}</h1>
      <p className="subtitle">
        {t(
          '先写故事，家长审核后再画插图。成书后可以中英点读、连续听、导出或打印。',
          'Edit the story first. Approve it before illustration. Read aloud in two languages, save or print.',
        )}
      </p>
      <div className="workflow">
        <span className="current">1　{t('故事想法', 'Story idea')}</span>
        <ArrowRight />
        <span>2　{t('审文字', 'Review')}</span>
        <ArrowRight />
        <span>3　{t('画插图', 'Illustrate')}</span>
      </div>
      <form onSubmit={create}>
        <fieldset disabled={busy || !!unsaved}>
          <label>
            {t('虚构主角昵称', 'Made-up name')}
            <input
              maxLength={12}
              required
              value={form.name}
              placeholder={t('例如，栗栗', 'For example, Pip')}
              onChange={(e) => change('name', e.target.value)}
            />
          </label>
          <div className="settingRow">
            <Select
              t={t}
              label={t('主角', 'Character')}
              value={form.animal}
              update={(v) => change('animal', v)}
              options={species}
            />
            <Select
              t={t}
              label={t('外形标志', 'Signature detail')}
              value={form.color}
              update={(v) => change('color', v)}
              options={wardrobe}
            />
            <Select
              t={t}
              label={t('英文称呼', 'Pronouns')}
              value={form.pronoun}
              update={(v) => change('pronoun', v)}
              options={pronouns}
            />
          </div>
          <label>
            {t('故事想法', 'Story idea')}
            <textarea
              value={form.idea}
              aria-invalid={ideaSize > 120}
              rows={3}
              required
              onChange={(e) => change('idea', e.target.value)}
              placeholder={t(
                '例如，栗栗每天画下窗外的月亮。为什么有时像香蕉，有时像圆饼？',
                'Pip draws the Moon each night. Why does it look like a banana some nights and a round cookie on others?',
              )}
            />
          </label>
          <div className="spread">
            <label className="consentLine">
              <input
                type="checkbox"
                checked={form.science}
                onChange={(e) => change('science', e.target.checked)}
              />
              {t('用简单的话讲清科学原理', 'Include a simple scientific explanation')}
            </label>
            <span className="note">{ideaSize} / 120</span>
          </div>
          <div className="settingRow">
            <Select
              t={t}
              label={t('阅读年龄', 'Reading age')}
              value={form.age}
              update={(v) => change('age', +v)}
              options={[3, 4, 5, 6].map((n) => [n, n + ' 岁', 'Age ' + n])}
            />
            <Select
              t={t}
              label={t('页数', 'Length')}
              value={form.pages}
              update={(v) => change('pages', +v)}
              options={[6, 8, 10].map((n) => [n, n + ' 页', n + ' pages'])}
            />
            <Select
              t={t}
              label={t('画风', 'Art style')}
              value={form.style}
              update={(v) => change('style', v)}
              options={styles}
            />
          </div>
          <div className="settingPreview">
            <BookOpen />
            {form.name.trim() || t('主角', 'Character')} · {t(...inUse(form.animal, species).slice(1))} ·{' '}
            {t(...inUse(form.color, wardrobe).slice(1))} · {t(...inUse(form.style, styles).slice(1))}
          </div>
          <p className="note">
            {t(
              'AI 会补全外观细节。每页参考同一份角色设定，仍可能有差异。',
              'AI fills in the details. Appearance may vary slightly across pages.',
            )}
          </p>
          <Adult t={t} checked={adult} onChange={agree} />
          <Retention t={t} />
        </fieldset>
        <Quota ctx={ctx} kind="story" pages={form.pages} />
        <p className="notice">
          <Clock />
          {t(
            '文字通常需几十秒，成功后占 1 本。插图另计，通常需几分钟。',
            'Allow tens of seconds for text. A saved story uses one book. Illustrations are separate and can take several minutes.',
          )}
        </p>
        {owner.unreachable && (
          <button type="button" className="link" onClick={owner.refresh}>
            {t('连接中断，重试', 'Reconnect')}
          </button>
        )}
        <ErrorNote>{problem}</ErrorNote>
        {unsaved ? (
          <button type="button" className="primary wide" onClick={() => save(unsaved)}>
            {t('重试保存，不重新生成', 'Retry saving without generating again')}
          </button>
        ) : (
          <>
            <button className="primary wide" disabled={!!missing || busy || blocked}>
              <Sparkle />
              {busy
                ? t('正在写故事，请稍候…', 'Writing your story…')
                : t('生成双语文字草稿', 'Create a bilingual draft')}
            </button>
            <p className="note" role="status">
              {busy
                ? t(
                    '请保持页面打开，完成后自动保存到我的创作。',
                    'Keep this page open. Your draft will be saved to My books.',
                  )
                : !blocked
                  ? missing
                  : null}
            </p>
          </>
        )}
      </form>
    </main>
  )
}

export function StoryEditor({ ctx, saved }) {
  const { go, en, t, owner } = ctx
  const live = ctx.live && !saved.erased
  const [state, display] = useState({ running: false, checking: live, pausing: false })
  const [busy, work] = useState(false)
  // An approval applies only to this exact copy, including edits made in another tab.
  const [reviewed, setReviewed] = useState(null)
  const reviewKey = JSON.stringify([saved.id, saved.style, saved.pages.map((p) => [p.zh, p.en])])
  const agreed = reviewed === reviewKey
  const agree = (ok) => setReviewed(ok ? reviewKey : null)
  const [warning, warn] = useState('')
  const [blocked, block] = useState(false)
  const [correction, correct] = useState('')
  const [redraw, ask] = useState(null)
  const [pauseRequested, setPauseRequested] = useState(false)
  const reviewZone = useRef(null)
  const mounted = useRef(false)
  const flight = useRef(0)
  const timer = useRef()
  const locked = !!saved.started || finished(saved) > 0
  const all = isComplete(saved)
  const account = owner.session
  const stop = busy || state.checking || state.running
  const canPaint = live && !stop && !blocked && !owner.unreachable && !account.quota?.imageReason && agreed
  const copy = { ...saved, pages: saved.pages.map((p) => ({ zh: p.zh, en: p.en })) }
  const completeText = saved.pages.every((p) => p.zh.trim() && (!saved.bilingual || p.en?.trim()))
  const fallback = t('本机没有这份草稿。请检查其他标签页。', 'This draft was removed in another tab.')
  const index = saved.id
  function fail(e) {
    if (mounted.current) {
      warn(problemText(e, t))
      block(true)
      display({ running: false, checking: false })
    }
  }
  useEffect(() => {
    mounted.current = true
    if (live) sync()
    return () => {
      mounted.current = false
      clearTimeout(timer.current)
      flight.current++
    }
  }, [index, live])
  // Poll a running job only. A broken connection never causes another paid POST.
  async function sync(data) {
    clearTimeout(timer.current)
    const revision = ++flight.current
    try {
      const info = data || (await request('images?storyId=' + encodeURIComponent(index), undefined, 18000))
      if (!mounted.current || revision !== flight.current || !ctx.stillSigned()) return
      const current = shelf().find((b) => b.id === index)
      if (!current) {
        warn(fallback)
        return
      }
      const next = mergeImages(current, info)
      if (JSON.stringify(next) !== JSON.stringify(current)) writeBook(next)
      display({ ...info, checking: false })
      block(false)
      if (info.running) {
        timer.current = setTimeout(() => sync(), 1600)
      } else {
        if (info.message)
          warn(
            t(
              info.message,
              /取消/.test(info.message)
                ? 'Cancelled. Completed pages are saved.'
                : /超时|网络/.test(info.message)
                  ? 'Network error or timeout. Resume missing pages.'
                  : /保存失败/.test(info.message)
                    ? 'The image could not be saved. Try again later.'
                    : /额度|名额|上限/.test(info.message)
                      ? 'Request limit reached. Check the available quota.'
                      : 'Illustration failed. Review the page and try again.',
            ),
          )
        else warn('')
        if (data || info.started) owner.refresh()
      }
    } catch (e) {
      if (revision === flight.current) fail(e)
    }
  }
  function edit(i, lang, v) {
    if (locked || stop || blocked) return
    const current = shelf().find((b) => b.id === index)
    if (!current || current.started || JSON.stringify(current.pages) !== JSON.stringify(saved.pages)) {
      agree(false)
      warn(current ? t('草稿已更新，请重新核对。', 'Review the updated draft first.') : fallback)
      return
    }
    try {
      agree(false)
      writeBook({ ...current, pages: current.pages.map((p, n) => (n === i ? { ...p, [lang]: v } : p)) })
      warn('')
    } catch (e) {
      warn(problemText(e, t))
    }
  }
  async function paint(page, replace = false) {
    if (!canPaint || !completeText) return
    work(true)
    ask(null)
    warn('')
    setPauseRequested(false)
    const current = shelf().find((b) => b.id === index)
    if (
      !current ||
      current.style !== saved.style ||
      JSON.stringify(current.pages) !== JSON.stringify(saved.pages)
    ) {
      agree(false)
      work(false)
      warn(t('草稿已更新，请重新核对。', 'Review the updated draft first.'))
      return
    }
    try {
      const info = await request(
        'images',
        {
          storyId: index,
          style: saved.style,
          scenes: copy.pages,
          page,
          ...(replace
            ? { redraw: true, correction: correction.trim(), expectedVersion: current.pages[page].version }
            : {}),
        },
        20000,
      )
      if (!mounted.current) return
      await sync(info)
      if (ctx.stillSigned()) owner.refresh()
    } catch (e) {
      if (e.status && e.status < 500 && e.status !== 409) {
        warn(problemText(e, t))
        owner.refresh()
      } else fail(e)
    } finally {
      if (mounted.current) work(false)
    }
  }
  async function pause(cancel = false) {
    if (!state.running || busy || state.pausing) return
    work(true)
    try {
      const info = await request('pause', { storyId: index, cancel }, 18000)
      if (!mounted.current) return
      await sync(info)
      setPauseRequested(true)
    } catch (e) {
      fail(e)
    } finally {
      if (mounted.current) work(false)
    }
  }
  const name = title(saved, en)
  const max = saved.ageGroup === '3-4' ? 40 : 70
  return (
    <main className="sheet studio">
      <Back ctx={ctx} to="stories/mine" label={t('我的创作', 'My books')} />
      <div className="sectionBar">
        <h1>{name}</h1>
        {all && (
          <button className="primary" onClick={() => go('stories', index)}>
            <BookOpen />
            {t('阅读绘本', 'Read story')}
          </button>
        )}
      </div>
      <p className="subtitle">
        {all ? (
          t(
            'AI 生成 · 所有页面已完成。仅自己可见。',
            'AI-generated · All pages ready. Your book stays private.',
          )
        ) : (
          <>
            {' '}
            {t('AI 生成 · 本机草稿', 'AI-generated · Local draft')} ·{' '}
            {locked
              ? t('文字已锁定，插画可分次绘制', 'Text locked. Illustrations can be resumed.')
              : t(
                  '可逐页改写，文字自动保存在本机。',
                  'Edit each page. Text saves automatically in this browser.',
                )}
          </>
        )}
      </p>
      <div className="workflow">
        <span>
          <CheckCircle />
          {t('故事想法', 'Story idea')}
        </span>
        <ArrowRight />
        <span className={locked ? '' : 'current'}>{t('审文字', 'Review')}</span>
        <ArrowRight />
        <span className={locked ? 'current' : ''}>{t('画插图', 'Illustrate')}</span>
      </div>
      {saved.erased && (
        <p className="notice">
          {t(
            '本站服务器插画已删除，保留本机文字。',
            'Server illustrations were deleted. You can still read the text here.',
          )}
        </p>
      )}
      {live && <Quota ctx={ctx} kind="images" pages={saved.pages.length - finished(saved)} />}
      {live && (
        <p className="note">
          {t(
            '预计每页 1–3 分钟，失败最多重试一次。取消或失败的页退回站内名额，已发出的请求仍计入 API 上限。',
            'Allow about 1–3 min per page, with up to one retry. Failed or cancelled pages return site credits. Sent requests still count toward the API cap.',
          )}
        </p>
      )}
      <div className="bookProgress" role="status">
        <div className="spread">
          <b>
            {t('已完成插图', 'Illustrations')}　{finished(saved)} / {saved.pages.length}
          </b>
          {state.running && account.features?.cancel && (
            <button className="secondary" disabled={busy || state.pausing} onClick={() => pause(true)}>
              {t('取消绘制', 'Cancel drawing')}
            </button>
          )}
          {state.running && account.features?.pause && (
            <button className="secondary" disabled={busy || state.pausing} onClick={() => pause()}>
              <Pause />
              {state.pausing ? t('正在暂停', 'Pausing') : t('画完这页暂停', 'Pause after page')}
            </button>
          )}
        </div>
        <progress value={finished(saved)} max={saved.pages.length} />
        {state.running && (
          <p>
            {Number.isInteger(state.currentPage)
              ? t(
                  '正在画第 ' + (state.currentPage + 1) + ' 页。',
                  'Drawing page ' + (state.currentPage + 1) + '. ',
                )
              : null}
            {state.pausing || pauseRequested
              ? t('画完这页就暂停。', 'Pausing after this page.')
              : t(
                  '可以离开，服务器会继续。回到“我的创作”查看最新进度。',
                  'You can leave. The server keeps working. Reopen My books to check progress.',
                )}
          </p>
        )}
        {state.checking && <p>{t('正在核对服务器进度…', 'Checking server progress…')}</p>}
        {pauseRequested && !state.running && !all && !warning && (
          <p>
            {t(
              '已暂停。已完成的插画会保留，可以继续画空白页。',
              'Paused. Finished pictures are saved. You can resume the missing pages.',
            )}
          </p>
        )}
      </div>
      {saved.erased ? null : live ? (
        <>
          <div ref={reviewZone}>
            <Adult t={t} art checked={agreed} onChange={agree} />
          </div>
          <Retention t={t} />
          <p className="note">
            {t(
              '请核对每一页的角色、动作和物品数量，再确认绘制。',
              'Check each page’s characters, actions and number of objects before drawing.',
            )}
          </p>
        </>
      ) : (
        <p className="notice">
          {t(
            '实时绘制当前关闭，已保存的文字和图片仍可查看。',
            'Illustration is off. Saved text and images remain available.',
          )}
        </p>
      )}
      <ErrorNote>{warning}</ErrorNote>
      {live && (blocked || owner.unreachable) && (
        <button
          className="secondary"
          onClick={() => {
            owner.refresh()
            sync()
          }}
        >
          <ArrowClockwise />
          {t('重新检查进度', 'Check progress')}
        </button>
      )}
      {live && !state.running && !all && (
        <button className="primary wide" disabled={!canPaint || !completeText} onClick={() => paint()}>
          <PaintBrush />
          {locked
            ? t('继续画空白页', 'Illustrate missing pages')
            : t('确认文字，开始绘制', 'Approve and illustrate')}
        </button>
      )}
      {live && !completeText && (
        <p className="notice">{t('请补全每一页的文字。', 'Complete the text on every page.')}</p>
      )}
      {saved.pages.map((p, i) => {
        const drawing = state.running && state.currentPage === i
        return (
          <article className="pageEdit" key={i}>
            <div className="pageThumb">
              {p.imageUrl ? (
                <Picture
                  key={imageSource(p)}
                  priority={i < 2}
                  src={imageSource(p)}
                  alt={name + ' · ' + (i + 1)}
                />
              ) : (
                <span className={'placeholder' + (drawing ? ' skeleton' : '')}>
                  <ImageSquare weight="duotone" />
                  {drawing ? t('绘制中', 'Drawing') : t('等待插画', 'Not drawn')}
                </span>
              )}
              <strong>{t('第 ' + (i + 1) + ' 页', 'Page ' + (i + 1))}</strong>
            </div>
            <div className="editText">
              {locked ? (
                <>
                  <p lang="zh-CN">{p.zh}</p>
                  <p lang="en">{p.en}</p>
                </>
              ) : (
                <>
                  <label>
                    {t('中文', 'Chinese')} · {p.zh.length}/{max}
                    <textarea
                      value={p.zh}
                      disabled={stop || blocked}
                      rows={2}
                      maxLength={max}
                      onChange={(e) => edit(i, 'zh', e.target.value)}
                    />
                  </label>
                  {saved.bilingual && (
                    <label>
                      English
                      <textarea
                        value={p.en || ''}
                        disabled={stop || blocked}
                        maxLength={300}
                        rows={2}
                        onChange={(e) => edit(i, 'en', e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}
              {live && (!p.imageUrl || account.features?.redraw) && (
                <button
                  className="link"
                  disabled={!canPaint || !completeText}
                  onClick={() => {
                    if (!p.imageUrl) return paint(i)
                    correct('')
                    ask(i)
                  }}
                >
                  <PaintBrush />
                  {p.imageUrl ? t('重绘这一页', 'Redraw page') : t('只画这一页', 'Draw this page')}
                </button>
              )}
            </div>
          </article>
        )
      })}
      {live && !agreed && !stop && completeText && !all && (
        <button
          className="link"
          onClick={() => {
            reviewZone.current?.scrollIntoView({ block: 'center' })
            reviewZone.current?.querySelector('input')?.focus({ preventScroll: true })
          }}
        >
          {t('绘制前请核对最新文字，回到审核处', 'Review your latest text before illustrating')}
          <ArrowRight />
        </button>
      )}
      <div className="actions tailTools">
        {all ? (
          <button className="primary" onClick={() => go('stories', index)}>
            <BookOpen />
            {t('阅读绘本', 'Read story')}
          </button>
        ) : (
          live && (
            <button className="primary" disabled={!canPaint || !completeText} onClick={() => paint()}>
              <PaintBrush />
              {t('绘制所有空白页', 'Draw all missing pages')}
            </button>
          )
        )}
        {live && (
          <button className="link" disabled={stop} onClick={() => ctx.remake(saved)}>
            {t('换个想法，另做一本', 'Create a new version')}
            <ArrowRight />
          </button>
        )}
      </div>
      <ErrorNote>{warning}</ErrorNote>
      {redraw !== null && (
        <Dialog
          t={t}
          title={t('重绘第 ' + (redraw + 1) + ' 页？', 'Redraw page ' + (redraw + 1) + '?')}
          close={() => ask(null)}
        >
          <label>
            {t(
              '本页纠错（可选，仅填虚构内容，随本页发送给 OpenAI）',
              'Optional page correction sent to OpenAI. Fictional details only.',
            )}
            <textarea
              value={correction}
              onChange={(e) => correct(e.target.value)}
              placeholder={t('例如，保留小刺猬，去掉天空中的月亮', 'Keep the hedgehog. Remove the Moon.')}
            />
            <small>{correction.length} / 120</small>
          </label>
          <p>
            {t(
              '本次重绘 1 张，最多 2 次请求。成功后替换这一页，其他页保持原样。',
              'One illustration, up to two requests. Only this page will be replaced, and only if the new image succeeds.',
            )}
          </p>
          <div className="actions">
            <button className="secondary" onClick={() => ask(null)} data-first>
              {t('取消', 'Cancel')}
            </button>
            <button
              className="primary"
              disabled={correction.length > 120}
              onClick={() => paint(redraw, true)}
            >
              {t('确认重绘', 'Redraw')}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
