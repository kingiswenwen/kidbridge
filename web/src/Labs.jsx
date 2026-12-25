import React, { useState, useRef, useEffect } from 'react'
import {
  ArrowCounterClockwise,
  CarProfile,
  Lamp,
  Drop,
  Moon,
  PaintBrush,
  ArrowRight,
} from '@phosphor-icons/react'
import { Picture } from './Commons'
import { Voice } from './Voice'
import { featured } from './pictureBooks'
import { title } from './catalog'
import { fileBase } from './guide'

export function RelatedBook({ ctx, lab }) {
  const book = featured.find((b) => b.lab === lab)
  if (!book) return null
  return (
    <button className="labBook" onClick={() => ctx.go('stories', book.id)}>
      <Picture src={book.cover} alt="" width="86" height="86" />
      <span>
        <small>{ctx.t('一起读一本书', 'A related story')}</small>
        <strong>{title(book, ctx.en)}</strong>
      </span>
      <ArrowRight />
    </button>
  )
}
function LessonNote({ ctx, line, help }) {
  return (
    <div className="labNote">
      <div>
        <h2 aria-live="polite">{line}</h2>
        <p>{help}</p>
      </div>
      <Voice line={line} t={ctx.t} en={ctx.en} />
    </div>
  )
}
const colors = [
  ['黄色', 'Yellow', '#ffc932'],
  ['蓝色', 'Blue', '#2968be'],
  ['红色', 'Red', '#da4635'],
]
const blends = {
  '01': ['绿色', 'Green', '#488443'],
  '02': ['橙色', 'Orange', '#ef822b'],
  12: ['紫色', 'Purple', '#874895'],
}
function Paint({ ctx }) {
  const { t } = ctx
  const [choice, set] = useState([])
  const result = choice.length === 2 ? blends[choice.slice().sort().join('')] : colors[choice[0]]
  const label = (c) => t(c[0], c[1])
  const line = !choice.length
    ? t('小象想画绿叶，选两种颜料吧。', 'Dot wants green leaves. Choose two paints.')
    : choice.length === 1
      ? t(
          '选好了' + label(result) + '，再来一种！',
          'You chose ' + label(result).toLowerCase() + '. Pick another!',
        )
      : t(
          choice.map((i) => label(colors[i])).join('和') + '，调出了' + label(result) + '！',
          choice.map((i) => label(colors[i])).join(' and ') + ' make ' + label(result).toLowerCase() + '!',
        )
  return (
    <>
      <div className="labScene paintTable">
        <Picture
          priority
          src={fileBase + '/mix/' + (choice.length === 2 && result === blends['01'] ? 6 : 2) + '.webp'}
          alt={t('小象朵朵和颜料', 'Dot with paints')}
        />
        <div className="mixDesk">
          <div className="paintCup" style={{ backgroundColor: result?.[2] || '#faf7ef' }}>
            <PaintBrush weight="duotone" />
            <strong>{result ? label(result) : t('调色盘', 'Mixing bowl')}</strong>
          </div>
          <div className="swatches">
            {colors.map((color, i) => (
              <button
                key={i}
                aria-pressed={choice.includes(i)}
                onClick={() =>
                  set((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev.slice(-1), i]))
                }
              >
                <Drop weight="fill" style={{ color: color[2] }} />
                {label(color)}
              </button>
            ))}
          </div>
          <button className="link" onClick={() => set([])}>
            <ArrowCounterClockwise />
            {t('洗洗画笔', 'Rinse brush')}
          </button>
        </div>
      </div>
      <LessonNote
        ctx={ctx}
        line={line}
        help={t(
          '点选或取消两种颜色，看看混合的效果。真实颜料的色调可能不同。',
          'Tap the paints to add or remove them. Real paint shades can vary.',
        )}
      />
    </>
  )
}
function Grow({ ctx }) {
  const { t } = ctx
  const [day, setDay] = useState(0)
  const [wet, setWet] = useState([false, true])
  const words =
    day === 0
      ? t('在两张纸巾上，各放一颗豆子。', 'Place a bean on each paper towel.')
      : wet[0] === wet[1]
        ? wet[0]
          ? t('两边都有水，豆子都发生了变化。', 'Both towels are damp. Both beans are changing.')
          : t('纸巾都很干，豆子还没发芽。', 'Both towels are dry. Neither bean has sprouted.')
        : [
            t('湿纸巾上的豆子吸水，变胖了。', 'The bean on the damp towel swells.'),
            t('小根先从种皮里钻出来。', 'The root peeks out first.'),
            t('小芽长出来，叶子慢慢展开了。', 'A shoot grows, then leaves begin to unfold.'),
          ][day - 1]
  const stages = [t('放种子', 'Start'), t('吸水', 'Swelling'), t('长根', 'Root'), t('发芽长叶', 'Leaves')]
  return (
    <>
      <div className="labScene seedLab">
        <div className="seedPair">
          {[0, 1].map((i) => {
            const stage = wet[i] ? day : 0
            return (
              <div key={i} className={wet[i] ? 'wetSeed' : 'drySeed'}>
                <div className={'seedState stage' + stage}>
                  <Picture src={fileBase + '/growth/' + stage + '.webp'} alt={stages[stage]} />
                </div>
                <button
                  className="secondary"
                  aria-pressed={wet[i]}
                  aria-label={
                    t(i ? '右侧纸巾' : '左侧纸巾', i ? 'Right towel' : 'Left towel') +
                    ' · ' +
                    (wet[i] ? t('湿润', 'Damp') : t('干燥', 'Dry'))
                  }
                  onClick={() => {
                    setWet((prev) => prev.map((v, j) => (i === j ? !v : v)))
                    setDay(0)
                  }}
                >
                  <Drop weight={wet[i] ? 'fill' : 'regular'} />
                  {wet[i] ? t('湿纸巾', 'Damp') : t('干纸巾', 'Dry')}
                </button>
              </div>
            )
          })}
        </div>
        <button className="primary" onClick={() => setDay((day + 1) % 4)}>
          {day === 3 ? t('再看一次', 'Start over') : t('过一段时间', 'Let time pass')}
          {day === 3 ? <ArrowCounterClockwise /> : <ArrowRight />}
        </button>
      </div>
      <LessonNote
        ctx={ctx}
        line={words}
        help={t(
          '点按钮调干湿，再让时间快进。假设空气和温度都合适，只改变纸巾的水分。每次调整都会重新开始。',
          'Change the moisture and let time pass. Air and temperature stay suitable. A change restarts the comparison.',
        )}
      />
    </>
  )
}
function Shadows({ ctx }) {
  const { t } = ctx
  const [distance, set] = useState(50)
  const magnification = 40 / distance
  const near = distance < 55
  const line = near
    ? t('靠近灯，墙上的影子就变大。', 'The shadow grows as the car moves toward the lamp.')
    : t('靠近墙，影子变小了。', 'The shadow shrinks as the car moves toward the wall.')
  return (
    <>
      <div className="labScene shadowLab">
        <div className="shadowWall">
          <CarProfile weight="fill" style={{ transform: 'scale(' + magnification + ')' }} />
        </div>
        <div className="shadowTrack">
          <Lamp weight="duotone" />
          <div>
            <CarProfile weight="fill" style={{ left: distance + '%' }} />
          </div>
          <b>{t('墙', 'Wall')}</b>
        </div>
        <label>
          <span>{t('离灯近', 'Near lamp')}</span>
          <input
            type="range"
            min="30"
            max="90"
            value={distance}
            aria-label={t('调节小车和灯的距离', 'Distance from lamp')}
            onChange={(e) => set(+e.target.value)}
          />
          <span>{t('离墙近', 'Near wall')}</span>
        </label>
      </div>
      <LessonNote
        ctx={ctx}
        line={line}
        help={t(
          '拖动小车下面的滑块。灯和墙的位置不变，小车挡住了灯光，就有了影子。',
          'Move the slider. The lamp and wall stay still. The toy car blocks the light to cast a shadow.',
        )}
      />
    </>
  )
}

const phases = [
  ['新月', 'New moon'],
  ['蛾眉月', 'Waxing crescent'],
  ['上弦月', 'First quarter'],
  ['盈凸月', 'Waxing gibbous'],
  ['满月', 'Full moon'],
  ['亏凸月', 'Waning gibbous'],
  ['下弦月', 'Last quarter'],
  ['残月', 'Waning crescent'],
]
// An orthographic globe. The visible illuminated area is determined by the sun direction.
export function MoonGlobe({ phase, label }) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const r = canvas.width / 2,
      angle = (phase * Math.PI) / 4
    const frame = ctx.createImageData(canvas.width, canvas.height)
    const xSun = Math.sin(angle),
      zSun = -Math.cos(angle)
    for (let j = 0; j < 2 * r; j++)
      for (let i = 0; i < 2 * r; i++) {
        const x = (i + 0.5 - r) / r,
          y = (j + 0.5 - r) / r,
          z2 = 1 - x * x - y * y
        if (z2 < 0) continue
        const z = Math.sqrt(z2)
        const light = x * xSun + z * zSun
        const shade = light > 0 ? Math.sqrt(light) * 0.22 + 0.78 : 0.13 + 0.065 * z
        const k = 4 * (j * canvas.width + i)
        frame.data[k] = 255 * shade
        frame.data[k + 1] = 233 * shade
        frame.data[k + 2] = light > 0 ? 175 * shade : 76 + 16 * z
        frame.data[k + 3] = 255
      }
    ctx.putImageData(frame, 0, 0)
  }, [phase])
  return <canvas width="360" height="360" ref={ref} role="img" aria-label={label} />
}
function Phases({ ctx }) {
  const { t } = ctx
  const [phase, set] = useState(1)
  const label = t(...phases[phase])
  const data =
    phase === 4
      ? t('满月时，朝着我们的这一面看起来全亮了。', 'At full moon, the side facing us looks completely lit.')
      : phase === 0
        ? t('新月时，亮着的那一面背对我们。', 'At new moon, the lit side faces away from us.')
        : phase % 2 === 0
          ? t('现在，我们看到了半个亮圆。', 'Half the visible disk looks bright.')
          : phase < 4
            ? t('每天多看到一点亮面。', 'We see a little more of the lit side each day.')
            : t('每天看到的亮面越来越少。', 'We see a little less of the lit side each day.')
  return (
    <>
      <div className="labScene phaseLab">
        <MoonGlobe phase={phase} label={label} />
        <h2>{label}</h2>
        <label>
          <span>{t('新月', 'New')}</span>
          <input
            aria-label={t('月相', 'Moon phase')}
            aria-valuetext={label}
            type="range"
            min="0"
            max="7"
            value={phase}
            onChange={(e) => set(+e.target.value)}
          />
          <span>{t('残月', 'Crescent')}</span>
        </label>
        <button className="secondary" onClick={() => set((phase + 1) % 8)}>
          {t('下一种月相', 'Next phase')}
          <ArrowRight />
        </button>
      </div>
      <LessonNote
        ctx={ctx}
        line={data}
        help={t(
          '太阳照亮半个月球。月球绕地球转，我们看到的亮面就变了。图里选了一个月中的八个时刻，方向按北半球示意。',
          'Sunlight lights half the Moon. As it orbits Earth, our view changes. Eight moments in a lunar month, as seen from the northern hemisphere.',
        )}
      />
    </>
  )
}
export const labs = { paint: Paint, shadows: Shadows, sprout: Grow, phases: Phases }
export default function Lab({ id, ctx, children }) {
  const Scene = labs[id]
  return (
    <div className="lab">
      {Scene ? <Scene ctx={ctx} /> : children}
      <RelatedBook ctx={ctx} lab={id} />
    </div>
  )
}
