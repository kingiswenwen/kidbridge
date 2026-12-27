import React from 'react'
import { subjectName } from './topicSubjects'

function Eye({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="7" fill="#192e45" />
      <circle cx="2" cy="-2" r="2.6" fill="white" />
    </g>
  )
}
function Sea({ whale }) {
  return (
    <>
      <path fill="#a7f1f2" opacity=".32" d="M22 0H79L5 244H-38ZM110 0H220L70 315H15Z" />
      <path d="M0 273Q69 244 166 272T360 241V310H0" fill="#69c7b2" />
      <path d="M0 283Q160 240 360 287V310H0Z" fill="#f9da9b" />
      <g strokeWidth="9" fill="none" strokeLinecap="round">
        <path stroke="#117c81" d="M26 284Q39 254 21 208M29 257L8 237M30 267Q48 257 47 230" />
        <path
          stroke="#fb7860"
          d="M315 284L310 219M312 250Q288 250 288 225M313 270Q342 254 334 238M305 279L289 265"
        />
      </g>
      {[
        [79, 86, 6],
        [57, 72, 11],
        [282, 67, 9],
        [265, 39, 5],
        [71, 231, 4],
        [267, 230, 6],
      ].map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill="#efffff48" stroke="#efffffa9" strokeWidth="2" />
      ))}
      {whale ? (
        <>
          <path d="M0 0H360V83Q335 73 294 85T218 85T140 85T60 85T0 90Z" fill="#ceefff" />
          <path
            d="M136 87Q128 35 88 58M140 80Q149 33 177 46"
            stroke="#43bcd7"
            strokeWidth="11"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M49 164Q42 82 133 79Q193 75 229 149Q269 207 286 153Q250 142 251 104Q280 102 294 124Q305 94 341 90Q341 137 302 153Q298 209 225 219Q164 264 84 219Q54 199 49 164Z"
            fill="#285eaa"
          />
          <path d="M51 160Q67 91 134 91Q187 86 211 138Q132 111 51 160" fill="#609fe0" />
          <path d="M54 182Q98 219 169 172Q210 211 247 210Q149 274 74 211Z" fill="#f6fbf9" />
          <path d="M98 200L108 226M120 197L135 233M142 192L160 233" stroke="#b4dce7" strokeWidth="4" />
          <path
            d="M57 182Q101 216 148 184"
            fill="none"
            stroke="#183f76"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path d="M165 175Q159 237 221 248Q230 203 205 180" fill="#3279bf" />
          <Eye x={113} y={155} />
          <ellipse cx="91" cy="169" rx="13" ry="6" fill="#ff9589" />
        </>
      ) : (
        <g transform="rotate(-12 180 150)">
          <path d="M81 155Q27 158 29 207Q61 214 105 179M176 106Q156 45 231 49L222 121" fill="#209b77" />
          <path d="M59 163C70 48 201 39 238 159Q143 231 59 163" fill="#194e4e" />
          <path d="M60 158C72 53 202 42 235 156L185 180L105 181Z" fill="#b2cf56" />
          <path
            fill="#47834c"
            d="M111 115L135 86L175 88L190 123L162 152L124 149ZM99 114L112 150L76 154Q81 122 99 114M189 96Q216 113 221 146L196 131L200 120M171 156L192 135L216 154L193 169L168 171Z"
          />
          <path fill="#fbe8a2" d="M61 161Q138 188 233 153L257 164Q183 240 65 174Z" />
          <path
            fill="#60c581"
            d="M208 145Q234 138 234 115C241 66 321 78 319 127Q321 162 273 162Q246 190 212 182Z"
          />
          <path
            d="M279 139Q300 151 317 135"
            fill="none"
            stroke="#24635a"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <Eye x={281} y={114} />
          <ellipse cx="263" cy="133" rx="10" ry="6" fill="#fa9879" />
          <path d="M169 152Q142 190 212 250Q248 232 214 174Q206 149 169 152" fill="#3eb67b" />
          <path fill="#2f925e" d="M179 172l12-9 11 14-10 13ZM193 201l12-9 9 18-9 6Z" />
        </g>
      )}
    </>
  )
}
function Flight() {
  return (
    <>
      {[
        [38, 35],
        [76, 112],
        [155, 42],
        [312, 168],
        [248, 205],
        [60, 205],
        [110, 67],
        [183, 254],
        [308, 228],
      ].map(([x, y]) => (
        <path
          key={x}
          fill="#ffedab"
          transform={`translate(${x} ${y})`}
          d="M0 -8L2 -2L8 0L2 2L0 8L-2 2L-8 0L-2 -2Z"
        />
      ))}
      <circle cx="278" cy="70" r="51" fill="#f9f5e4" />
      <path d="M270 20A51 51 0 1 1 229 86Q310 110 270 20Z" fill="#d5d5da" />
      <g fill="#b2b1bf">
        <circle cx="259" cy="58" r="10" />
        <circle cx="296" cy="49" r="6" />
        <ellipse cx="287" cy="93" rx="15" ry="10" />
      </g>
      <circle cx="76" cy="498" r="258" fill="#54bde9" />
      <path d="M0 254Q98 223 194 274L169 294L140 280L109 310H58L85 274L0 298" fill="#66d295" />
      <g transform="translate(153 150) rotate(35)">
        <path d="M-16 53Q-32 86 0 129Q35 84 16 53" fill="#ff8742" />
        <path d="M-9 50L0 102L10 50" fill="#ffeb79" />
        <path d="M-30 0Q-68 24 -56 74L-29 42H29L56 74Q67 29 30 0Z" fill="#fa5046" />
        <path d="M0 -96Q54 -50 29 47H-29Q-52 -48 0 -96" fill="#f9f5e4" />
        <path d="M0 -96Q20 -79 28 -53H-28Q-18 -82 0 -96M-30 34H30L26 56H-26Z" fill="#fe6755" />
        <circle cy="-8" r="22" fill="#5bd4e5" stroke="#265288" strokeWidth="7" />
        <path d="M-13 -6L0 -20" stroke="white" strokeWidth="5" strokeLinecap="round" />
      </g>
    </>
  )
}
function Leaves() {
  return (
    <>
      <circle cx="245" cy="71" r="43" fill="#fff6bf" />
      <path d="M0 195Q70 137 199 186T360 168V310H0Z" fill="#f5ad4a" />
      <path d="M0 238Q200 158 360 249V310H0Z" fill="#ffe4a0" />
      <path d="M0 112Q78 91 147 7M73 82L69 0" stroke="#824635" strokeWidth="15" fill="none" />
      <path d="M0 134Q26 139 38 92Q113 106 102 45Q153 55 172 0H0Z" fill="#ef6940" />
      <path
        d="M41 202Q118 138 202 167T349 113M135 129Q299 72 318 143"
        stroke="#fff9d4"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      {[
        [143, 129, 22, 1.1, '#ffc017'],
        [233, 196, 59, 0.91, '#67aa4a'],
        [263, 64, 54, 0.55, '#f26e37'],
        [82, 247, -44, 0.46, '#e55232'],
      ].map(([x, y, a, s, col]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
          <path
            d="M0 46Q-56 15 -47 -30L-32 -22L-38 -52L-18 -43L0 -76L20 -38L36 -47L32 -20L50 -29Q54 22 0 46"
            fill={col}
            stroke="#985325"
            strokeWidth="4"
          />
          <path
            d="M0 70V-51M0 -4L-27 -25M0 25L32 -8"
            stroke="#985325"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      ))}
    </>
  )
}
function Peel() {
  return (
    <>
      <path d="M0 128H360V310H0" fill="#f7d8aa" />
      <path d="M0 115H360M0 224H360M76 115L8 310M261 115L356 310" stroke="#fff1cb" strokeWidth="6" />
      <ellipse cx="170" cy="239" rx="128" ry="22" fill="#ce8d5652" />
      <path fill="#ee5937" d="M257 32Q264 21 272 32L311 142H218ZM206 142H323V156H206Z" />
      <path fill="#fff8ed" d="M245 64H283L293 92H235Z" />
      <path
        d="M141 182Q115 107 162 72L185 78Q150 139 178 177Q242 166 265 207L304 194Q296 254 226 233L165 211Q148 271 82 251L52 221Q123 242 127 202Q51 226 38 164Q74 185 141 182Z"
        fill="#ffc928"
        stroke="#99602e"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M152 171Q130 127 164 84M181 194Q229 184 260 216M149 208Q134 244 99 243"
        stroke="#fff598"
        strokeWidth="11"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M158 72L184 78" stroke="#74402c" strokeWidth="13" strokeLinecap="round" />
    </>
  )
}
const sky = {
  rocket: ['#101b50', '#4056a2'],
  whale: ['#67daed', '#19659b'],
  turtle: ['#aceee4', '#1094a6'],
  autumn: ['#9fdce2', '#ffeaa9'],
  peel: ['#b6e3d6', '#fff1cc'],
}
export function TopicArt({ subject, en }) {
  const id = React.useId().replace(/:/g, '')
  const [from, to] = sky[subject]
  return (
    <svg
      className="lessonSymbol topicArt"
      viewBox="0 0 360 310"
      role="img"
      aria-label={subjectName(subject, en)}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <rect width="360" height="310" fill={`url(#${id})`} />
      {subject === 'rocket' ? (
        <Flight />
      ) : subject === 'autumn' ? (
        <Leaves />
      ) : subject === 'peel' ? (
        <Peel />
      ) : (
        <Sea whale={subject === 'whale'} />
      )}
    </svg>
  )
}
