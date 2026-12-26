import React from 'react'
import {
  Basket,
  ChartBar,
  Scales,
  Shapes,
  Ear,
  Headphones,
  ListNumbers,
  MinusCircle,
  NumberCircleOne,
  PlusCircle,
  ChatsCircle,
  Cards,
  PuzzlePiece,
  Waveform,
  Palette,
  TextAa,
  MicrophoneStage,
} from '@phosphor-icons/react'
import { Picture, Meta, Favorite } from './Commons'
import { descriptions, spot, ageOrder } from './guide'
import { words, catalogs, slides, sequences, groups } from './materials'
const icons = {
  Scales,
  NumberCircleOne,
  ChartBar,
  Basket,
  Shapes,
  PlusCircle,
  MinusCircle,
  ListNumbers,
  Ear,
  MicrophoneStage,
  Waveform,
  TextAa,
  Headphones,
  PuzzlePiece,
  Palette,
  ChatsCircle,
  Cards,
}
export const deck = { ...catalogs, activities: slides }
export const gameList = Object.entries(deck).flatMap(([key, rows]) =>
  rows.map((row) => ({ row, slug: key + '/' + row[0] })),
)
gameList.push({ row: sequences, slug: 'activities/sequence' })
export function GuideCard({ row, ctx, slug }) {
  const { t, en, go } = ctx
  const [key, zh, eng] = row
  const [min, minutes, a, b, icon] = descriptions[key]
  const Icon = icons[icon]
  const pic =
    icon === 'boots'
      ? '/static/kb2-art/boots/0.webp'
      : typeof icon === 'number'
        ? words[icon].pic
        : icon.startsWith('spot-')
          ? spot(icon.split('-')[1])
          : icon.startsWith('word-')
            ? words[icon.split('-')[1]].pic
            : null
  const name = t(zh, eng)
  return (
    <article className={'entryItem kind-' + key}>
      <button className="entryTile" onClick={() => go(...slug.split('/'))}>
        {pic ? <Picture className="pic" src={pic} /> : <Icon className="cardIcon" weight="duotone" />}
        <span className="entryText">
          <strong>{name}</strong>
          <small>{t(a, b)}</small>
          <Meta en={en} min={min} minutes={minutes} />
        </span>
      </button>
      <Favorite slug={slug} name={name} ctx={ctx} />
    </article>
  )
}
export function GuideGroup({ view, ctx, list }) {
  const { age, t } = ctx
  const rows = ageOrder(list, age)
  const main = rows.filter((r) => !age || descriptions[r[0]][0] <= age)
  const more = rows.slice(main.length)
  const cards = (items) => (
    <div className="shelves">
      {items.map((row) => (
        <GuideCard key={row[0]} row={row} slug={view + '/' + row[0]} ctx={ctx} />
      ))}
    </div>
  )
  const wordSets = new Set(catalogs.english.slice(0, groups.length).map((row) => row[0]))
  const play = main.filter(([id]) => !wordSets.has(id))
  const themes = main.filter(([id]) => wordSets.has(id))
  return (
    <>
      {view === 'english' ? (
        <>
          <section className="englishPath">
            <h2>{t('听一听，玩一玩', 'Listen and play')}</h2>
            {cards(play)}
          </section>
          <section className="englishPath">
            <h2>{t('看图学词', 'Picture words')}</h2>
            {cards(themes)}
          </section>
        </>
      ) : (
        cards(main)
      )}
      {more.length > 0 && (
        <details className="later">
          <summary>
            {t('还可以挑战', 'More to try together')} · {more.length}
          </summary>
          {cards(more)}
        </details>
      )}
    </>
  )
}
