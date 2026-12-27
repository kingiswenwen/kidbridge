import { forgetImages } from './BookImage'
import React, { useState, useEffect } from 'react'
import { Trash } from '@phosphor-icons/react'
import { title, request, problemText } from './catalog'
import { shelf, writeBook } from './library'
import { Dialog, ErrorNote } from './Commons'
export function DeleteBook({ ctx, book, close, onDone, remoteOnly = false }) {
  const { t, en, owner } = ctx
  const [remote, set] = useState(remoteOnly)
  const [working, wait] = useState(false)
  const [error, show] = useState('')
  async function remove() {
    if (working) return
    wait(true)
    show('')
    try {
      if (remote) {
        const result = await request('erase', { storyId: book.id, confirm: true }, 18000)
        if (!result?.erased) throw Error('erase')
      }
      forgetImages(book.id)
      if (!remoteOnly) writeBook(book, { remove: true })
      if (remote) owner.refresh()
      onDone()
    } catch (e) {
      show(
        e.status === 404
          ? t(
              '服务器没有这份草稿。若只需删除本机记录，请取消勾选后重试。',
              'No server draft. Clear the checkbox to remove just the local copy.',
            )
          : problemText(e, t),
      )
      wait(false)
    }
  }
  return (
    <Dialog
      t={t}
      title={
        remoteOnly
          ? t('删除服务器上的插画？', 'Erase server files?')
          : t('删除这本绘本？', 'Remove this book?')
      }
      close={close}
      busy={working}
    >
      <p>{remoteOnly ? book.day + ' · ' + book.id.slice(0, 8) : title(book, en)}</p>
      {!remoteOnly && (
        <p>
          {t(
            '这会删除当前浏览器中的绘本文字和记录。',
            'This removes the story text and entry from this browser.',
          )}
        </p>
      )}
      {!remoteOnly && owner.session.features?.erase && (
        <label className="consentLine">
          <input
            type="checkbox"
            checked={remote}
            onChange={(e) => set(e.target.checked)}
            disabled={working}
          />
          {t(
            '同时永久删除本站服务器上的插画和角色设定',
            'Also erase illustrations and character details on this server',
          )}
        </label>
      )}
      <p className="notice">
        {remote
          ? t(
              '删除后其他设备也无法再读取这些插画。无法撤销，已用名额不返还。',
              'Other devices will lose these images too. This cannot be undone. Used quota is not restored.',
            )
          : t(
              '服务端插画会保留。删除本机故事后，本站无法还原文字。',
              'Server illustrations are kept. The text cannot be recovered here.',
            )}
      </p>
      <ErrorNote>{error}</ErrorNote>
      <div className="actions">
        <button className="secondary" onClick={close} disabled={working} data-first>
          {t('取消', 'Cancel')}
        </button>
        <button className="primary danger" disabled={working} onClick={remove}>
          <Trash />
          {remote ? t('确认永久删除', 'Erase permanently') : t('只删本机', 'Remove here')}
        </button>
      </div>
    </Dialog>
  )
}
export function ServerFiles({ ctx }) {
  const { t, owner } = ctx
  const [list, set] = useState(null)
  const [error, warn] = useState('')
  const [remove, select] = useState(null)
  const [revision, update] = useState(0)
  useEffect(() => {
    if (!owner.session?.features?.assets) return
    let active = true
    warn('')
    request('assets', undefined, 15000)
      .then((data) => {
        if (active) set(data)
      })
      .catch((e) => {
        if (active) warn(problemText(e, t))
      })
    return () => {
      active = false
    }
  }, [revision, !!owner.session?.features?.assets])
  if (!owner.session?.features?.assets) return null
  const local = shelf()
  return (
    <section className="remoteList">
      <div className="sectionBar">
        <h2>{t('本站服务器上的作品', 'Files on this server')}</h2>
        <button className="link" onClick={() => update(revision + 1)}>
          {t('刷新', 'Refresh')}
        </button>
      </div>
      <p>
        {t(
          '这里只列出还可管理的服务器草稿。未在本机保存的作品按日期和编号识别，服务器无法恢复故事文字。',
          'Only available server drafts appear here. Dates and IDs identify books missing from this browser. The server cannot restore the text.',
        )}
      </p>
      <ErrorNote>{error}</ErrorNote>
      {!list && !error ? <p role="status">{t('读取中……', 'Loading…')}</p> : null}
      {list?.length === 0 ? (
        <p>{t('当前没有服务器草稿。', 'No server drafts.')}</p>
      ) : (
        list?.map((item) => {
          const match = local.find((b) => b.id === item.id)
          return (
            <article key={item.id}>
              <div>
                <strong>{match ? title(match, ctx.en) : item.id.slice(0, 8)}</strong>
                <small>
                  {item.day} · {item.images} / {item.pages} {t('张图', 'images')}
                  {item.running ? t(' · 正在绘制', ' · In progress') : ''}
                </small>
              </div>
              <button className="link dangerLink" disabled={item.running} onClick={() => select(item)}>
                <Trash />
                {t('删服务器文件', 'Erase server files')}
              </button>
            </article>
          )
        })
      )}
      {remove && (
        <DeleteBook
          ctx={ctx}
          book={remove}
          close={() => select(null)}
          remoteOnly
          onDone={() => {
            const match = local.find((b) => b.id === remove.id)
            if (match)
              writeBook({
                ...match,
                erased: true,
                pages: match.pages.map((p) => ({ ...p, imageUrl: '', version: 0 })),
              })
            select(null)
            update(revision + 1)
          }}
        />
      )}
    </section>
  )
}
