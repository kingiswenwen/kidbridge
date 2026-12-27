import './activityArt'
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
import { descriptions, spot, forAge, activityCount, scienceTopics, scienceList } from './guide'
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
  const [topic, setTopic] = React.useState('all')
  const science = view === 'activities'
  const main = science ? scienceList(list, age, topic) : forAge(list, age)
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
      {science && (
        <div className="scienceTopics" role="group" aria-label={t('科学主题', 'Science topics')}>
          {scienceTopics.map(([id, zh, en]) => {
            const n = scienceList(list, age, id).length
            return (
              <button
                type="button"
                key={id}
                aria-pressed={topic === id}
                disabled={!n}
                onClick={() => setTopic(id)}
              >
                {t(zh, en)} <span>{n}</span>
              </button>
            )
          })}
        </div>
      )}
      <p className="catalogCount" role="status">
        {science && topic !== 'all'
          ? t(
              '当前显示 ' + main.length + ' 项，共 ' + list.length + ' 项',
              'Showing ' + main.length + ' of ' + list.length + ' activities',
            )
          : activityCount(list, age, ctx.en)}
        {view === 'english' && t(' · 每个词组主题算一项', ' · Each word theme counts once.')}
      </p>
      {view === 'english' ? (
        <>
          <section className="englishPath">
            <h2>
              {t('听一听，玩一玩', 'Listen and play')} · {play.length}
            </h2>
            {cards(play)}
          </section>
          <section className="englishPath">
            <h2>
              {t('看图学词', 'Picture words')} · {themes.length}
            </h2>
            {cards(themes)}
          </section>
        </>
      ) : (
        cards(main)
      )}
    </>
  )
}
