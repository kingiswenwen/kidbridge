import { subjectNames, subjectName } from './topicSubjects.js'
export const presetTopics = [
  ['种子怎么发芽？', 'How does a seed sprout?'],
  ['为什么月亮会变瘦？', 'Why does the Moon get thinner?'],
  ['蓝色和黄色混在一起会变成什么颜色？', 'What color do blue and yellow make together?'],
]
export const pickerTopics = [...presetTopics, ...subjectNames]
export function planTopic(form) {
  if (!form.topic?.trim() && form.index === 1) return subjectName('autumn', form.en)
  if (!form.topic?.trim() && form.index === 2) return form.en ? 'A yellow scarf' : '团团的黄围巾'
  return form.topic?.trim() || presetTopics[0][+form.en]
}
export const topicLanguage = (text, fallback) => (/\p{Script=Han}/u.test(text) ? false : fallback)
export function translatePlan(form, en, goals = []) {
  if (form.en === en) return form
  const topic = planTopic(form)
  const mode = goals.indexOf(form.custom)
  // Keep handwritten parent notes separate. Never send a translated preset
  // with a hidden note from the previous language.
  const notes = { ...form.notes, [+form.en]: mode === -1 ? form.custom : '' }
  return {
    ...form,
    en,
    languagePicked: true,
    notes,
    custom: notes[+en] || '',
    mode: mode === -1 ? form.mode : mode,
    topic: pickerTopics.find((pair) => pair.includes(topic))?.[+en] ?? form.topic,
  }
}
