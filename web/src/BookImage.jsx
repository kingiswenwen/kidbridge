import { Button } from './Controls'
import { thumbnail as publicMini } from './artPreviews'
import React, { useState } from 'react'
import { Picture } from './Commons'
import { imageSource } from './library'

import { useDecodedImage, previewSource, isPrivate } from './imageCache'
export { warmImage, imageReady, forgetImages } from './imageCache'
const root = '/static/kb2-art/fast/'
export const coverFor = (book) =>
  root +
  (book.id === 'tree' ? '' : book.id + '-') +
  (book.id === 'mix' ? '2' : book.id === 'luna' ? '1' : '0') +
  '.webp'
export function pageFor(book, i) {
  const page = book.pages[i]
  return ['tree', 'boots'].includes(book.id)
    ? root + 'page-' + (book.id === 'tree' ? '' : 'boots-') + (i + 1) + '.webp'
    : imageSource(page)
}
export function BookImage({ src, ...props }) {
  return <Cached key={src} src={src} {...props} />
}
function Cached({ src, priority, english, reader, thumbnail, onRetryArt, ...props }) {
  const [miniFailed, noMini] = useState(false)
  const mini =
    thumbnail || publicMini(src) || (isPrivate(src) && src + (src.includes('?') ? '&' : '?') + 'preview=tiny')
  const [ready, retry] = useDecodedImage(src, priority)
  const preview =
    mini && !miniFailed ? (
      <img
        {...props}
        className={(props.className || '') + ' artReady'}
        data-preview="tiny"
        src={mini}
        fetchPriority={priority ? 'high' : 'auto'}
        onError={() => noMini(true)}
      />
    ) : null
  if (ready === null) {
    if (!reader) return preview || <Picture {...props} priority src={previewSource(src)} />
    return (
      <div className="readerImageRetry">
        {preview}
        <p role="status">
          {english
            ? 'The full picture didn’t load. You can still read this page.'
            : '清晰插图未载入，仍可朗读本页。'}
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            onRetryArt?.()
            noMini(false)
            retry()
          }}
        >
          {english ? 'Retry illustration' : '重新加载插画'}
        </Button>
      </div>
    )
  }
  if (!ready && preview) return preview
  if (!ready)
    return (
      <span role="status" className="bookSkeleton skeleton">
        {(english ?? document.documentElement.lang === 'en') ? 'Loading illustration…' : '正在加载插画……'}
      </span>
    )
  return <Picture {...props} priority src={ready} />
}
