import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement, Suspense } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DelayedStatus, remainingDelay, routeModule } from '../src/routeLoading.js'

test('application, permission check and chunk share one wait threshold', () => {
  assert.equal(remainingDelay(100, 100), 600)
  // A 430 ms cold chunk should finish without a one-frame status flash.
  assert.equal(remainingDelay(100, 530), 170)
  assert.equal(remainingDelay(100, 700), 0)
  const status = (since) => renderToStaticMarkup(createElement(DelayedStatus, { since }, 'loading'))
  assert.equal(status(), '')
  assert.equal(status(performance.now() - 600), 'loading')
})

test('one classroom preload opens both views without a fallback, using current props', async () => {
  let loads = 0
  const classroom = routeModule(async () => {
    loads++
    return {
      Sample: () => 'sample',
      CoachLesson: ({ topic }) => topic,
    }
  })
  const play = classroom.page('CoachLesson')
  const sample = classroom.page('Sample')
  const render = (Page, topic) =>
    renderToStaticMarkup(createElement(Suspense, { fallback: 'loading' }, createElement(Page, { topic })))
  await Promise.all([classroom.preload(), classroom.preload()])
  assert.equal(render(play, 'count'), 'count')
  assert.equal(render(sample), 'sample')
  assert.equal(render(play, 'match'), 'match')
  assert.equal(loads, 1)
})

test('a failed speculative preload can be retried', async () => {
  let online = false
  const stories = routeModule(async () => {
    if (!online) throw new Error('offline')
    return { Stories: () => 'library' }
  })
  await assert.rejects(stories.preload(), /offline/)
  online = true
  await stories.preload()
  assert.equal(renderToStaticMarkup(createElement(stories.page('Stories'))), 'library')
})
