import { Button, Slider } from './Controls'
import React, { useId } from 'react'
import { ArrowLeft, ArrowRight, Lamp, ProjectorScreen } from '@phosphor-icons/react'
import { shadowStops, shadowSize } from './coachSteps'

function ToyCar({ shade = false }) {
  return (
    <g>
      <path
        fill={shade ? '#423244' : '#b24934'}
        d="M-45 13c-1-13 2-22 15-24l6-10c3-6 9-8 16-8H6q13 0 19 12l4 8 8 2q11 3 11 14v9q0 4-6 5h-84q-5-1-5-6Z"
      />
      <path fill={shade ? '#443244' : '#ef6850'} d="M-44 7q0-12 10-14l57 1 15 3q7 1 7 10v4h-90Z" />
      <path
        fill={shade ? '#ffdda4' : '#ffedce'}
        d="M-26-9l6-10c2-4 6-5 13-5h3v15Zm28 0v-15h4c7 0 10 3 13 8l3 7Z"
      />
      {[-27, 28].map((x) => (
        <g key={x} transform={'translate(' + x + ' 18)'}>
          <circle r="12.2" fill={shade ? '#443244' : '#2f3343'} />
          <circle r="5.9" fill={shade ? '#ffdda4' : '#ffce72'} />
          {!shade && <circle r="2.7" fill="#954c37" />}
        </g>
      ))}
      {!shade && (
        <>
          <path d="M-31-6h49" fill="none" stroke="#ffab77" strokeLinecap="round" strokeWidth="3" />
          <circle cx="41" cy="3" r="4.4" fill="#ffebb3" />
          <rect width="8" height="3" x="-11" y="-3" rx="1.5" fill="#ad3527" />
          <path fill="#fff7cf" d="m6-4 2.4 4 4.7 1-3.3 3.5.3 4.6L6 7 1.9 9.1l.5-4.6L-1 1 3.6 0Z" />
        </>
      )}
    </g>
  )
}
const position = (value, t) =>
  [
    t('最靠近灯，影子最大', 'Nearest the lamp. Biggest shadow.'),
    t('靠近灯，影子较大', 'Near the lamp. Bigger shadow.'),
    t('小车在中间', 'Car in the middle'),
    t('靠近幕布，影子较小', 'Near the screen. Smaller shadow.'),
    t('最靠近幕布，影子最小', 'Nearest the screen. Smallest shadow.'),
  ][value]

// The upper panel is a face-on view of the screen. The lower rail shows the
// setup from the side. Keep the car size fixed and project from a point source.
export function ShadowTheater({ value, t, change, locked = false }) {
  const id = useId().replace(/[^a-z0-9-]/gi, '')
  const fill = (name) => 'url(#' + id + name + ')'
  const x = 64 + 4.3 * shadowStops[value]
  const width = shadowSize(value)
  const caption = position(value, t)
  return (
    <div className="shadowTheater">
      <svg viewBox="0 0 560 322" className="shadowSet" role="img" aria-label={caption}>
        <defs>
          <linearGradient id={id + 'night'} x2="0" y2="1">
            <stop stopColor="#343657" />
            <stop offset="1" stopColor="#192739" />
          </linearGradient>
          <radialGradient id={id + 'screen'} r=".72">
            <stop stopColor="#fff2c6" />
            <stop offset=".68" stopColor="#ffdb9d" />
            <stop offset="1" stopColor="#d89961" />
          </radialGradient>
          <linearGradient id={id + 'wood'} x2="0" y2="1">
            <stop stopColor="#d99961" />
            <stop offset="1" stopColor="#8d5239" />
          </linearGradient>
          <linearGradient id={id + 'beam'}>
            <stop stopColor="#ffdf89" stopOpacity=".87" />
            <stop offset="1" stopColor="#ffcc6b" stopOpacity=".06" />
          </linearGradient>
          <radialGradient id={id + 'bulb'}>
            <stop stopColor="#fff8ae" />
            <stop offset="1" stopColor="#ffdf8b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="560" height="322" rx="22" fill={fill('night')} />
        <rect x="60" y="14" width="440" height="199" rx="20" fill="#8c5038" />
        <rect
          x="69"
          y="21"
          width="422"
          height="185"
          rx="15"
          fill={fill('screen')}
          stroke="#f9bc77"
          strokeWidth="4"
        />
        <g stroke="#e2a762" fill="none" strokeWidth="2" opacity=".55">
          <path d="M88 189V39H472V189Z" strokeDasharray="4 7" />
        </g>
        {[0, 1].map((i) => (
          <g key={i} transform={i ? 'translate(560 0) scale(-1 1)' : undefined}>
            <path d="M0 21Q0 0 20 0h126Q118 87 41 125c31 32 35 53 45 88H0Z" fill="#7c3745" />
            <path d="M0 20Q0 0 20 0h104Q109 66 37 119q23 25 34 92H0Z" fill="#a64d54" />
            <path
              d="M17 9q7 54 9 100Q74 55 75 0M28 132q18 37 13 81"
              stroke="#c56961"
              strokeWidth="12"
              fill="none"
              strokeLinecap="round"
            />
            <path d="M10 108q15 12 42 8l-2 12q-20 4-42-6Z" fill="#e7ad51" />
            <circle cx="50" cy="132" r="6" fill="#ffde99" />
          </g>
        ))}
        <path d="M54 0q226 56 452 0" stroke="#edd6a7" strokeWidth="2" fill="none" />
        {Array.from({ length: 11 }, (_, i) => (
          <path
            key={i}
            transform={'translate(' + (90 + 38 * i) + ' ' + (26 - 0.64 * (i - 5) ** 2) + ')'}
            d="M-12 0h24L0 17Z"
            fill={['#c86650', '#e7ac3e', '#639384', '#b95c4d'][i % 4]}
          />
        ))}
        <g className="castShadow" style={{ transform: 'translate(280px, 118px) scale(' + width / 100 + ')' }}>
          <ToyCar shade />
        </g>
        <rect y="207" width="560" height="12" fill={fill('wood')} />
        <path d="M0 208H560" stroke="#ffd187" strokeWidth="4" />
        <path d="M64 255 496 219V291Z" fill={fill('beam')} />
        <path d="M496 227V288" stroke="#f6c680" strokeWidth="8" strokeLinecap="round" />
        <circle cx="64" cy="255" r="48" fill={fill('bulb')} />
        <path d="M18 285h54Q66 275 53 273V251H39V273Q25 274 18 285Z" fill={fill('wood')} />
        <path
          d="M20 260 30 225H62L74 260Z"
          fill="#ffca69"
          stroke="#924636"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M34 255 39 230M59 255 54 230" stroke="#ffed9e" strokeWidth="6" strokeLinecap="round" />
        <circle cx="65" cy="257" r="6" fill="#fffbca" />
        <path d="M21 288H540" stroke="#bf8865" strokeWidth="5" strokeLinecap="round" />
        {shadowStops.map((n, i) => (
          <circle
            key={n}
            cx={64 + 4.3 * n}
            cy="304"
            r={i === value ? 6 : 3.7}
            fill={i === value ? '#ffdc7b' : '#9ea3a3'}
          />
        ))}
        <g className="movingCar" style={{ transform: 'translate(' + x + 'px, 261px) scale(.82)' }}>
          <ToyCar />
        </g>
      </svg>
      {change && (
        <Slider
          overlay
          className="carSlider"
          min="0"
          max="4"
          step="1"
          aria-label={t('移动小车', 'Move the car')}
          aria-valuetext={caption}
          value={value}
          disabled={locked}
          onChange={(e) => change(+e.target.value)}
        />
      )}
    </div>
  )
}
export function ShadowStage({ value, change, t, move, locked }) {
  return (
    <div className="shadowStage">
      <ShadowTheater value={value} change={change} t={t} locked={locked} />
      <div className="carControls">
        <Button
          disabled={locked || value === 0}
          className={move === 'near' ? 'nudge' : ''}
          onClick={() => change(value - 1)}
        >
          <ArrowLeft />
          <Lamp weight="fill" />
          {t('靠近灯', 'To lamp')}
        </Button>
        <Button
          disabled={locked || value === 4}
          className={move === 'far' ? 'nudge' : ''}
          onClick={() => change(value + 1)}
        >
          {t('靠近幕布', 'To screen')}
          <ProjectorScreen weight="duotone" />
          <ArrowRight />
        </Button>
      </div>
      <p aria-live="polite">{position(value, t)}</p>
    </div>
  )
}
export function ShadowEvidence({ t }) {
  return (
    <div className="evidence shadowProof">
      {[0, 4].map((v) => (
        <figure key={v}>
          <ShadowTheater value={v} t={t} />
          <figcaption>{position(v, t)}</figcaption>
        </figure>
      ))}
    </div>
  )
}
