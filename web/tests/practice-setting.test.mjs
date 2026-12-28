import test from 'node:test'
import assert from 'node:assert/strict'
import { practicePrompt, inSetting, interestOptions } from '../src/practiceSetting.js'
import { motifs, workshopFor, arithmeticResult, workshopTopic } from '../../server/taskBrief.mjs'
import { practiceWorkshop } from '../src/learning.js'
import { parseRoute } from '../src/guide.js'
import { resumeAfterLogin } from '../src/access.js'

test('interest applies to the checked local problem, including the new hour and subtraction across ten', () => {
  const math = practiceWorkshop({ workshop: workshopFor('16−8') })
  assert.equal(arithmeticResult(math), 7)
  assert.match(practicePrompt(math, 'dinosaur', false), /恐龙.*15.*8.*15 − 8/)
  const clock = practiceWorkshop({ workshop: workshopFor('5:30') })
  assert.match(practicePrompt(clock, 'train', true), /train.*6:30/)
  for (const row of interestOptions(false)) {
    for (const en of [true, false]) {
      const label = motifs[row.id][+en]
      const shared = inSetting(row.id, en, en ? 'Share 8 bananas.' : '分 8 根香蕉。')
      assert.ok(shared.toLowerCase().includes(label))
      assert.equal(inSetting(row.id, en, shared), shared)
      for (const q of [math, clock, workshopFor('5+2')]) {
        assert.ok(practicePrompt(q, row.id, en).toLowerCase().includes(label))
        assert.equal(practicePrompt(q, '', en, workshopTopic(q, en)), workshopTopic(q, en))
      }
    }
  }
  assert.throws(() => practicePrompt({ type: 'clock', h: 16, m: 20 }, 'train', true))
})
test('translated interest labels are unique, keep original keys and reject duplicate display names', () => {
  const duplicate = { ...motifs, extra: [' 火车 ', 'TRAINS', '🛤️'] }
  for (const en of [true, false]) {
    const rows = interestOptions(en, duplicate)
    assert.deepEqual(
      rows.map((r) => r.id),
      Object.keys(motifs),
    )
    assert.equal(rows.filter((r) => r.label === (en ? 'Trains' : '火车')).length, 1)
  }
})
test('new parent routes preserve existing preview and review links', () => {
  for (const [next, old] of [
    ['parent-preview', 'trial'],
    ['lesson-review', 'preview'],
  ]) {
    assert.deepEqual(parseRoute('#' + next + '/example'), parseRoute('#' + old + '/example'))
    assert.ok(resumeAfterLogin('#' + next + '/example'))
  }
})
