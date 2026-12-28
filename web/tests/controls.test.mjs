import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

test('both editions use the same controls, including less frequent owner and recovery flows', () => {
  for (const file of readdirSync('src').filter((name) => name.endsWith('.jsx'))) {
    const source = readFileSync('src/' + file, 'utf8')
    assert.doesNotMatch(source, /<(?:select|option)\b|window\.(?:alert|confirm|prompt)\(/, file)
    if (file === 'Controls.jsx') continue
    assert.doesNotMatch(source, /<(?:button|input|textarea|a)\b|aria-pressed=/, file)
    if (file !== 'Commons.jsx') assert.doesNotMatch(source, /<dialog\b/, file)
  }
})
