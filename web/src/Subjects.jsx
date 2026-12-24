import { shuffled } from './gameRules'
import { Play as PlayTask } from './Play'
import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CaretRight,
  SpeakerHigh,
  Lightbulb,
  ArrowClockwise,
  Check,
  Play,
  Pause,
  Sun,
  Planet,
  Gear,
  Palette,
  Flower,
} from '@phosphor-icons/react'
import {
  subjects,
  words,
  catalogs,
  slides,
  groups,
  tones,
  initials,
  vowels,
  roundFor,
  choices,
} from './materials'
import { speak } from './lessons'
import './subjects.css'

function Picture({ id }) {
  return <img className="pic" alt="" src={words[id].pic} />
}
function Listen({ ctx, line, en = ctx.en }) {
  const [silent, set] = useState(false)
  return (
    <button className="secondary voice" onClick={() => set(!speak(line, en))}>
      <SpeakerHigh />
      {silent ? ctx.t('请看文字', 'Read along') : ctx.t('听一听', 'Listen')}
    </button>
  )
}
function Menu({ ctx, items, open }) {
  const arts = {
    sun: Planet,
    gear: Gear,
    split: Flower,
    neighbor: Sun,
    compare: Flower,
    pattern: Flower,
    initials: SpeakerHigh,
    spell: SpeakerHigh,
    colors: Palette,
    animals: Flower,
  }
  return (
    <div className="shelves">
      {items.map(([slug, cn, en, img]) => {
        const Icon = arts[slug]
        return (
          <button key={slug} className="entryTile" onClick={() => open(slug)}>
            {typeof img === 'number' ? <Picture id={img} /> : <Icon weight="duotone" />}
            <span>{ctx.t(cn, en)}</span>
            <CaretRight />
          </button>
        )
      })}
    </div>
  )
}
function Answer({ ctx, state, restart, next }) {
  const { t } = ctx
  return (
    <div className="answerline" aria-live="polite">
      {state === true ? (
        <>
          <strong>
            <Check />
            {t('做到了！', 'You did it!')}
          </strong>
          <button className="primary" onClick={next}>
            {t('再来一个', 'Next one')}
            <ArrowRight />
          </button>
        </>
      ) : state ? (
        <>
          <Lightbulb />
          {state}
        </>
      ) : null}
      {restart && (
        <button className="link" onClick={restart}>
          <ArrowClockwise />
          {t('重新摆', 'Reset')}
        </button>
      )}
    </div>
  )
}
function MathRound({ ctx, mode, older, turn, next }) {
  const { t, en } = ctx
  const [moved, setMoved] = useState([])
  const [state, set] = useState('')
  const [{ a, b, answer, row, buttons }] = useState(() => {
    const round = roundFor(mode, turn + Math.floor(Math.random() * 180), older)
    return {
      ...round,
      buttons: shuffled(mode === 'pattern' ? [0, 1] : choices(round.answer, turn, older ? 10 : 5)),
    }
  })
  const icon = (mode === 'split' ? [0, 1, 2, 3] : [0, 3, 7, 15, 9, 10])[turn % (mode === 'split' ? 4 : 6)]
  const names = {
    count: t('数一数，一共有几个？', 'How many are there?'),
    plus: t('两组放一起，一共有几个？', 'How many in both groups?'),
    minus: t('拿走 ' + b + ' 个，还剩几个？', 'Take away ' + b + '. How many are left?'),
    split: t('给右边分 ' + b + ' 个，左边还剩几个？', 'Give ' + b + ' to the right. How many are left?'),
    neighbor: t('谁排在 ' + a + ' 的后面？', 'Which number comes after ' + a + '?'),
    pattern: t('按规律，下一个是什么？', 'What comes next in the pattern?'),
    compare: t('点一点数量更多的那组。', 'Tap the group with more items.'),
  }
  const action = ['split', 'minus'].includes(mode)
  function pick(n) {
    const ok = answer === n
    const msg = ok
      ? t('做到了！', 'You did it!')
      : mode === 'pattern'
        ? t('先找一找重复的小组。', 'Look for a repeating group.')
        : mode === 'compare'
          ? t('两边各数一次试试。', 'Count both groups again.')
          : mode === 'neighbor'
            ? t('往后数一个数。', 'Count one more.')
            : t('从左边开始，慢慢数。', 'Start at the left. Count slowly.')
    set(ok || msg)
    speak(msg, en)
  }
  const pile = (n, interactive = false) =>
    Array.from({ length: n }, (_, i) =>
      interactive ? (
        <button
          key={i}
          aria-label={t('第 ' + (i + 1) + ' 个', 'Item ' + (i + 1))}
          className={moved.includes(i) ? 'marked' : ''}
          disabled={state === true || moved.includes(i) || (action && moved.length >= b)}
          onClick={() => {
            setMoved([...moved, i])
            speak(String(moved.length + 1), en)
          }}
        >
          <Picture id={icon} />
        </button>
      ) : (
        <Picture key={i} id={icon} />
      ),
    )
  return (
    <div className="workbench">
      <div className="spread">
        <h2>{names[mode]}</h2>
        <Listen ctx={ctx} line={names[mode]} />
      </div>
      {mode === 'compare' ? (
        <div className="trays">
          {[a, b].map((amount, i) => (
            <button
              key={i}
              aria-label={t(i ? '右边' : '左边', i ? 'Right' : 'Left')}
              className="tray"
              disabled={state === true}
              onClick={() => pick(i)}
            >
              {pile(amount)}
            </button>
          ))}
        </div>
      ) : mode === 'pattern' ? (
        <div className="tray sequence">
          {row.map((x, i) => (
            <Picture key={i} id={[0, 1][x]} />
          ))}
          {state === true ? <Picture id={answer} /> : <b>?</b>}
        </div>
      ) : mode === 'neighbor' ? (
        <div className="tray numbers">
          <b>{a - 1}</b>
          <b>{a}</b>
          <b>{state === true ? answer : '?'}</b>
        </div>
      ) : mode === 'plus' ? (
        <div className="trays">
          <div className="tray">{pile(a)}</div>
          <b>+</b>
          <div className="tray">{pile(b)}</div>
        </div>
      ) : action ? (
        <>
          <div className="trays">
            <div className="tray give">{pile(a, true)}</div>
            <div className="tray">
              {pile(moved.length)}
              <span>
                {moved.length} / {b}
              </span>
            </div>
          </div>
          <p>{t('点左边的图，移到右边。', 'Tap an item on the left to move it.')}</p>
        </>
      ) : (
        <div className="tray">{pile(answer, true)}</div>
      )}
      {mode === 'count' && moved.length !== answer && (
        <p>{t('先点完每一个，再选数字。', 'Tap every item, then pick a number.')}</p>
      )}
      {mode !== 'compare' && (
        <div className="options">
          {buttons.map((v) => (
            <button
              key={v}
              aria-label={mode === 'pattern' ? t(words[v].zh, words[v].en) : undefined}
              className={state === true && v === answer ? 'selected' : ''}
              disabled={
                state === true ||
                (action && moved.length !== b) ||
                (mode === 'count' && moved.length !== answer)
              }
              onClick={() => pick(v)}
            >
              {mode === 'pattern' ? <Picture id={v} /> : v}
            </button>
          ))}
        </div>
      )}
      <Answer
        ctx={ctx}
        state={state}
        next={next}
        restart={
          action && state !== true
            ? () => {
                setMoved([])
                set('')
              }
            : null
        }
      />
    </div>
  )
}
function Pages({ ctx, items, render }) {
  const [i, set] = useState(0)
  const { t } = ctx
  return (
    <>
      <div key={i}>{render(items[i], i)}</div>
      <div className="pager">
        <button className="secondary" onClick={() => set((i - 1 + items.length) % items.length)}>
          <ArrowLeft />
          {t('上一张', 'Previous')}
        </button>
        <span>
          {i + 1} / {items.length}
        </span>
        <button className="primary" onClick={() => set((i + 1) % items.length)}>
          {t('下一张', 'Next')}
          <ArrowRight />
        </button>
      </div>
    </>
  )
}
function WordCard({ ctx, w, kind }) {
  const { t } = ctx
  const [flip, toggle] = useState(false)
  const spelling = kind === 'spell'
  const line = spelling ? w.zh : kind === 'sentence' ? w.sentence : w.en
  function read() {
    speak(line, !spelling)
    toggle(!flip)
  }
  return (
    <div className="wordCard">
      <button onClick={read} aria-label={t('点图听发音', 'Tap to listen')}>
        <Picture id={w.id} />
      </button>
      <div>
        <p className="tag">{t('点图听发音', 'Tap the picture to listen')}</p>
        <h2>{spelling ? w.pinyin : line}</h2>
        {spelling ? (
          <>
            <div className="formula">
              {w.initial} + {w.final} → {w.initial + w.final}
            </div>
            <button className="link" onClick={() => speak(w.character, false)}>
              <SpeakerHigh />
              {w.character}
            </button>{' '}
            · {w.zh}
          </>
        ) : (
          <>
            <p>
              {flip
                ? kind === 'sentence'
                  ? w.meaning
                  : w.zh
                : t('再点一次，看看中文意思。', 'Tap to reveal the Chinese meaning.')}
            </p>
            {kind !== 'sentence' && (
              <button className="link" onClick={() => speak(w.sentence, true)}>
                <SpeakerHigh />
                {w.sentence}
              </button>
            )}
          </>
        )}
        <div className="actions">
          <Listen ctx={ctx} line={line} en={!spelling} />
        </div>
      </div>
    </div>
  )
}
function SoundBoard({ ctx, mode }) {
  const { t } = ctx
  const items = mode === 'tone' ? tones : mode === 'initials' ? initials : vowels
  const [i, set] = useState(0)
  const [symbol, example, text, zh, en] = items[i]
  const spoken = mode === 'tone' ? symbol : text
  return (
    <div className="soundBoard">
      <div className="keys">
        {items.map((v, k) => (
          <button
            key={k}
            aria-pressed={i === k}
            onClick={() => {
              set(k)
              speak(mode === 'tone' ? v[0] : v[2], false)
            }}
          >
            {mode === 'tone' ? v[1] : v[0]}
          </button>
        ))}
      </div>
      <div className="soundExample">
        <b>{mode === 'tone' ? example : symbol}</b>
        <h2>{mode === 'tone' ? symbol + ' · ' + text : mode === 'vowels' ? example : text}</h2>
        <p>{mode === 'tone' ? t('第 ' + (i + 1) + ' 声', zh + ' · tone ' + (i + 1)) : t(zh, en)}</p>
        <button className="primary" onClick={() => speak(spoken, false)}>
          <SpeakerHigh />
          {t('听例字', 'Hear example')}
        </button>
      </div>
    </div>
  )
}
function Match({ ctx, cn, turn, next }) {
  const { t } = ctx,
    [state, set] = useState('')
  const [options] = useState(() => shuffled(groups[turn % groups.length][2]))
  const [w] = useState(() => words[groups[turn % groups.length][2][Math.floor(turn / groups.length) % 4]])
  const [show, reveal] = useState(false)
  const line = cn ? w.zh : w.en
  useEffect(() => {
    speak(line, !cn)
  }, [line, cn])
  return (
    <div className="workbench">
      <h2>{t('听一听，找出对应的图。', 'Listen and find the picture.')}</h2>
      <button
        className="primary"
        onClick={() => {
          if (!speak(line, !cn)) reveal(true)
        }}
      >
        <SpeakerHigh />
        {t('再听一次', 'Listen again')}
      </button>
      <button className="link" style={{ marginLeft: 16 }} onClick={() => reveal(!show)}>
        {show ? t('收起提示', 'Hide clue') : t('文字提示', 'Show clue')}
      </button>
      {(show || state === true) && <h2>{cn ? w.pinyin : w.en}</h2>}
      <div className="matches">
        {options.map((id) => (
          <button
            className={state === true && id === w.id ? 'selected' : ''}
            disabled={state === true}
            key={id}
            aria-label={cn ? words[id].zh : words[id].en}
            onClick={() => {
              const ok = id === w.id
              set(ok || t('再听一遍，慢慢找。', 'Listen once more and try again.'))
              speak(ok ? (cn ? w.zh : w.sentence) : line, !cn)
            }}
          >
            <Picture id={id} />
          </button>
        ))}
      </div>
      <Answer ctx={ctx} state={state} next={next} />
    </div>
  )
}
export function Subjects({ ctx, view, id }) {
  const { t, go } = ctx
  const [turn, setTurn] = useState(0)
  const [older, setOlder] = useState(false)
  const list = view === 'subjects' ? subjects : view === 'activities' ? slides : catalogs[view]
  const current = view === 'subjects' ? null : list.find((row) => row[0] === id)
  const title = current
    ? t(current[1], current[2])
    : view === 'subjects'
      ? t('学科乐园', 'Subjects')
      : view === 'activities'
        ? t('互动课件', 'Activities')
        : t(...subjects.find((s) => s[0] === view).slice(1, 3))
  const group = catalogs.english.findIndex((g) => g[0] === id)
  const next = () => setTurn((x) => x + 1)
  useEffect(() => () => window.speechSynthesis?.cancel(), [view, id])
  return (
    <main className="sheet study">
      {view !== 'subjects' && (
        <button
          className="back"
          onClick={() => go(current ? view : view === 'activities' ? 'plan' : 'subjects')}
        >
          <ArrowLeft />
          {t('返回', 'Back')}
        </button>
      )}
      <div className="spread">
        <h1>{title}</h1>
        {view === 'math' && current && (
          <div className="switches">
            {[false, true].map((v) => (
              <button
                key={String(v)}
                aria-pressed={v === older}
                onClick={() => {
                  setOlder(v)
                  setTurn(0)
                }}
              >
                {v ? t('10 以内', 'Up to 10') : t('5 以内', 'Up to 5')}
              </button>
            ))}
          </div>
        )}
      </div>
      {!current ? (
        <Menu
          ctx={ctx}
          items={list}
          open={(slug) => {
            if (view === 'subjects') go(slug)
            else go(view, slug)
          }}
        />
      ) : id === 'balance' ? (
        <Balance key={turn + String(older)} ctx={ctx} next={next} older={older} />
      ) : id === 'pairs' || id === 'sequence' || id === 'spellPairs' ? (
        <Extra key={turn} ctx={ctx} mode={id} turn={turn} next={next} />
      ) : view === 'activities' ? (
        <Activity ctx={ctx} slug={id} path={current[3]} turn={turn} next={next} />
      ) : view === 'math' ? (
        <MathRound key={turn + String(older)} ctx={ctx} mode={id} older={older} turn={turn} next={next} />
      ) : ['tone', 'initials', 'vowels'].includes(id) ? (
        <SoundBoard ctx={ctx} mode={id} />
      ) : id === 'match' || id === 'listen' ? (
        <Match key={turn} ctx={ctx} cn={id === 'match'} turn={turn} next={next} />
      ) : (
        <Pages
          ctx={ctx}
          items={group >= 0 && group < 4 ? groups[group][2].map((k) => words[k]) : words}
          render={(w) => <WordCard w={w} ctx={ctx} kind={id} />}
        />
      )}
    </main>
  )
}

function Extra({ ctx, mode, turn, next }) {
  const { en, t } = ctx
  const order = mode === 'sequence'
  const cn = mode === 'spellPairs'
  const [group] = useState(() =>
    shuffled(groups[turn % 4][2])
      .slice(0, 3)
      .map((i) => words[i]),
  )
  const labels =
    turn % 2
      ? [t('小车出发', 'Drive'), t('朋友来了', 'Meet a friend'), t('睡觉', 'Sleep')]
      : [t('埋种子', 'Plant'), t('浇水', 'Water'), t('发芽', 'Sprout')]
  const task = order
    ? {
        kind: 'order',
        options: labels,
        pictures:
          turn % 2
            ? [1, 5, 8].map((i) => '/static/kb2-art/moon/' + i + '.webp')
            : [2, 3, 4].map((i) => '/static/kb2-art/' + i + '.webp'),
        hint: t('想一想，接下来会怎样？', 'Think about what happens next.'),
        feedback: t('故事排好啦！', 'You put the story in order!'),
      }
    : {
        kind: 'pair',
        options: group.map((w) => w.zh),
        pictures: group.map((w) => w.pic),
        matches: group.map((w) => (cn ? w.pinyin : w.en)),
        leftEnglish: false,
        matchEnglish: !cn,
        hint: t('再看看图片，换个词试试。', 'Look again and try another word.'),
        feedback: t('都找到朋友啦！', 'Every picture has a partner!'),
      }
  return (
    <PlayTask
      en={en}
      task={task}
      next={next}
      standalone
      line={
        order
          ? t('把故事按先后顺序排好吧。', 'What happened first, next and last?')
          : cn
            ? t('点左边的图，找右边的拼音。', 'Match pictures and Pinyin.')
            : t('帮图片找到英文伙伴。', 'Match each picture to its word.')
      }
    />
  )
}
function MotionLab({ ctx, orbit }) {
  const { t } = ctx
  const [speed, change] = useState(1)
  const [reverse, flip] = useState(false)
  const [extra, add] = useState(false)
  const [running, run] = useState(false)
  const [angle, move] = useState(0)
  useEffect(() => {
    if (!running) return
    let frame, previous
    function tick(time) {
      if (previous) move((v) => v + Math.min(60, time - previous) * 0.045 * speed * (reverse ? -1 : 1))
      previous = time
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [speed, running, reverse])
  const message = orbit
    ? extra
      ? t('地球绕太阳一圈比火星用时短。', 'Earth orbits the Sun faster than Mars.')
      : t('地球绕着太阳转。', 'Earth goes around the Sun.')
    : extra
      ? t('最左边和最右边转向相同。', 'The outer gears turn the same way.')
      : t('相邻的齿轮转向相反。', 'Touching gears turn opposite ways.')
  return (
    <div className="workbench">
      <div className="spread">
        <h2>{message}</h2>
        <Listen ctx={ctx} line={message} />
      </div>
      {orbit ? (
        <div className="cosmos">
          <Sun weight="fill" />
          <div className="orbit" style={{ transform: 'rotate(' + angle + 'deg)' }}>
            <div>
              <Planet weight="fill" />
            </div>
          </div>
          {extra && (
            <div className="orbit mars" style={{ transform: 'rotate(' + angle / 1.88 + 'deg)' }}>
              <div>
                <Planet weight="fill" />
              </div>
            </div>
          )}
          <small>
            {t('蓝色 · 地球', 'Blue · Earth')} {extra && t('　红色 · 火星', '    Red · Mars')}
          </small>
        </div>
      ) : (
        <div className="wheels">
          {Array.from({ length: extra ? 3 : 2 }, (_, i) => (
            <Gear
              key={i}
              weight="duotone"
              style={{ transform: 'rotate(' + (i % 2 ? 22.5 - angle : angle) + 'deg)' }}
            />
          ))}
        </div>
      )}
      <div className="actions">
        <button className="primary" onClick={() => run(!running)}>
          {running ? <Pause /> : <Play />}
          {running ? t('暂停', 'Pause') : t('转起来', 'Start')}
        </button>
        <button
          className="secondary"
          onClick={() => {
            add(!extra)
            run(true)
          }}
        >
          {orbit
            ? extra
              ? t('移除火星', 'Hide Mars')
              : t('加上火星', 'Add Mars')
            : extra
              ? t('两个齿轮', 'Two gears')
              : t('加个齿轮', 'Add a gear')}
        </button>
        {!orbit && (
          <button
            className="secondary"
            onClick={() => {
              flip(!reverse)
              run(true)
            }}
          >
            <ArrowClockwise />
            {t('换方向', 'Reverse')}
          </button>
        )}
        <label>
          {t('调速度', 'Speed')}{' '}
          <input
            type="range"
            min=".25"
            max="2"
            step=".25"
            value={speed}
            onChange={(e) => change(+e.target.value)}
          />
        </label>
      </div>
      <p className="note">
        {t('示意动画，大小和距离不按比例。', 'Illustration only. Sizes and distances are not to scale.')}
      </p>
    </div>
  )
}
function Activity({ ctx, path, turn, next }) {
  const { t } = ctx
  const [subject, mode] = path.split('/')
  if (subject === 'math') return <MathRound key={turn} ctx={ctx} mode={mode} turn={turn} next={next} />
  if (mode === 'initials') return <SoundBoard mode={mode} ctx={ctx} />
  if (mode === 'spell')
    return (
      <Pages
        ctx={ctx}
        items={[4, 6, 10, 12, 7, 8, 13, 15].map((i) => words[i])}
        render={(w) => <WordCard w={w} kind={mode} ctx={ctx} />}
      />
    )
  if (mode === 'animals')
    return (
      <Pages
        ctx={ctx}
        items={[4, 5, 6, 7, 12, 14, 15].map((i) => words[i])}
        render={(w) => <WordCard w={w} ctx={ctx} />}
      />
    )
  if (path === 'colors')
    return (
      <Pages
        ctx={ctx}
        items={[
          [0, 'red', '红色'],
          [1, 'yellow', '黄色'],
          [9, 'green', '绿色'],
          [14, 'blue', '蓝色'],
          [2, 'orange', '橙色'],
          [10, 'pink', '粉色'],
        ]}
        render={([i, color, zh]) => (
          <div className="wordCard">
            <button aria-label={color} onClick={() => speak(color, true)}>
              <Picture id={i} />
            </button>
            <div>
              <h2>
                {color} · {zh}
              </h2>
              <p>{t('点图听颜色。', 'Tap to hear the color.')}</p>
              <Listen ctx={ctx} en line={color} />
            </div>
          </div>
        )}
      />
    )
  return <MotionLab ctx={ctx} orbit={path === 'orbit'} />
}

function Balance({ ctx, older, next }) {
  const { t, en } = ctx
  const max = older ? 10 : 5
  const [target] = useState(() => 2 + Math.floor(Math.random() * (max - 1)))
  const [id] = useState(() => Math.floor(Math.random() * 4))
  const [count, change] = useState(0)
  const [result, set] = useState('')
  const won = result === true
  const line = t('让两边的水果一样多。', 'Make both baskets hold the same number of fruits.')
  function adjust(n) {
    if (won || count + n < 0 || count + n > max) return
    set('')
    change(count + n)
    speak(String(count + n), en)
  }
  function verify() {
    if (won) return
    const ok = count === target
    const msg = ok
      ? t('两边一样多，天平平衡了！', 'Both sides match!')
      : count < target
        ? t('右边还少一些。', 'Add some fruit on the right.')
        : t('右边多了，拿走一些。', 'Take some away on the right.')
    set(ok || msg)
    speak(msg, en)
  }
  return (
    <div className="workbench">
      <div className="spread">
        <h2>{line}</h2>
        <Listen line={line} ctx={ctx} />
      </div>
      <div className="trays balance">
        {[target, count].map((n, i) => (
          <div
            key={i}
            className="tray"
            style={{ transform: 'translateY(' + (i ? 1 : -1) * Math.sign(count - target) * 14 + 'px)' }}
          >
            {Array.from({ length: n }, (_, j) => (
              <Picture id={id} key={j} />
            ))}
            {!n && <span>{t('右边的篮子', 'Your basket')}</span>}
          </div>
        ))}
      </div>
      <div className="actions">
        <button className="secondary" disabled={won || !count} onClick={() => adjust(-1)}>
          {t('拿走一个', 'Take one')}
        </button>
        <button className="secondary" disabled={won || count >= max} onClick={() => adjust(1)}>
          {t('放入一个', 'Add one')}
        </button>
        {!won && (
          <button className="primary" onClick={verify}>
            {t('检查一下', 'Check')}
          </button>
        )}
      </div>
      <Answer ctx={ctx} state={result} next={next} />
    </div>
  )
}
