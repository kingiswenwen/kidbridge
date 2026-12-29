import { validWorkshop } from '../../server/taskBrief.mjs'
import { validExperiment } from './experimentRules.js'
// Approximate time for one activity, not a timer or an activity history.
// [recommended age, minutes, Chinese, English, icon or illustration]
export const descriptions = {
  boots: [3, 3, '配好一双雨靴，数数一共有几只', 'Match the boots, then count them', 'boots'],
  balance: [4, 3, '调一调，让两篮水果一样多', 'Balance two baskets of fruit', 'Scales'],
  count: [3, 2, '点一点，每个只数一次', 'Touch each object once', 'NumberCircleOne'],
  compare: [3, 2, '比较两堆实物的多少', 'Find the bigger group', 'ChartBar'],
  split: [4, 3, '把水果分进两个篮子', 'Share fruit between baskets', 'Basket'],
  pattern: [4, 3, '看图找出重复的顺序', 'Spot a repeating sequence', 'Shapes'],
  plus: [5, 3, '合并两组，数一共几个', 'Join groups and find the total', 'PlusCircle'],
  minus: [5, 3, '拿走几个，看还剩多少', 'Take some away and count the rest', 'MinusCircle'],
  neighbor: [4, 2, '找到紧挨着的数字', 'Find the next number', 'ListNumbers'],
  vowels: [3, 2, '听六个单韵母，学着做口形', 'Hear six vowels and try each mouth shape', 'Ear'],
  initials: [4, 3, '跟例词感受唇齿和舌头的位置', 'Explore how initial sounds are made', 'MicrophoneStage'],
  tone: [4, 2, '跟读 mā、má、mǎ、mà', 'Hear and repeat the four tones', 'Waveform'],
  spell: [5, 3, '听词，试着把音节拼起来', 'Blend sounds into a syllable', 'TextAa'],
  match: [3, 2, '听中文词语，找出图片', 'Match a Mandarin word to its picture', 'Headphones'],
  spellPairs: [5, 3, '找出图片和拼音的对应关系', 'Pair pictures with written Pinyin', 'PuzzlePiece'],
  fruit: [3, 2, '认识苹果、香蕉等四种水果', 'Meet four fruits', 0],
  animals: [3, 2, '听听小猫、小鸟用英语怎么说', 'Say four animal names', 5],
  garden: [3, 2, '在花园里认识花草和太阳', 'Discover plants and sunshine', 10],
  pond: [3, 2, '跟着小鸭学四个新词', 'Meet a duck and friends', 15],
  school: [4, 2, '打开书包，认识学习用品', 'Look inside a school bag', 18],
  sky: [4, 2, '找找云、月亮和星星', 'Discover clouds, the moon and stars', 21],
  snack: [3, 2, '早餐桌上有什么？', 'Name the things on a breakfast table', 24],
  farm: [3, 2, '听听农场动物的英文名', 'Get to know four farm animals', 30],
  listen: [3, 2, '听英文找图，可看中英提示', 'Listen and find a picture, with bilingual clues', 'Headphones'],
  pairs: [5, 3, '把图片和英文单词连起来', 'Pair a picture with its English word', 'PuzzlePiece'],
  sentence: [5, 3, '听一句，跟读一句', 'Practise a short sentence aloud', 'ChatsCircle'],
  colors: [3, 2, '点读六种常见颜色', 'Name six familiar colors', 'Palette'],
  sequence: [4, 3, '听故事，再按顺序摆好三张图', 'Rebuild a story with three pictures', 'Cards'],
  sun: [5, 3, '对比地球和火星绕太阳一圈的时间', 'Race two planets around the Sun', 'spot-3'],
  gear: [5, 3, '加一个齿轮，看看转向会怎么变', 'See what one more gear changes', 'spot-4'],
  paint: [3, 2, '选两种颜料，调出新颜色', 'Choose two paints to discover a new color', 'spot-5'],
  sprout: [3, 3, '让两颗豆子喝不同的水量', 'Compare a dry bean and a damp one', 'spot-6'],
  shadows: [4, 3, '移动小车，观察影子大小', 'Move a little car to change its shadow', 'spot-7'],
  phases: [5, 3, '拨动月历，看月亮的亮面变化', 'Follow the changing sunlit part of the Moon', 'word-21'],
}
export const subjectIntro = {
  activities: ['调色、光影和生长', 'Color, light and growth'],
  math: ['点数、比较、分一分', 'Count, compare and share'],
  pinyin: ['听发音，跟着拼', 'Listen and blend sounds'],
  english: ['看图片，学着说', 'Pictures, words and phrases'],
}
export const oldActivities = {
  split: 'math/split',
  neighbor: 'math/neighbor',
  compare: 'math/compare',
  pattern: 'math/pattern',
  initials: 'pinyin/initials',
  spell: 'pinyin/spell',
  animals: 'english/animals',
  colors: 'english/colors',
}
export const favoriteKey = 'kidbridge-favorites-v1'
export const preferenceKey = 'kidbridge-preferences-v1'
export const courseKey = 'kidbridge-family-courses-v1'
export const bookKey = 'kidbridge-storybooks-v1'
export const contact = 'wenchengliang@wynsunny.cn'
export const region =
  import.meta.env?.MODE === 'international' || globalThis.location?.hostname === 'kidbridge.wynsunny.top'
    ? 'international'
    : 'domestic'
export const domestic = region === 'domestic'
export const fileBase = '/static/kb2-art'
export const spot = (n) => fileBase + '/spots/' + n + '.webp'
export function olderBand(age) {
  return Number(age) >= 5
}
export function showAge(age, en) {
  return age ? (en ? 'Age ' + age : age + ' 岁') : en ? 'All ages' : '全部年龄'
}
export function lengthLabel(min, en) {
  return en ? '~' + min + ' min' : '约 ' + min + ' 分钟'
}
export function ageHint(min, en, max = 7) {
  return en ? 'Ages ' + min + '–' + max : min + '–' + max + ' 岁'
}
export function forAge(list, age) {
  return age ? list.filter((row) => descriptions[row[0]][0] <= age) : list
}
export const scienceTopics = [
  ['all', '全部科学', 'All science', null],
  ['light', '光与颜色', 'Light & color', ['paint', 'shadows']],
  ['nature', '植物', 'Plants', ['sprout']],
  ['space', '太空', 'Space', ['phases', 'sun']],
  ['motion', '机械', 'Machines', ['gear']],
]
export function scienceList(list, age, topic) {
  const eligible = forAge(list, age)
  const ids = scienceTopics.find(([id]) => id === topic)?.[3]
  return ids ? eligible.filter(([id]) => ids.includes(id)) : eligible
}
export function scienceFilters(list, age, requested) {
  const topics = scienceTopics
    .map(([id, zh, en]) => ({ id, zh, en, items: scienceList(list, age, id) }))
    .filter(({ items }) => items.length > 0)
  const selected = topics.find(({ id }) => id === requested) ?? topics[0]
  return { topics, topic: selected?.id ?? 'all', items: selected?.items ?? [] }
}
// A vocabulary theme counts as one activity, just like its card in the list.
export function activityCount(list, age, en) {
  const n = forAge(list, age).length
  if (!age) return en ? `${n} activities` : `共 ${n} 项活动`
  return en ? `${n} of ${list.length} activities` : `适龄 ${n} 项，共 ${list.length} 项`
}
export function safeList(key) {
  try {
    const items = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}
export function preferences() {
  try {
    const p = JSON.parse(localStorage.getItem(preferenceKey) || '{}')
    return {
      age: [3, 4, 5, 6, 7].includes(p.age) ? p.age : 0,
      language: ['zh', 'en'].includes(p.language) ? p.language : undefined,
    }
  } catch {
    return { age: 0 }
  }
}
export function localeFor(query, stored, site) {
  const q = new URLSearchParams(query).get('lang')
  if (q === 'en' || q === 'zh') return q
  if (['zh', 'en'].includes(stored)) return stored
  return site === 'international' ? 'en' : 'zh'
}
export function parseRoute(hash) {
  const raw = hash.replace(/^#\/?/, '').split('?')[0]
  const [page, id = ''] = raw.split('/')
  // Preserve saved links and progress keys from earlier versions.
  if (page === 'parent-check' || page === 'parent-preview') return ['trial', id]
  if (page === 'lesson-review') return ['preview', id]
  if (page === 'activities' && Object.hasOwn(oldActivities, id)) return oldActivities[id].split('/')
  return [page || 'home', id]
}
export function validTask(t) {
  if (t?.workshop && (!validWorkshop(t.workshop) || t.kind !== 'choice')) return false
  if (t?.kind === 'experiment')
    return validExperiment(t) && [t.hint, t.feedback].every((s) => typeof s === 'string' && s.trim())
  if (
    !t ||
    typeof t !== 'object' ||
    !['count', 'compare', 'build', 'choice', 'order', 'pair'].includes(t.kind)
  )
    return false
  if (['count', 'build'].includes(t.kind))
    return (
      typeof t.object === 'string' &&
      Number.isInteger(t.amount) &&
      t.amount >= 2 &&
      t.amount <= (t.kind === 'count' ? 5 : 9)
    )
  if (t.kind === 'compare')
    return (
      typeof t.object === 'string' &&
      [t.a, t.b].every((n) => Number.isInteger(n) && n > 0 && n <= 10) &&
      t.a !== t.b &&
      ['more', 'fewer'].includes(t.direction)
    )
  const labels = (items) =>
    Array.isArray(items) && items.every((label) => typeof label === 'string' && label.trim())
  if (!labels(t.options)) return false
  if (t.kind === 'choice')
    return (
      [2, 3].includes(t.options.length) &&
      (t.clues == null ||
        (Array.isArray(t.clues) &&
          t.clues.length === t.options.length &&
          t.clues.every((v, i) =>
            i === t.answer ? v === '' : typeof v === 'string' && v.trim() && v.length <= 115,
          ))) &&
      Number.isInteger(t.answer) &&
      t.answer >= 0 &&
      t.answer < t.options.length
    )
  if (t.options.length !== 3) return false
  return t.kind !== 'pair' || (labels(t.matches) && t.matches.length === 3)
}
function validCoach(c, tasks) {
  const phrase = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 400
  return (
    !!c &&
    (!c.paths ||
      (['practice', 'challenge'].every((k) =>
        [c.paths[k]?.intro, c.paths[k]?.question, c.paths[k]?.goal].every(phrase),
      ) &&
        c.paths.practice.question !== c.paths.challenge.question &&
        c.paths.challenge.question === c.next)) &&
    [c.question, c.home, c.next, c.support?.line].every(phrase) &&
    Array.isArray(c.ideas) &&
    c.ideas.length === 2 &&
    c.ideas.every((i) => phrase(i?.label) && phrase(i?.reply) && (i?.revisit == null || phrase(i.revisit))) &&
    c.ideas[0].label.trim() !== c.ideas[1].label.trim() &&
    c.ideas[0].reply.trim() !== c.ideas[1].reply.trim() &&
    Array.isArray(tasks) &&
    [c.support?.task, ...tasks].every((task) => validTask(task) && phrase(task.hint) && phrase(task.feedback))
  )
}
export function validLesson(item) {
  return !!(
    item &&
    typeof item.id === 'string' &&
    Number.isInteger(item.index) &&
    item.index >= 0 &&
    item.index < 3 &&
    [0, 1, 2].includes(item.mode) &&
    Array.isArray(item.lines) &&
    item.lines.length === 4 &&
    item.lines.every((v) => typeof v === 'string') &&
    Array.isArray(item.art) &&
    item.art.length === 4 &&
    item.art.every((n) => Number.isInteger(n) && n >= 0 && n <= 8) &&
    ['topic', 'custom', 'title', 'localTitle', 'illustration'].every(
      (k) => item[k] == null || typeof item[k] === 'string',
    ) &&
    (!item.coach || (item.lines.every((line) => line.trim()) && validCoach(item.coach, item.tasks))) &&
    (!item.tasks || (Array.isArray(item.tasks) && item.tasks.length === 2 && item.tasks.every(validTask)))
  )
}
export function updateItem(key, item, remove = false) {
  // Corrupt storage must never be overwritten by a failed read.
  const before = JSON.parse(localStorage.getItem(key) || '[]')
  if (!Array.isArray(before)) throw new Error('invalid library')
  const items = before.filter((b) => b?.id !== item.id)
  if (!remove) items.unshift(item)
  localStorage.setItem(key, JSON.stringify(items))
  window.dispatchEvent(new Event('kb-library'))
  return items
}
