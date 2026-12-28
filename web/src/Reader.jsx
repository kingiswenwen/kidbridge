import { Button, Radio, RadioGroup, TextField, Toggle } from './Controls'
import {
  languageKey as readerLanguageKey,
  positionKey as readerPositionKey,
  readingLanguage,
  resumePage,
} from './readingProgress'
import './activityArt'
import { pageQueue } from './pageQueue'
import { BookImage, pageFor, warmImage, imageReady } from './BookImage'
import { sampleLesson } from './discoveries'
import { Experiment } from './Experiments'
import { recording } from './narration'
import React, { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CaretLeft,
  CaretRight,
  Play,
  Pause,
  SpinnerGap,
  StopCircle,
  HouseLine,
  PaintBrush,
  ShareNetwork,
  FileArrowDown,
  Printer,
  Compass,
  CheckCircle,
  BookOpen,
} from '@phosphor-icons/react'
import { Picture, Dialog, Favorite, ErrorNote } from './Commons'
import { title } from './catalog'
import { speak, stopSpeech, pauseSpeech, resumeSpeech } from './speech'
import { useSpeech, tapMessage } from './Voice'
import { exportBook, downloadFile } from './export'
import { imageSource, publicLink } from './library'
import { descriptions } from './guide'

import { visit } from './activityLog'
const prompts = {
  tree: [
    ['种子住在哪里？', 'Where is the seed now?'],
    ['找找小芽，像什么？', 'Find the sprout. What does it look like?'],
    ['风来了，怎样让团团暖和起来？', 'How could we keep Tuantuan warm?'],
  ],
  mix: [
    ['指给我看，碟子里有什么颜色？', 'Point to the colors in the dishes.'],
    ['两种颜色碰在一起会怎样？', 'What if the colors touch?'],
    ['找找两片叶子，它们是什么颜色？', 'Find two leaves. What color are they?'],
  ],
  moon: [
    ['用手指找出小车的影子。', 'Point to the shadow of the car.'],
    ['小车离灯远了，车影怎么变？', 'What changed as the car moved away from the lamp?'],
    ['用小手也做一个影子吧。', 'Can you make a shadow with your hands?'],
  ],
  luna: [
    ['用手指画出弯月吧。', 'Trace the crescent with your finger.'],
    ['和开头比，亮面有什么变化？', 'Compare the bright part with the first page.'],
    ['灯和小球，哪个像太阳？', 'Which is like the Sun, the lamp or the ball?'],
  ],
  boots: [
    ['你想先去哪里找？', 'Where would you look first?'],
    ['伸出手指，数数现在有几只雨靴。', 'Count the boots on your fingers.'],
  ],
}
const pageMinis = import.meta.glob('./book-minis/*.webp', {
  eager: true,
  query: '?inline',
  import: 'default',
})
export function Reader({ book, ctx, published }) {
  useEffect(() => {
    if (published) visit('stories/' + book.id)
  }, [published, book.id])
  const { go } = ctx
  const languageKey = readerLanguageKey(ctx.en)
  const positionKey = readerPositionKey(book.id)
  const [en, lang] = useState(() => {
    if (!book.pages[0].en) return false
    try {
      const saved = localStorage.getItem(languageKey)
      return readingLanguage(ctx.en, saved)
    } catch {
      return ctx.en
    }
  })
  const t = (zh, english) => (en ? english : zh)
  const [index, show] = useState(() => {
    if (ctx.readOnOpen) return 0
    try {
      const page =
        history.state?.reader?.id === book.id ? history.state.reader.page : resumePage(book, published)
      return Number.isInteger(page) && page >= 0 && page < book.pages.length ? page : 0
    } catch {
      return 0
    }
  })
  useEffect(() => {
    try {
      ;(published ? localStorage : sessionStorage).setItem(positionKey, String(index))
      if (location.hash.endsWith('/' + book.id))
        history.replaceState({ ...history.state, reader: { id: book.id, page: index } }, '', location.href)
    } catch {
      /* read-only browser */
    }
  }, [book.id, index, published])
  const [trying, investigate] = useState(false)
  const invitation = {
    luna: [3, 'moon', '月亮会变小吗？', 'Does the Moon shrink?'],
    mix: [1, 'paint', '没有绿色怎么办？', 'No green paint?'],
    tree: [1, 'seed', '给一颗豆子浇水', 'Water one bean'],
    moon: [1, 'shadow', '移动小车看影子', 'Move the little car'],
  }[book.id]
  const pauseHere = published && invitation && invitation[0] === index
  const activity = pauseHere ? sampleLesson(invitation[1], en, ctx.age >= 5) : null
  function returnToPage() {
    stopSpeech()
    investigate(false)
  }
  const [auto, continuous] = useState(false)
  const sequence = useRef(0)
  const [waitingForArt, waiting] = useState(false)
  const [failedPage, failedArt] = useState(null)
  const [reloadArt, refreshArt] = useState(0)
  const [silent, showSilent] = useState(false)
  const track = (i) => (published ? recording(book.id, i, en) : null)
  const [status, report] = useState('')
  const [busy, work] = useState(false)
  const [file, prepare] = useState(null)
  const [shareLink, copy] = useState('')
  const [print, preview] = useState(false)
  const [printing, ready] = useState(false)
  const start = useRef(null)
  const alive = useRef(true)
  const speech = useSpeech()
  const pages = book.pages
  const page = pages[index]
  const last = index === pages.length - 1
  const name = title(book, en)
  const line = en ? page.en : page.zh
  const audible =
    speech.line === line && speech.en === en && ['playing', 'paused', 'starting'].includes(speech.status)
  const lastTap = useRef(-Infinity)
  const [tapTip, note] = useState('')
  useEffect(() => {
    note('')
    lastTap.current = -Infinity
  }, [index, en])
  useEffect(() => {
    if (speech.status === 'idle') note('')
  }, [speech.status])
  function toggleRead(cycle) {
    const now = performance.now()
    if (waitingForArt && !cycle) {
      stop()
      lastTap.current = now
      read(index, false)
      return
    }
    if (waitingForArt) {
      note(t('正在等插画，连点不会重复播放。', 'Waiting for the illustration. No replay queued.'))
      return
    }
    if (speech.status !== 'unavailable' && now - lastTap.current < 850) {
      lastTap.current = now
      tapMessage(t, speech.status)
      return
    }
    if (audible && auto === cycle) {
      if (speech.status === 'starting') {
        tapMessage(t, speech.status)
        return
      }
      lastTap.current = now
      note('')
      if (speech.status === 'paused') resumeSpeech()
      else if (!pauseSpeech()) stop()
      return
    }
    note('')
    lastTap.current = now
    if (audible) stopSpeech()
    read(index, cycle)
  }
  function readIcon(cycle) {
    if (!audible || auto !== cycle) return cycle ? <Play weight="fill" /> : <BookOpen />
    if (speech.status === 'starting') return <SpinnerGap className="spinning" />
    return speech.status === 'paused' ? <Play weight="fill" /> : <Pause weight="fill" />
  }
  function readLabel(cycle) {
    if (!audible || auto !== cycle) return cycle ? t('连续听', 'Read aloud') : t('朗读本页', 'Read page')
    if (speech.status === 'starting') return t('准备中……', 'Loading…')
    return speech.status === 'paused' ? t('继续朗读', 'Resume') : t('暂停', 'Pause')
  }
  const back = () => go('stories', published ? undefined : 'mine')
  function stop() {
    sequence.current++
    waiting(false)
    failedArt(null)
    note('')
    continuous(false)
    stopSpeech()
  }
  function move(i) {
    showSilent(false)
    if (i < 0 || i >= pages.length) return
    stop()
    show(i)
  }
  async function read(i, cycle, token = ++sequence.current) {
    showSilent(false)
    if (failedPage === index && cycle) refreshArt((n) => n + 1)
    failedArt(null)
    continuous(cycle)
    // Auto-turn waits for decoded art. A manual single-page request can play immediately.
    // Manual turns, language changes, stopping and leaving invalidate the wait.
    const url = pageFor(book, i)
    if (cycle && !imageReady(url)) {
      waiting(true)
      const ready = await warmImage(url, 'high')
      if (!alive.current || sequence.current !== token) return
      waiting(false)
      note('')
      if (!ready) {
        failedArt(i)
        continuous(false)
        return
      }
    }
    if (!alive.current || sequence.current !== token) return
    show(i)
    speak(en ? pages[i].en : pages[i].zh, en, {
      clip: track(i),
      onEnd() {
        if (!alive.current || sequence.current !== token) return
        if (cycle && i < pages.length - 1) {
          read(i + 1, true, token)
        } else continuous(false)
      },
      onError: () => {
        continuous(false)
        showSilent(true)
      },
    })
  }
  useEffect(() => {
    alive.current = true
    const hidden = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', hidden)
    if (ctx.readOnOpen && published) read(0, true)
    return () => {
      alive.current = false
      sequence.current++
      document.removeEventListener('visibilitychange', hidden)
      stopSpeech()
    }
  }, [])
  useEffect(() => {
    function keys(e) {
      if (e.altKey || e.metaKey || e.ctrlKey || document.querySelector('dialog[open]') || print) return
      if (e.key === 'ArrowRight') move(index + 1)
      if (e.key === 'ArrowLeft') move(index - 1)
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [index, print])
  // Include versions so a redrawn page never resolves to a stale preview.
  const pageKeys = JSON.stringify(pages.map((_, i) => pageFor(book, i)))
  const preload = React.useMemo(() => pageQueue(warmImage), [book.id])
  useEffect(
    () => preload(JSON.parse(pageKeys), index, navigator.connection?.saveData),
    [preload, pageKeys, index],
  )
  useEffect(() => {
    if (!print) return
    let canceled = false
    ready(false)
    Promise.all(Array.from(document.querySelectorAll('.paperPages img'), (img) => img.decode()))
      .then(() => {
        if (!canceled) ready(true)
      })
      .catch(() => {
        if (!canceled)
          report(t('有插图暂未载入，请稍后再试。', 'Some illustrations failed to load. Try again later.'))
      })
    return () => {
      canceled = true
    }
  }, [print])
  async function save(share = false) {
    if (busy) return
    stop()
    work(true)
    report('')
    try {
      const image = await exportBook({ ...book, title: name })
      if (!alive.current) return
      if (share) prepare(image)
      else downloadFile(image)
    } catch {
      report(
        t(
          '保存失败，请检查图片是否都能打开后再试，或使用打印。',
          'Check that all illustrations load or use Print instead.',
        ),
      )
    } finally {
      work(false)
    }
  }
  async function send() {
    const link = published ? publicLink('stories/' + book.id) : ''
    const data = published ? { title: name, url: link } : { title: name, files: [file] }
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare(data))) await navigator.share(data)
      else if (link) copy(link)
      else downloadFile(file)
    } catch (e) {
      if (e.name !== 'AbortError') {
        if (link) copy(link)
        else downloadFile(file)
      }
    } finally {
      prepare(null)
    }
  }
  const experiment = book.lab && descriptions[book.lab]
  const label = t('AI 生成内容，请家长先核对。', 'AI-generated content. Please review together.')
  if (print)
    return (
      <main className="sheet printArea">
        <div className="actions">
          <Button
            variant="secondary"
            onClick={() => {
              preview(false)
              ready(false)
              report('')
            }}
          >
            <ArrowLeft />
            {t('返回阅读', 'Return to reader')}
          </Button>
          <Button variant="primary" disabled={!printing} onClick={() => window.print()}>
            <Printer />
            {printing
              ? t('打印或存为 PDF', 'Print or save as PDF')
              : t('正在准备插图……', 'Loading illustrations…')}
          </Button>
        </div>
        <ErrorNote>{status}</ErrorNote>
        <div className="paperPages">
          {pages.map((p, i) => (
            <section key={i} className={p.en?.length > 145 || p.zh.length > 46 ? 'longText' : ''}>
              <div className="folio">
                <h2>{name}</h2>
                <span>
                  {String(i + 1).padStart(2, '0')} / {String(pages.length).padStart(2, '0')}
                </span>
              </div>
              <img src={imageSource(p)} alt={name} loading="eager" />
              <p lang="zh-CN">
                {p.zh.split(/(?<=[！？。])(?=[^”’])/u).map((part, i) => (
                  <span key={i}>{part}</span>
                ))}
              </p>
              <p lang="en">{p.en}</p>
              <small>
                <strong>彩虹桥 KidBridge</strong>
                <span>{label}</span>
              </small>
            </section>
          ))}
        </div>
      </main>
    )
  return (
    <main className="reader" lang={en ? 'en' : 'zh-CN'}>
      {trying && activity && (
        <Dialog
          title={t('和团团一起试', 'Try it with Tuantuan')}
          t={t}
          close={returnToPage}
          className="bookTry"
        >
          <div className="inquiry">
            <Experiment
              task={activity.tasks[0]}
              line={activity.lines[1]}
              en={en}
              t={(a, b) => (en ? b : a)}
              next={returnToPage}
              returnLabel={t('回到第 ' + (index + 1) + ' 页', 'Back to page ' + (index + 1))}
            />
          </div>
        </Dialog>
      )}
      <div className="readerBar">
        <Button className="back" onClick={back}>
          <ArrowLeft />
          {published ? t('绘本馆', 'Stories') : t('我的创作', 'My books')}
        </Button>
        <Button className="back" onClick={() => go('home')}>
          <HouseLine />
          {t('回首页', 'Home')}
        </Button>
        {published && <Favorite name={name} slug={'stories/' + book.id} ctx={{ ...ctx, en, t }} />}
        {page.en && (
          <RadioGroup className="segments" aria-label={t('阅读语言', 'Reading language')}>
            {['中文', 'English'].map((label, i) => (
              <Radio
                key={i}
                onClick={() => {
                  stop()
                  showSilent(false)
                  lang(!!i)
                  try {
                    localStorage.setItem(languageKey, i ? 'en' : 'zh')
                  } catch {}
                }}
                checked={en === !!i}
              >
                {label}
              </Radio>
            ))}
          </RadioGroup>
        )}
      </div>
      <section
        className="readingSpread"
        onTouchStart={(e) => {
          start.current = e.touches.length === 1 ? e.touches[0] : null
        }}
        onTouchEnd={(e) => {
          if (!start.current) return
          const dx = e.changedTouches[0].clientX - start.current.clientX
          const dy = e.changedTouches[0].clientY - start.current.clientY
          start.current = null
          if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) move(index + (dx < 0 ? 1 : -1))
        }}
      >
        <div className="readerArt">
          <BookImage
            priority
            reader
            onRetryArt={() => {
              if (failedPage === index) failedArt(null)
            }}
            thumbnail={published ? pageMinis['./book-minis/' + book.id + '-' + (index + 1) + '.webp'] : null}
            english={en}
            key={imageSource(page) + ':' + reloadArt}
            width={768}
            height={768}
            src={pageFor(book, index)}
            alt={name + ' · ' + (index + 1)}
          />
        </div>
        <div className="passage">
          <div className="readerTitle">
            <h1>{name}</h1>
            <span>
              {index + 1} / {pages.length}
            </span>
          </div>
          <p className="readingText" aria-live="polite" lang={en ? 'en' : 'zh-CN'}>
            {line}
          </p>
          {!last && index % 2 === 1 && (
            <details
              key={index}
              className="pageQuestion"
              onToggle={(e) => {
                if (e.currentTarget.open) stop()
              }}
            >
              <summary>{en ? 'Pause and talk' : '停一下，说一说'}</summary>
              {prompts[book.id]?.[(index - 1) / 2]?.[Number(en)] ||
                (index % 4 === 1
                  ? en
                    ? 'What do you think will happen next?'
                    : '你猜下一页会发生什么？'
                  : en
                    ? 'What changed since the last page? Point it out.'
                    : '和上一页比，哪里变了？指给我看吧。')}
            </details>
          )}
          {silent && (
            <p className="readerAlert" role="status">
              {t(
                '这页暂时没有声音，已暂停翻页。可以点“朗读本页”重试，或手动翻页。',
                'No audio was detected. Auto-turn has stopped. Retry with Read page or turn the page by hand.',
              )}
            </p>
          )}
          {silent && published && !track(index) && (
            <Button variant="link" onClick={() => ctx.listenBook('mix')}>
              {t('听有配音的《绿色躲在哪儿？》', 'Listen to Where Is Green Hiding?')}
              <ArrowRight />
            </Button>
          )}
          <div className="actions narrate">
            <Toggle variant="secondary" pressed={audible && !auto} onClick={() => toggleRead(false)}>
              {readIcon(false)}
              {readLabel(false)}
            </Toggle>
            <Toggle variant="secondary" pressed={auto && audible} onClick={() => toggleRead(true)}>
              {readIcon(true)}
              {readLabel(true)}
            </Toggle>
            <Button
              type="button"
              variant="secondary"
              className="readerStop"
              disabled={!audible && !waitingForArt}
              onClick={stop}
            >
              <StopCircle weight="fill" />
              {t('停止', 'Stop')}
            </Button>
          </div>
          {failedPage !== null && failedPage !== index && (
            <div role="alert" className="readerAlert">
              {t(
                '下一页的插图没有加载好，连续听已暂停。',
                'Read aloud paused because the next picture didn’t load.',
              )}
              <Button type="button" variant="link" onClick={() => read(failedPage, true)}>
                {t('重试并继续听', 'Retry and continue')}
              </Button>
            </div>
          )}
          {(audible || waitingForArt) && (
            <div role="status" className="readState">
              {tapTip ||
                (waitingForArt
                  ? t('正在准备插画……', 'Preparing illustration…')
                  : speech.status === 'paused'
                    ? t('已暂停', 'Paused')
                    : speech.status === 'starting'
                      ? t('正在准备朗读', 'Preparing audio')
                      : t('正在朗读', 'Playing'))}
            </div>
          )}
          <div className="turnPage">
            <Button variant="secondary" disabled={!index} onClick={() => move(index - 1)}>
              <CaretLeft />
              {t('上一页', 'Back')}
            </Button>
            <Button variant="primary" onClick={() => move(last ? 0 : index + 1)}>
              {last ? t('再读一次', 'Read again') : t('下一页', 'Next')}
              <CaretRight />
            </Button>
          </div>
          {activity && (
            <Button
              className="pageDiscovery"
              onClick={() => {
                stop()
                investigate(true)
              }}
            >
              <Compass weight="duotone" />
              {t('动手试 · ', 'Try it · ')}
              {en ? invitation[3] : invitation[2]}
              <ArrowRight />
            </Button>
          )}
          {last && experiment && (
            <Button className="more nextLab" onClick={() => go(book.subject || 'activities', book.lab)}>
              <Compass />
              {t(experiment[2], experiment[3])}
              <ArrowRight />
            </Button>
          )}
        </div>
      </section>
      <div className="readerTools">
        <Button variant="link" disabled={busy} onClick={() => save(false)}>
          <FileArrowDown />
          {busy ? t('正在准备……', 'Preparing…') : t('保存双语长图', 'Save image')}
        </Button>
        <Button
          variant="link"
          onClick={() => {
            stop()
            report('')
            preview(true)
            window.scrollTo(0, 0)
          }}
        >
          <Printer />
          {t('打印', 'Print')}
        </Button>
        <Button variant="link" disabled={busy} onClick={() => (published ? send() : save(true))}>
          <ShareNetwork />
          {published ? t('分享链接', 'Share link') : t('分享图片', 'Share image')}
        </Button>
        {published && ctx.live && experiment && (
          <Button
            variant="link"
            onClick={() =>
              ctx.startTopic(
                name,
                t(experiment[2], experiment[3]),
                ctx.sampleBand?.older ?? (ctx.age ? ctx.age >= 5 : book.age >= 5),
                en,
              )
            }
          >
            {t('用这本书备课', 'Plan a lesson')}
            <ArrowRight />
          </Button>
        )}
        {!published && ctx.live && (
          <Button variant="link" onClick={() => go('studio', book.id)}>
            <PaintBrush />
            {t('管理插画', 'Edit pictures')}
          </Button>
        )}
      </div>
      <p className="note readerCredits">
        {track(index)
          ? t(
              'AI 生成内容，请家长先核对。本页含 AI 朗读。',
              'AI-generated content. Please review together. Includes AI narration.',
            )
          : t(
              'AI 生成内容，请家长先核对。优先使用设备语音，必要时由浏览器本地合成。',
              'AI-generated content. Please review together. Uses your device voice with a local backup.',
            )}
      </p>
      <ErrorNote>{status}</ErrorNote>
      {file && (
        <Dialog title={t('只分享这张长图', 'Share this image')} close={() => prepare(null)} t={t}>
          <p>
            {t(
              '不会生成公开链接。请先核对图片和文字，不要分享私人信息。设备不支持分享时可直接保存。',
              'No public link is created. Review the image and text for personal details. Save the file if sharing is unavailable.',
            )}
          </p>
          <div className="actions">
            <Button variant="secondary" onClick={() => prepare(null)}>
              {t('取消', 'Cancel')}
            </Button>
            <Button variant="primary" onClick={send}>
              <ShareNetwork />
              {t('分享或保存', 'Share or save')}
            </Button>
          </div>
        </Dialog>
      )}
      {shareLink && (
        <Dialog title={t('分享公开绘本', 'Share a public story')} close={() => copy('')} t={t}>
          <label>
            {t('复制绘本链接', 'Copy this link')}
            <TextField readOnly data-first value={shareLink} onFocus={(e) => e.target.select()} />
          </label>
          <Button
            variant="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shareLink)
                copy('')
              } catch {
                document.querySelector('dialog input')?.select()
              }
            }}
          >
            <CheckCircle />
            {t('复制链接', 'Copy link')}
          </Button>
        </Dialog>
      )}
    </main>
  )
}
