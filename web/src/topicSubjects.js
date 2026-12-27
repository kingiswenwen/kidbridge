// Match the subject before its surroundings. The same key selects the activity,
// artwork and the checks applied to previously saved copies.
const names = {
  whale: [/鲸|鯨|\bwhales?\b/i, '海底鲸鱼', 'Whales under the sea'],
  turtle: [/海[龟龜]|\b(?:sea[ -]?|marine )?turtles?\b/i, '海洋海龟', 'Sea turtles in the ocean'],
  rocket: [
    /火箭|登月|\b(?:rocket(?:ship)?s?|moon mission|lunar lander)\b/i,
    '火箭月球',
    'A rocket to the Moon',
  ],
  peel: [
    /香蕉皮|香蕉.*滑倒|banana[ -]?(?:peel|skin)|slip\w*.*banana/i,
    '香蕉皮滑倒',
    'Slipping on a banana peel',
  ],
  autumn: [/秋叶|秋葉|秋天|秋季|落叶|落葉|秋风|autumn|fall (?:leaves|leaf)/i, '秋天的落叶', 'Autumn leaves'],
}
export function subjectOf(topic = '') {
  const text = String(topic ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
  return Object.keys(names).find((key) => names[key][0].test(text))
}
export const subjectNames = Object.values(names).map(([, zh, en]) => [zh, en])
export const subjectName = (key, en) => names[key]?.[en ? 2 : 1]
export function instruction(text) {
  return /提示词|请.{0,8}(?:生成|编写|输出|设计|创作|制作|教孩子)|(?:生成|生成一节|设计).{0,6}(?:课程|大纲|堂课)|学习目标|你是.{0,6}(?:助手|老师)|\b(?:prompt|json|system:|generate|write a|create (?:an? )?lesson|learning objective)\b/i.test(
    text,
  )
}
// Examine teaching text, never the language of a parent’s brief or the interface.
export function teachingLanguage(b) {
  const text = [...(b.lines || []).slice(1, 3), ...(b.tasks || []).flatMap((t) => t.options || [])].join(' ')
  const zh = (text.match(/\p{Script=Han}/gu) || []).length
  const en = (text.match(/[a-z]+/gi) || []).length
  if (zh >= 4 && zh > en * 2) return false
  if (en >= 4 && en > zh * 2) return true
  return b.en
}
