import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { countLesson } from '../../server/countLesson.mjs'
import { recordAction } from '../src/answerStats.js'
import { progressKey } from '../src/courseProgress.js'
import { courseKey } from '../src/guide.js'
import { stepCursor } from '../src/lessonPosition.js'
import { blockProfile } from '../src/learning.js'

test('comparison recaps distinguish both follow-ups and separate question totals from child progress', async (suite) => {
  const vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [
      {
        name: 'omit-browser-narration',
        load(id) {
          if (id.endsWith('/Voice.jsx'))
            return 'export const Voice = () => null, SpeechNotice = Voice, useLessonFeedback = () => () => {}'
        },
      },
    ],
  })
  suite.after(() => vite.close())
  const { CoachLesson } = await vite.ssrLoadModule('/src/Discovery.jsx')
  const { Family } = await vite.ssrLoadModule('/src/LearningReport.jsx')
  const { AttemptSummary } = await vite.ssrLoadModule('/src/AttemptSummary.jsx')
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => data.get(key) ?? null },
  })
  suite.after(() =>
    before ? Object.defineProperty(globalThis, 'localStorage', before) : delete globalThis.localStorage,
  )
  for (const en of [false, true]) {
    const t = (zh, english) => (en ? english : zh)
    const topic = t('数到五总会漏掉一个', 'My child misses one when counting to five.')
    const b = {
      ...countLesson(
        { topic, ageGroup: '7', en },
        {
          opening: t('小鸭来到雨伞旁。', 'Ducks waddle past the umbrellas.'),
          transfer: t('小鸭走到了池塘边。', 'Ducks come to the pond.'),
          cover: { focus: 'duck', accent: 'umbrella', layout: 'hills', palette: 'meadow' },
        },
      ),
      id: crypto.randomUUID(),
      topic,
      en,
      familyTrial: true,
      ageYears: 7,
      mode: 0,
      index: 0,
      art: [0, 0, 0, 0],
    }
    let stats = recordAction(undefined, 'first', 'retry', { predicted: true })
    stats = recordAction(stats, 'first', 'hint', { automatic: true })
    stats = recordAction(stats, 'first', 'hint')
    for (const phase of ['first', 'practice', 'test']) stats = recordAction(stats, phase, 'pass')
    const ref = crypto.randomUUID()
    const record = {
      activity: b.id,
      ref,
      stats,
      ...blockProfile(b, stats),
      idea: 1,
      helped: true,
      skipSavedInterest: true,
      steps: [{ step: 'first', issue: 'retry' }],
      done: true,
      transfer: true,
      challenge: 'independent',
    }
    const ctx = {
      t,
      en,
      age: 7,
      learning: { records: [record], index: 0, practiceInterest: 'train' },
      sync: {},
    }
    const outcomes = { first: true, practice: true, test: true }
    data.set(courseKey, JSON.stringify([b]))
    data.set(
      progressKey(b, 0),
      JSON.stringify({
        ...stepCursor('coach', 4, { outcomes, support: true, applying: true }),
        ref,
      }),
    )
    const render = (component, props) => renderToStaticMarkup(createElement(component, props))
    const report = render(CoachLesson, { b, ctx })
    assert.match(report, en ? /Correct independently · 2/ : /独立答对 · 2 题/)
    assert.match(
      report,
      en ? /Manual hints · 1.*Automatic matching hints · 1/ : /手动提示 1 次.*自动配对提示 1 次/,
    )
    const routes = report.split('followRoutes')[1].split('nextQuestion')[0]
    assert.ok(routes.includes(b.coach.paths.practice.question))
    assert.ok(routes.includes(b.coach.paths.challenge.question))
    assert.match(routes, en ? /Count together.*show why by matching/ : /一起逐个点数.*用配对说明理由/)
    assert.doesNotMatch(routes, /火车|train/i)

    ctx.learning.records.push({ ...record, trial: true }, { ...record, challenge: 'skipped' })
    const profile = render(Family, { ctx })
    assert.match(profile, en ? /Skill observations.*Practicing.*Mastered/ : /能力观察.*正在练.*已掌握/)
    assert.match(profile, en ? /1 new problem solved independently/ : /独立答对 1 道新题/)
    assert.doesNotMatch(profile, /火车站|train station/i)
    const summary = (report) => render(AttemptSummary, { report, t, activity: b })
    for (const item of [{ trial: true, stats }, { challenge: 'independent' }])
      assert.doesNotMatch(summary(item), /独立答对|Correct independently/)
    let first = recordAction(undefined, 'first', 'pass', { predicted: true })
    first = recordAction(first, 'first', 'pass')
    const skipped = recordAction(first, 'test', 'skip')
    assert.match(summary({ stats: skipped }), en ? /Correct independently · 1/ : /独立答对 · 1 题/)
    const hinted = recordAction(recordAction(undefined, 'test', 'hint'), 'test', 'pass')
    assert.match(summary({ stats: hinted }), en ? /Correct independently · 0/ : /独立答对 · 0 题/)
  }
})
