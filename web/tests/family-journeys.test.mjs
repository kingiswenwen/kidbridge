import test from 'node:test'
import assert from 'node:assert/strict'
import { homeChoice, resumeAfterLogin } from '../src/access.js'
import { lessonBlocked } from '../src/quotaText.js'
import { lessonCard } from '../src/lessons.js'
import { roundFor, mathFeedback, words } from '../src/materials.js'

test('age-appropriate home choices remain usable with no generation quota', () => {
  for (const live of [true, false]) {
    for (const quota of [
      { textRemaining: 0, planRemaining: 8 },
      { planRemaining: 0, textRemaining: 2 },
      { planReason: '服务暂不可用' },
    ]) {
      const blocked = lessonBlocked(quota)
      assert.equal(homeChoice({ live, blocked, tailored: true }), 'sample')
      assert.equal(homeChoice({ live, blocked, tailored: false }), 'template')
    }
  }
  assert.equal(homeChoice({ live: true, blocked: false, tailored: true }), 'ai')
  assert.equal(homeChoice({ live: false, blocked: false, tailored: true }), 'sample')
})
test('sign-in preserves a library filter, lesson, plan or book deep link', () => {
  for (const hash of [
    '#library',
    '#library/lessons',
    '#plan',
    '#trial/old',
    '#preview/old',
    '#stories/mine',
    '#studio/xyz',
    '#account',
    '#data',
    '#/outline/test',
  ])
    assert(resumeAfterLogin(hash), hash)
  for (const hash of ['#home', '#plants', '#library-other', '#subjects', ''])
    assert(!resumeAfterLogin(hash), hash)
})
test('an English template shows a Chinese catalog goal without changing the course', () => {
  const b = { index: 0, en: true, mode: 0 }
  assert.match(lessonCard(b, false).description, /种子/)
  assert.match(lessonCard(b, true).description, /seeds/)
  assert.equal(b.en, true)
})
test('success feedback confirms the actual numbers and side in both age bands', () => {
  for (const older of [true, false])
    for (let i = 0; i < 90; i++)
      for (const mode of ['count', 'compare', 'neighbor', 'plus', 'minus', 'split', 'pattern']) {
        const round = roundFor(mode, i, older),
          { answer, a, b } = round
        const en = mathFeedback(mode, round, [0, 1], (_, eng) => eng)
        const zh = mathFeedback(mode, round, [0, 1], (v) => v)
        assert(!/[一-龥]/.test(en))
        if (mode === 'compare') {
          assert.match(en, a > b ? /Left/ : /Right/)
          assert.match(zh, a > b ? /左边/ : /右边/)
        } else if (mode === 'pattern') {
          assert(en.includes(words[answer].en))
          assert(zh.includes(words[answer].zh))
        } else {
          assert(en.includes(String(answer)))
          assert(zh.includes(String(answer)))
        }
      }
})
