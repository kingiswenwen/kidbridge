// A deliberate selection in this tab wins over a source lesson's age.
// Undefined means no choice yet. False is an explicit 3–4 selection.
export function lessonAge(selection, source, fallback = false) {
  if (typeof selection?.older === 'boolean') return selection.older
  return typeof source?.older === 'boolean' ? source.older : fallback
}

export function lessonAgeLabel(book, en) {
  if (book.allAges) return en ? 'All ages' : '全部年龄'
  if ([3, 4, 5, 6, 7].includes(book.ageYears)) return en ? 'Age ' + book.ageYears : book.ageYears + ' 岁'
  return (book.older ? '5–6' : '3–4') + (en ? ' yrs' : ' 岁')
}
