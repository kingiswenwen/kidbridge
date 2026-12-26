import React, { useState } from 'react'
import { ArrowRight, Scales } from '@phosphor-icons/react'
import { shareId, items, itemName } from './discoveries'

// Deliberate input replaces guessing when there is no unique pair of quantities.
// Only the three confirmed public parameters go into the sample URL.
export function ShareSetup({ ctx, initial, initialId }) {
  const { en, go, t } = ctx
  const [n, count] = useState(initial?.target || '')
  const [kind, item] = useState(initial?.object || '')
  const [k, people] = useState(initial?.shares || '')
  const enough = n && k && +n >= +k
  return (
    <details className="shareSetup">
      <summary>
        <Scales />
        {initial ? t('改数量或人数', 'Change the amounts') : t('自己设置分盘题', 'Set up a sharing game')}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (enough && kind) {
            const id = shareId(+n, kind, +k)
            if (initial && ctx.sampleBand?.id === initialId) ctx.chooseBand(id, ctx.sampleBand.older)
            go('inquiry', id)
            e.currentTarget.closest('details').open = false
          }
        }}
      >
        <label>
          {t('物品', 'Item')}
          <select value={kind} onChange={(e) => item(e.target.value)} required>
            <option value="" disabled>
              {t('选一种', 'Choose')}
            </option>
            {items.map((id) => (
              <option key={id} value={id}>
                {itemName(id, en)}
              </option>
            ))}
          </select>
        </label>
        {[
          [n, count, 9, t('总数', 'Total')],
          [k, people, 3, t('人数', 'Friends')],
        ].map(([v, fn, max, title]) => (
          <label key={title}>
            {title}
            <select value={v} required onChange={(e) => fn(e.target.value)}>
              <option value="" disabled>
                –
              </option>
              {Array.from({ length: max }, (_, i) => (
                <option key={i} value={i + 2}>
                  {i + 2}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button className="secondary" type="submit" disabled={!kind || !enough}>
          {t('确认并预览', 'Preview')}
          <ArrowRight />
        </button>
      </form>
      {n && k && !enough ? (
        <p role="status">
          {t('这节课需要每人至少分到一个。', 'For this lesson, each friend needs at least one.')}
        </p>
      ) : null}
    </details>
  )
}
