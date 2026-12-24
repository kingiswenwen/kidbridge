import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  SpeakerHigh,
  Play,
  Pause,
  FileArrowDown,
  PaintBrush,
  Trash,
  BookOpen,
} from '@phosphor-icons/react'
import { featured, title, request, aiEnabled } from './catalog'
import { readData, speak } from './lessons'
import { exportBook } from './export'
import './stories.css'

const key = 'kidbridge-storybooks-v1'
function readShelf() {
  return readData(key).filter(
    (b) =>
      /^[a-f0-9-]{36}$/.test(b.id) &&
      Array.isArray(b.pages) &&
      b.pages.length &&
      b.pages.every(
        (p) =>
          p &&
          typeof p.zh === 'string' &&
          (!p.imageUrl || p.imageUrl.startsWith('/storybook-images/' + b.id + '/')),
      ),
  )
}
function store(book, remove = false) {
  const items = JSON.parse(localStorage.getItem(key) || '[]').filter((item) => item.id !== book.id)
  if (!remove) items.unshift(book)
  localStorage.setItem(key, JSON.stringify(items))
}
function Reader({ book, ctx }) {
  const { t, go } = ctx
  const [en, lang] = useState(ctx.en && !!book.pages[0].en)
  const [index, turn] = useState(0)
  const [auto, play] = useState(false)
  const [msg, note] = useState('')
  const [busy, setBusy] = useState(false)
  const start = useRef()
  const page = book.pages[index],
    text = en ? page.en : page.zh
  const last = index === book.pages.length - 1
  function move(delta) {
    play(false)
    window.speechSynthesis?.cancel()
    turn((index + delta + book.pages.length) % book.pages.length)
  }
  useEffect(() => {
    if (!auto) return
    let live = true
    const stop = () => {
      if (live) {
        play(false)
        note(t('设备暂时不能朗读，请看文字。', 'Voice unavailable. Please read along.'))
      }
    }
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      stop()
      return
    }
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = en ? 'en-US' : 'zh-CN'
    u.rate = 0.85
    u.onend = () => {
      if (live) last ? play(false) : turn((i) => i + 1)
    }
    u.onerror = stop
    speechSynthesis.speak(u)
    return () => {
      live = false
      speechSynthesis.cancel()
    }
  }, [index, en, auto])
  async function download() {
    setBusy(true)
    try {
      await exportBook({ ...book, title: title(book, en) })
    } catch {
      note(t('请确认所有插画都能加载后再试。', 'Please wait for all pictures and try again.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="child reader">
      <div className="spread">
        <button onClick={() => go('stories')}>
          <ArrowLeft />
          {t('绘本馆', 'Stories')}
        </button>
        <span>
          {index + 1} / {book.pages.length}
        </span>
        {page.en && <button onClick={() => lang(!en)}>{en ? '中文' : 'English'}</button>}
      </div>
      <div
        className="media play"
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - start.current
          if (dx > 65 && index) move(-1)
          if (dx < -65 && !last) move(1)
        }}
      >
        <img alt={title(book, en)} src={page.imageUrl} />
        <div>
          <span className="tag">{title(book, en)}</span>
          <h2 aria-live="polite">{text}</h2>
          <div className="actions">
            <button
              className="secondary"
              onClick={() => {
                play(false)
                setTimeout(() => {
                  if (!speak(text, en)) note(t('请看文字', 'Read along'))
                }, 0)
              }}
            >
              <SpeakerHigh />
              {t('朗读本页', 'Read page')}
            </button>
            <button
              className="secondary"
              onClick={() => {
                note('')
                play(!auto)
              }}
            >
              {auto ? <Pause /> : <Play />}
              {auto ? t('停止', 'Stop') : t('连续听', 'Read aloud')}
            </button>
          </div>
          <div className="actions">
            <button className="secondary" disabled={!index} onClick={() => move(-1)}>
              <ArrowLeft />
              {t('上一页', 'Back')}
            </button>
            <button className="primary" onClick={() => move(1)}>
              {last ? t('再读一次', 'Read again') : t('下一页', 'Next')}
              <ArrowRight />
            </button>
          </div>
          <button className="link" disabled={busy} onClick={download}>
            <FileArrowDown />
            {busy ? t('拼图中…', 'Saving…') : t('导出双语长图', 'Save as image')}
          </button>
          <p role="status">{msg}</p>
          <p className="note">
            {t('AI 生成内容，请家长先预览。', 'AI-generated story. Please review together.')}
          </p>
        </div>
      </div>
    </main>
  )
}
function Studio({ ctx, saved, quota }) {
  const { en, t, go } = ctx
  const [form, change] = useState({
    name: '',
    idea: '',
    ageGroup: '3-4',
    pages: 8,
    style: 'watercolor',
    bilingual: true,
  })
  const [book, update] = useState(saved)
  const [busy, work] = useState(false),
    [notice, set] = useState('')
  const [adult, agree] = useState(false)
  const alive = useRef(true),
    timer = useRef()
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      clearTimeout(timer.current)
    }
  }, [])
  const complete = book?.pages.every((p) => p.imageUrl)
  function fail(e) {
    if (!alive.current) return
    work(false)
    set(
      en || e.message === 'offline'
        ? t('暂不可用，请稍后再试。', 'Unable to generate. Check your text, quota and connection.')
        : e.message,
    )
  }
  function keep(value) {
    store(value)
    update(value)
  }
  async function create() {
    if (!adult || busy || !quota || quota.reason) return
    work(true)
    set('')
    try {
      const data = await request('story', form)
      keep({
        id: data.storyId,
        title: data.title,
        english: data.english,
        name: form.name,
        style: form.style,
        bilingual: true,
        ageGroup: form.ageGroup,
        current: 0,
        createdAt: Date.now(),
        started: false,
        pages: data.scenes.map((p) => ({ ...p, imageUrl: '' })),
      })
      work(false)
    } catch (e) {
      fail(e)
    }
  }
  async function status(current, state) {
    try {
      const info = state || (await request('images?storyId=' + current.id))
      if (!alive.current) return
      const next = {
        ...current,
        started: true,
        pages: current.pages.map((page, i) => ({ ...page, imageUrl: info.urls[i] || page.imageUrl })),
      }
      keep(next)
      if (info.running) timer.current = setTimeout(() => status(next), 1700)
      else {
        work(false)
        set(
          info.message
            ? t('存在未完成的插画，可稍后补画。', 'Some illustrations are missing. Try again later.')
            : '',
        )
      }
    } catch (e) {
      fail(e)
    }
  }
  async function paint(page) {
    if (busy || !book || !adult) return
    work(true)
    set('')
    try {
      const info = await request('images', {
        storyId: book.id,
        scenes: book.pages.map(({ zh, en }) => ({ zh, en })),
        style: book.style,
        page,
      })
      await status(book, info)
    } catch (e) {
      fail(e)
    }
  }
  function field(k, v) {
    change({ ...form, [k]: v })
  }
  function edit(i, k, v) {
    const pages = book.pages.map((p, j) => (i === j ? { ...p, [k]: v } : p))
    try {
      keep({ ...book, pages })
    } catch (e) {
      fail(e)
    }
  }
  const gate = quota && (book ? quota.imageReason : quota.reason)
  return (
    <main className="sheet studio">
      <button className="back" onClick={() => go('stories')}>
        <ArrowLeft />
        {t('绘本馆', 'Stories')}
      </button>
      <h1>{book ? title(book, en) : t('创作双语绘本', 'Create a bilingual story')}</h1>
      <p className="note">
        {t(
          '家长操作 · 仅使用虚构角色，禁止提供个人信息。创作素材将发送给 OpenAI。',
          'For adults. Use fictional animals only. Prompts are sent to OpenAI. Do not share personal information.',
        )}
      </p>
      {!book ? (
        <>
          <label>
            {t('主角昵称', 'Animal character')}
            <input value={form.name} onChange={(e) => field('name', e.target.value)} maxLength={12} />
          </label>
          <label>
            {t('故事想法', 'Story idea')}
            <textarea maxLength={120} value={form.idea} onChange={(e) => field('idea', e.target.value)} />
          </label>
          <div className="actions">
            {[
              ['ageGroup', t('年龄', 'Age'), ['3-4', '5-6']],
              ['pages', t('页数', 'Pages'), [6, 8, 10]],
              ['style', t('画风', 'Style'), ['cartoon', 'watercolor', 'ink']],
            ].map(([k, label, values]) => (
              <label key={k}>
                {label}
                <select
                  value={form[k]}
                  onChange={(e) => field(k, k === 'pages' ? +e.target.value : e.target.value)}
                >
                  {values.map((v, i) => (
                    <option key={v} value={v}>
                      {k === 'style'
                        ? t(['卡通', '水彩', '国风'][i], ['Cartoon', 'Watercolor', 'Ink'][i])
                        : v}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </>
      ) : (
        <>
          <p>
            {t(
              '请逐页预览，开始绘制后文字将锁定。',
              'Review each page. Text locks when illustration starts.',
            )}
          </p>
          {book.started && (
            <progress value={book.pages.filter((p) => p.imageUrl).length} max={book.pages.length} />
          )}
          {book.pages.map((p, i) => (
            <div className="pageEdit" key={i}>
              <b>{i + 1}</b>
              {p.imageUrl && <img src={p.imageUrl} alt="" />}
              <div>
                {['zh', 'en'].map((lang) => (
                  <textarea
                    key={lang}
                    aria-label={lang + ' ' + (i + 1)}
                    value={p[lang]}
                    maxLength={lang === 'en' ? 300 : book.ageGroup === '3-4' ? 40 : 70}
                    disabled={book.started || busy}
                    onChange={(e) => edit(i, lang, e.target.value)}
                  />
                ))}
              </div>
              {book.started && !p.imageUrl && !busy && (
                <button className="secondary" disabled={!adult || !!gate} onClick={() => paint(i)}>
                  {t('补画本页', 'Retry page')}
                </button>
              )}
            </div>
          ))}
        </>
      )}
      {complete ? (
        <button className="primary" onClick={() => go('stories', book.id)}>
          {t('开始阅读', 'Start reading')}
        </button>
      ) : (
        <>
          <label className="consent">
            <input type="checkbox" checked={adult} onChange={(e) => agree(e.target.checked)} />
            {t('我是家长，已检查输入内容。', 'I am a parent and have reviewed the text.')}
          </label>
          <button
            className="primary"
            disabled={
              !adult || busy || !!gate || !quota || (!book && (!form.name.trim() || !form.idea.trim()))
            }
            onClick={() => (book ? paint() : create())}
          >
            {busy
              ? t('生成中…', 'Working…')
              : book
                ? t('生成插画', 'Illustrate')
                : t('生成故事', 'Generate story')}
          </button>
        </>
      )}
      {gate && (
        <p className="notice">{en ? 'Generation is unavailable or the quota has been reached.' : gate}</p>
      )}
      {book?.started && !busy && !complete && (
        <button className="link" onClick={() => status(book)}>
          {t('刷新进度', 'Refresh')}
        </button>
      )}
      <p role="alert">{notice}</p>
    </main>
  )
}
export function Stories({ ctx, id }) {
  const { t, en, go } = ctx
  const [quota, setQuota] = useState(ctx.owner.session?.quota ?? null),
    [books, update] = useState(readShelf)
  const [error, set] = useState('')
  const live = !!ctx.owner.session?.ai && aiEnabled
  const visibleBooks = ctx.owner.session ? books : []
  const current = [...featured, ...visibleBooks].find((b) => b.id === id)
  useEffect(() => {
    if (live && !featured.some((b) => b.id === id))
      request('quota')
        .then(setQuota)
        .catch(() => {
          setQuota(null)
          set(t('名额查询失败，刷新后重试。', 'Could not check availability. Please reload.'))
        })
  }, [id, live])
  if (current?.pages.every((p) => p.imageUrl)) return <Reader book={current} ctx={ctx} />
  if (live && (id === 'new' || current)) return <Studio ctx={ctx} quota={quota} saved={current} />
  return (
    <main className="sheet stories">
      <div className="spread">
        <h1>{t('绘本馆', 'Story library')}</h1>
        {live && (
          <button
            className="secondary"
            disabled={!quota || !!quota.reason}
            onClick={() => go('stories', 'new')}
          >
            <PaintBrush />
            {t('AI 创作绘本', 'Create with AI')}
          </button>
        )}
      </div>
      <p className="subtitle">
        {t('选一本，听听团团和米米的故事。', 'Choose a book to read or listen to in two languages.')}
      </p>
      <div className="storyShelf">
        {[...featured, ...visibleBooks].map((b) => {
          const published = featured.includes(b),
            ready = b.pages.every((p) => p.imageUrl)
          return (
            <article key={b.id}>
              <button className="bookEntry" disabled={!ready && !live} onClick={() => go('stories', b.id)}>
                {b.cover || b.pages[0]?.imageUrl ? (
                  <img src={b.cover || b.pages[0].imageUrl} alt="" />
                ) : (
                  <BookOpen />
                )}
                <h2>{title(b, en)}</h2>
                <span>
                  {ready ? t('开始阅读', 'Read story') : t('继续创作', 'Edit draft')} · {b.pages.length}
                  {t(' 页', ' pages')}
                </span>
              </button>
              {!published && (
                <button
                  className="link"
                  onClick={() => {
                    if (confirm(t('从本机删除这本绘本？', 'Remove this book from your browser?'))) {
                      try {
                        store(b, true)
                        update(readShelf())
                      } catch {
                        set(t('删除失败', 'Could not remove book'))
                      }
                    }
                  }}
                >
                  <Trash />
                  {t('删除', 'Delete')}
                </button>
              )}
            </article>
          )
        })}
      </div>
      {ctx.owner.session && (
        <p className="note">
          {!live
            ? t('当前仅开放阅读，AI 创作暂未开放。', 'Reading is available. AI creation is currently off.')
            : !quota
              ? error
                ? ''
                : t('正在查询创作名额…', 'Checking availability…')
              : quota.reason
                ? en
                  ? 'Generation is currently unavailable.'
                  : quota.reason
                : t('今天还可创作 ' + quota.daily + ' 本。', quota.daily + ' books left today.')}
        </p>
      )}
      <p role="alert">{error}</p>
    </main>
  )
}
