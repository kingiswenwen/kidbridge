import { Button, Dropdown } from './Controls'
import React, { useState } from 'react'
import { ArrowRight, Scales } from '@phosphor-icons/react'
import { shareId, items, itemName } from './discoveries'

// Deliberate input replaces guessing when there is no unique pair of quantities.
// Only the three confirmed public parameters go into the sample URL.
export function ShareSetup({ ctx, initial }) {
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
            const id = shareId(+n, kind, +k, initial?.recipient)
            go('inquiry', id)
            e.currentTarget.closest('details').open = false
          }
        }}
      >
        <label>
          {t('物品', 'Item')}
          <Dropdown
            aria-label={t('物品', 'Item')}
            value={kind}
            onChange={item}
            required
            options={[['', t('选一种', 'Choose'), true], ...items.map((id) => [id, itemName(id, en)])]}
          />
        </label>
        {[
          [n, count, 19, t('总数', 'Total')],
          [k, people, 4, initial?.recipient === 'bird' ? t('小鸟数', 'Birds') : t('人数', 'Friends')],
        ].map(([v, fn, max, title]) => (
          <label key={title}>
            {title}
            <Dropdown
              aria-label={title}
              value={v}
              required
              onChange={fn}
              options={[['', '–', true], ...Array.from({ length: max }, (_, i) => [i + 2, i + 2])]}
            />
          </label>
        ))}
        <Button variant="secondary" type="submit" disabled={!kind || !enough}>
          {t('确认并查看', 'See activity')}
          <ArrowRight />
        </Button>
      </form>
      {n && k && !enough ? (
        <p role="status">
          {t('这节课需要每人至少分到一个。', 'For this lesson, each friend needs at least one.')}
        </p>
      ) : null}
    </details>
  )
}
