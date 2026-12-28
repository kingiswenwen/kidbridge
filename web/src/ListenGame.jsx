import { Button, Radio, RadioGroup } from './Controls'
import React, { useState, useEffect } from 'react'
import { SpeakerHigh, Lightbulb, CheckCircle, ArrowRight } from '@phosphor-icons/react'
import { Voice } from './Voice'
import { speak, stopSpeech } from './speech'
import { words, groups, listeningCue } from './materials'
import { shuffled, freshDeck } from './gameRules'
import { Picture } from './Commons'

// In-memory exercise queue, independent of saved courses or user identity.
export function Listening({ ctx, cn }) {
  const { t } = ctx
  const [deck, setDeck] = useState(() => freshDeck(words.length))
  const [started, set] = useState(false)
  const [unheard, miss] = useState(null)
  useEffect(() => () => stopSpeech(), [])
  function play(id) {
    const next = words[id]
    miss(null)
    speak(cn ? next.zh : next.en, !cn, { onError: () => miss(id) })
  }
  const [index, advance] = useState(0)
  const w = words[deck[index]]
  function next() {
    stopSpeech()
    if (index === deck.length - 1) {
      const batch = freshDeck(words.length, w.id)
      setDeck(batch)
      advance(0)
      play(batch[0])
    } else {
      advance((i) => i + 1)
      play(deck[index + 1])
    }
  }
  if (!started)
    return (
      <div className="workbench listenIntro">
        <SpeakerHigh size={68} weight="duotone" />
        <h2>{cn ? t('听中文，找图片', 'Listen in Mandarin') : t('听英语，找图片', 'Listen in English')}</h2>
        <p>
          {t(
            '打开声音，听到什么就点什么。听不清可以看文字提示。',
            'Turn up the sound and tap what you hear. A bilingual clue is always available.',
          )}
        </p>
        <Button
          variant="primary"
          onClick={() => {
            set(true)
            play(w.id)
          }}
        >
          <SpeakerHigh />
          {t('开始听', 'Start listening')}
        </Button>
      </div>
    )
  return <Find key={w.id} ctx={ctx} cn={cn} word={w} next={next} unavailable={unheard === w.id} />
}
function Find({ ctx, cn, word: w, next, unavailable }) {
  const { t } = ctx
  const [options] = useState(() => shuffled(groups.find((g) => g[2].includes(w.id))[2]))
  const [show, reveal] = useState(false)
  const [misses, miss] = useState(0)
  const [attempt, set] = useState(null)
  const [failed, fail] = useState(false)
  const needsText = unavailable || failed
  const correct = attempt === w.id
  const line = cn ? w.zh : w.en
  const phrase = cn ? w.meaning : w.sentence
  const revealText = () => {
    reveal(true)
    fail(true)
  }

  const translation = cn ? w.pinyin + ' · ' + w.zh : w.en + ' · ' + w.zh
  function answer(i) {
    if (correct) return
    set(i)
    if (i !== w.id) miss(misses + 1)
    if (cn) stopSpeech()
    else if (i === w.id) speak(phrase, true, { onError: revealText })
    else speak(line, true, { onError: revealText })
  }
  return (
    <div className="workbench findGame">
      <h2>{t('听一听，找出对应的图。', 'Listen and find the picture.')}</h2>
      <div className="actions">
        {correct && (
          <Button variant="primary" onClick={next}>
            {t('下一个词', 'Next word')}
            <ArrowRight />
          </Button>
        )}
        <Voice
          line={line}
          en={!cn}
          t={t}
          className={correct ? 'secondary' : 'primary'}
          label={correct ? t('跟读单词', 'Repeat word') : t('再听一次', 'Listen again')}
          onError={revealText}
        />
        {!correct && !needsText && (
          <Button variant="link" onClick={() => reveal(!show)}>
            {show ? t('收起提示', 'Hide clue') : t('文字提示', 'Show clue')}
          </Button>
        )}
      </div>
      <p className="matchClue" aria-live="polite">
        {show || correct || needsText || misses >= 3
          ? translation
          : misses === 2
            ? t('开头提示：', 'Starts with ') + listeningCue(w, cn) + '…'
            : ''}
      </p>
      <RadioGroup
        graded
        className="matches"
        aria-label={t('听一听，找出对应的图。', 'Listen and find the picture.')}
      >
        {options.map((id) => (
          <Radio
            checked={attempt === id}
            key={id}
            aria-label={cn ? words[id].zh : words[id].en}
            className={
              misses >= 3 && !correct && id === w.id
                ? 'target'
                : attempt === id
                  ? correct
                    ? 'selected'
                    : 'needsTry'
                  : ''
            }
            disabled={correct}
            onClick={() => answer(id)}
          >
            <Picture className="pic" src={words[id].pic} alt={cn ? words[id].zh : words[id].en} priority />
            {correct && id === w.id && <CheckCircle weight="fill" />}
          </Radio>
        ))}
      </RadioGroup>
      {correct ? (
        <>
          {!cn && (
            <p className="note">
              {t(
                '点“跟读句子”听示范，再自己读一遍。不录音、不打分。',
                'Tap Repeat sentence to hear it, then say it aloud. No recording or scoring.',
              )}
            </p>
          )}
          <p lang={cn ? 'zh-CN' : 'en'} className="phrase">
            {phrase}
          </p>
          {!cn && <p lang="zh-CN">{w.meaning}</p>}
          {cn && ctx.en && <p lang="en">{w.sentence}</p>}
          <div className="actions">
            <Voice line={phrase} t={t} en={!cn} label={t('跟读句子', 'Repeat sentence')} />
          </div>
        </>
      ) : attempt !== null ? (
        <p className="tryAgain" role="status">
          <Lightbulb />
          {misses >= 3
            ? t('找找高亮的图。', 'Try the highlighted picture.')
            : misses === 2
              ? t('再听一次，找找哪个图的名字这样开头。', 'Listen again. Which picture starts that way?')
              : t('再听一遍，换张图试试。', 'Listen again and try another picture.')}
        </p>
      ) : null}
      {needsText && !correct && (
        <p className="note">
          {t('听不到声音时，可以看上面的文字选图。', 'Use the text clue if you cannot hear the word.')}
        </p>
      )}
    </div>
  )
}
