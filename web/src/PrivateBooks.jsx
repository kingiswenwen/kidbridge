import { Button, CheckField } from './Controls'
import { draftInventory, inventoryLabel } from './draftInventory'
import { bookKey } from './guide'
import { forgetImages } from './BookImage'
import React, { useState, useEffect } from 'react'
import { Trash } from '@phosphor-icons/react'
import { title, request, problemText } from './catalog'
import { shelf, writeBook, validBook } from './library'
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
          <CheckField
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
        <Button variant="secondary" onClick={close} disabled={working} data-first>
          {t('取消', 'Cancel')}
        </Button>
        <Button variant="primary" className="danger" disabled={working} onClick={remove}>
          <Trash />
          {remote ? t('确认永久删除', 'Erase permanently') : t('只删本机', 'Remove here')}
        </Button>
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
    set(null)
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
  let local
  try {
    const raw = JSON.parse(localStorage.getItem(bookKey) ?? '[]')
    if (Array.isArray(raw) && raw.every(validBook)) local = raw
  } catch {
    /* Unreadable storage cannot establish an orphan. */
  }
  const inventory = draftInventory(list || [], local)
  const review = inventory.filter((row) => row.review)
  function download() {
    const report = {
      site: location.hostname,
      checkedAt: new Date().toISOString(),
      scope: 'current browser only',
      items: inventory,
    }
    const href = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = href
    link.download = 'kidbridge-drafts-' + location.hostname + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(href), 20000)
  }
  return (
    <section className="remoteList">
      <div className="sectionBar">
        <h2>{t('本站服务器上的作品', 'Files on this server')}</h2>
        <Button variant="link" onClick={() => update(revision + 1)}>
          {t('刷新', 'Refresh')}
        </Button>
      </div>
      <p>
        {t(
          '这里只列出还可管理的服务器草稿。未在本机保存的作品按日期和编号识别，服务器无法恢复故事文字。',
          'Only available server drafts appear here. Dates and IDs identify books missing from this browser. The server cannot restore the text.',
        )}
      </p>
      <ErrorNote>{error}</ErrorNote>
      {!list && !error ? <p role="status">{t('读取中……', 'Loading…')}</p> : null}
      {list?.length > 0 && (
        <section className="draftChecklist">
          <h3>{t('服务器草稿清理清单', 'Server draft review')}</h3>
          <strong>
            {t(
              '共 ' + inventory.length + ' 份 · 待核对 ' + review.length + ' 份',
              inventory.length + ' total · ' + review.length + ' to review',
            )}
          </strong>
          <p>
            {t(
              '仅列本机未匹配或插画未齐的草稿。其他浏览器可能仍有原稿，请先比对并备份。清单不会删除任何文件。',
              'Review drafts missing here or with incomplete illustrations. Check other browsers and back up originals first. This list never deletes files.',
            )}
          </p>
          {!local && (
            <p role="alert">
              {t(
                '本机记录无法完整读取，不能判断是否缺少原稿。',
                'Local records could not be read completely. Matching is unavailable.',
              )}
            </p>
          )}
          {review.length > 0 && (
            <ul>
              {review.map((row, i) => (
                <li key={i}>
                  <strong>
                    {row.reference} · {row.day}
                  </strong>
                  <small>
                    {row.images} / {row.pages} {t('张图', 'images')} · {inventoryLabel(row.state, t)}
                  </small>
                </li>
              ))}
            </ul>
          )}
          <Button variant="secondary" onClick={download}>
            {t('导出服务器清单', 'Export server inventory')}
          </Button>
          <small>
            {t(
              '包含全部草稿的编号前缀、日期、图片数和核对状态，不含私人正文或插画。',
              'Includes all draft ID prefixes, dates, image counts and review status. Excludes private text and images.',
            )}
          </small>
        </section>
      )}
      {list?.length === 0 ? (
        <p>{t('当前没有服务器草稿。', 'No server drafts.')}</p>
      ) : (
        !!list && (
          <details>
            <summary>{t('逐项管理服务器文件', 'Manage individual server files')}</summary>
            {list.map((item, i) => {
              const row = inventory[i]
              return (
                <article key={item.id}>
                  <div>
                    <strong>
                      {row.reference} · {inventoryLabel(row.state, t)}
                    </strong>
                    <small>
                      {item.day} · {item.images} / {item.pages} {t('张图', 'images')}
                      {item.running ? t(' · 正在绘制', ' · In progress') : ''}
                    </small>
                  </div>
                  <Button
                    variant="link"
                    className="dangerLink"
                    disabled={item.running}
                    onClick={() => select(item)}
                  >
                    <Trash />
                    {t('删服务器文件', 'Erase server files')}
                  </Button>
                </article>
              )
            })}
          </details>
        )
      )}
      {remove && (
        <DeleteBook
          ctx={ctx}
          book={remove}
          close={() => select(null)}
          remoteOnly
          onDone={() => {
            const match = shelf().find((b) => b.id === remove.id)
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
