// Published titles only. Never derive a media URL from a local draft or an
// arbitrary hash. Pages without a bundled recording keep device narration.
const editions = {
  mix: { zh: 8, en: 8 },
  moon: { zh: 8, en: 8 },
  luna: { zh: 8, en: 8 },
}
export function recording(id, index, en) {
  const lang = en ? 'en' : 'zh'
  if (!Object.hasOwn(editions, id) || !Number.isInteger(index) || index < 0 || !(editions[id][lang] > index))
    return null
  return '/static/kb-voice/books/' + id + '/' + lang + '-' + (index + 1) + '.mp3'
}

// The written edition remains intact in the reader, printout and image export.
export function isAbridged(id, index, en) {
  if (en) return false
  return (
    (id === 'mix' && index === 4) ||
    (id === 'luna' && index === 2) ||
    (id === 'moon' && [0, 6, 7].includes(index))
  )
}
