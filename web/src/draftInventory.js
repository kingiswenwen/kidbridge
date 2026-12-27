import { currentBook } from './library.js'

// A missing local entry is only evidence about this browser. Never infer
// ownership, completion or permission to delete from the number of images.
export function draftInventory(server, local) {
  const byId = new Map(local?.map((book) => [book.id, book]))
  return server.map(({ id, day, pages, images, running }) => {
    const book = byId.get(id)
    const state = running
      ? 'busy'
      : !local
        ? 'unknown'
        : !book
          ? 'unmatched'
          : currentBook(book)
            ? 'matched'
            : 'archived'
    return {
      reference: id.slice(0, 8),
      day,
      pages,
      images,
      state,
      incomplete: images < pages,
      review: state === 'unmatched' || (!running && images < pages),
    }
  })
}

export function inventoryLabel(state, t) {
  switch (state) {
    case 'busy':
      return t('绘制中，暂不清理', 'In progress · Keep')
    case 'unknown':
      return t('本机清单不可读', 'Local inventory unavailable')
    case 'unmatched':
      return t('本机未匹配，需跨设备核对', 'No match here · Check other devices')
    case 'archived':
      return t('本机有旧版原件', 'Earlier copy on this device')
    default:
      return t('本机有原件', 'Saved on this device')
  }
}
