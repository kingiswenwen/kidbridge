import { Button } from './Controls'
import React from 'react'
import { place, sharesMatch } from './experimentRules'
import { friendName } from './coachSteps'

// The same live tool serves the parent demonstration and a checked child board.
// A move changes exactly one item and never calls the success handler.
export function ShareTutor({ task, values, method, change, t }) {
  const left = task.target - values.reduce((a, b) => a + b, 0)
  const each = Math.floor(task.target / values.length)
  const equal = sharesMatch(values, task.target)
  const low = Math.min(...values)
  const canGive = left > 0 && low < each && Math.max(...values) <= each
  const round = method === 'round'
  const text = equal
    ? t('一样多了！看看盘外还够不够一轮。', 'Equal now! Is there enough for another round?')
    : round && canGive
      ? t('一人一格，点亮每一格再看剩下的。', 'Tap one spot per friend. Then check what is left.')
      : method === 'excess'
        ? t('把每份排齐。多出来的能让每个人再拿一个吗？', 'Line up the rows. Can everyone get one more?')
        : t('一行代表一个朋友。比一比，哪行更长？', 'One row per friend. Which row is longer?')
  return (
    <section className="shareTutor" data-method={method}>
      <strong>
        {round
          ? t('换个办法 · 轮流送', 'Try taking turns')
          : method === 'excess'
            ? t('换个办法 · 留出零头', 'Try setting extras aside')
            : t('换个办法 · 排齐比一比', 'Try matching rows')}
      </strong>
      <p>{text}</p>
      <div className={round ? 'turnSlots' : 'matchRows'}>
        {values.map((n, i) => {
          const give = !equal && canGive && n === low
          const take = !equal && n > each && n > (task.initialEach ?? 0)
          const name = friendName(i, t, task)
          return (
            <Button
              type="button"
              key={i}
              disabled={!give && !take}
              onClick={() => change(place(values, task.target, i, take ? -1 : 1, task.initialEach ?? 0))}
              aria-label={
                name +
                ' · ' +
                n +
                (give ? t('，再送一个', ', give one') : take ? t('，拿回一个', ', take one back') : '')
              }
            >
              <span>{name}</span>
              {round ? (
                <b>
                  {give ? '＋' : take ? '−' : '✓'} {n}
                </b>
              ) : (
                <span className="dotRail" aria-hidden>
                  {Array.from({ length: n }, (_, j) => (
                    <i key={j} className={j >= each ? 'extraDot' : ''} />
                  ))}
                </span>
              )}
              {!round && (
                <b>
                  {n} {take ? '−' : give ? '＋' : ''}
                </b>
              )}
            </Button>
          )
        })}
      </div>
      <small>
        {t('盘外还有 ' + left + ' 个', left + ' left outside')}
        {!equal &&
          ' · ' +
            (canGive ? t('点 ＋ 送一个', 'Tap + to give one') : t('点 − 拿回一个', 'Tap − to take one back'))}
      </small>
    </section>
  )
}
