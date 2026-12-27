// Published titles only. Never derive a media URL from a local draft or an
// arbitrary hash. Private text uses the speech engine.
const editions = {
  tree: { zh: 8, en: 8 },
  boots: { zh: 6, en: 6 },
  mix: { zh: 8, en: 8 },
  moon: { zh: 8, en: 8 },
  luna: { zh: 8, en: 8 },
}
export function recording(id, index, en) {
  const lang = en ? 'en' : 'zh'
  if (!Object.hasOwn(editions, id) || !Number.isInteger(index) || index < 0 || !(editions[id][lang] > index))
    return null
  if ((id === 'mix' || id === 'moon') && index === 6)
    return '/static/kb-voice/books/' + id + '/' + lang + '-7-reviewed.mp3'
  if (id === 'luna' && index === 7) return '/static/kb-voice/books/luna/' + lang + '-ending.mp3'
  return '/static/kb-voice/books/' + id + '/' + lang + '-' + (index + 1) + '.mp3?v=2'
}
