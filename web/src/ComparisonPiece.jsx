import React from 'react'

function Eye({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="none">
      <circle r="3.2" fill="#253749" />
      <circle cx="1" cy="-1" r="1" fill="white" />
    </g>
  )
}

// One silhouette per tap. Keep the same artwork in the cover, trays and matching rows.
const pieces = {
  apple: (
    <>
      <path d="M32 23Q33 11 26 6" strokeWidth="4" />
      <path fill="#83c861" d="M32 15Q34 2 51 5Q47 18 32 15Z" />
      <path fill="#f25b50" d="M32 20C5 7 1 38 15 55Q20 62 32 57Q44 62 49 55C63 38 59 7 32 20Z" />
      <path d="M16 34Q16 27 22 26" stroke="#ffdbaf" strokeWidth="4" />
    </>
  ),
  basket: (
    <>
      <path d="M13 33C13 0 51 0 51 33" strokeWidth="8" />
      <path d="M13 33C13 0 51 0 51 33" stroke="#db9250" strokeWidth="3" />
      <path fill="#ffcc75" d="M7 30H57L51 53Q50 57 45 57H19Q14 57 13 53Z" />
      <path d="M22 36L24 51M32 36V51M42 36L40 51M14 44H50" stroke="#c17a36" strokeWidth="3.4" />
      <rect x="4" y="26" width="56" height="9" rx="4" fill="#e69a4b" />
    </>
  ),
  rabbit: (
    <>
      <path fill="#fffaf0" d="M16 28C-3 0 22-8 28 24H36C42-8 67 0 48 28C60 34 65 59 32 59S4 34 16 28Z" />
      <path d="M20 22L15 11M44 22L49 11" stroke="#ffacaa" strokeWidth="5" />
      <Eye x="21" y="38" />
      <Eye x="43" y="38" />
      <path d="M16 46H20M44 46H48" stroke="#ffacaa" strokeWidth="5" />
      <path d="M30 42H34L32 44ZM26 47Q29 50 32 45Q35 50 38 47" strokeWidth="2" />
    </>
  ),
  carrot: (
    <>
      <path fill="#69bf6b" d="M36 21Q27 3 38 4Q43 5 42 15Q56-4 59 7Q61 12 49 18Q64 15 60 25Q57 32 42 28Z" />
      <path fill="#ff9135" d="M6 53Q16 26 27 18C36 11 54 29 46 38Q36 49 11 59Q3 61 6 53Z" />
      <path d="M22 24L28 30M15 36L19 40M33 48L27 42" stroke="#ac4f22" />
    </>
  ),
  duck: (
    <>
      <path fill="#ff942e" d="M22 24H4Q5 35 22 34Z" />
      <path fill="#ffda49" d="M20 34C4 26 12 6 26 7Q43 8 40 30Q49 35 59 26C63 47 50 57 32 57S2 45 20 34Z" />
      <path fill="#ffb337" d="M26 41Q29 34 38 38Q44 41 51 37Q44 54 26 47" stroke="#ad6829" />
      <Eye x="22" y="20" />
      <path d="M26 27H29" stroke="#ff9772" strokeWidth="5" />
    </>
  ),
  umbrella: (
    <g transform="rotate(12 32 32)">
      <path d="M32 4V51C32 62 17 62 17 51" strokeWidth="5" />
      <path fill="#519fea" d="M4 35C5 0 59 0 60 35Q51 28 42 35Q32 28 22 35Q13 28 4 35Z" />
      <path fill="#8ce3ec" d="M22 35Q22 15 32 9Q42 15 42 35Q32 28 22 35Z" />
    </g>
  ),
  balloon: (
    <>
      <path d="M32 46C42 52 24 54 32 60" />
      <path fill="#f35b75" d="M32 40L26 50H38Z" />
      <path fill="#ff6f87" d="M32 46C10 43 3 4 32 4S54 43 32 46Z" />
      <path d="M20 21Q20 15 26 13" stroke="#ffe8df" strokeWidth="4" />
    </>
  ),
  gift: (
    <>
      <path fill="#ffca40" d="M32 20C8 27 7-13 32 16C57-13 56 27 32 20Z" />
      <rect x="9" y="25" width="46" height="33" rx="4" fill="#61c7b1" />
      <rect x="5" y="18" width="54" height="13" rx="3" fill="#90debf" />
      <path fill="#ffca40" d="M26 18H38V58H26Z" />
    </>
  ),
  bear: (
    <>
      <path
        fill="#d79253"
        d="M11 26C-6 13 17-2 24 14Q32 12 40 14C47-2 70 13 53 26Q68 57 32 57Q-4 57 11 26Z"
      />
      <path d="M12 18Q11 14 16 15M52 18Q53 14 48 15" stroke="#a25736" strokeWidth="5" />
      <Eye x="20" y="31" />
      <Eye x="44" y="31" />
      <ellipse cx="32" cy="43" rx="12" ry="10" fill="#ffe3b4" stroke="none" />
      <path fill="#473128" d="M29 39H35L32 42ZM27 45Q32 50 37 45" />
    </>
  ),
  ticket: (
    <g transform="rotate(-18 32 32)">
      <path fill="#71cbf2" d="M5 14H59V25C50 25 50 39 59 39V50H5V39C14 39 14 25 5 25Z" />
      <path strokeDasharray="4 4" d="M43 14V50" />
      <path d="M16 34V23H29L35 30V34ZM24 23V30H35" fill="#fffaf0" />
      <path d="M20 35V36M31 35V36" strokeWidth="4" />
    </g>
  ),
  dinosaur: (
    <g transform="translate(1 3) scale(.27)" stroke="#234f42" strokeWidth="9">
      <path
        fill="#ff9a48"
        d="M43 134L49 107L67 115L79 86L99 102L122 74L141 93L154 63L174 79L192 111L114 141Z"
      />
      <path
        fill="#57b795"
        d="M10 112Q51 149 67 122Q80 97 113 104Q137 110 138 73Q132 26 172 25Q201 23 202 51Q232 58 213 80Q205 90 170 88L165 129Q164 153 148 158L151 174Q138 180 120 175L115 161H94L91 176Q78 180 65 174L67 155Q30 154 10 112Z"
      />
      <path fill="#e4efb1" stroke="none" d="M163 94Q158 141 149 147Q129 163 90 150Q146 151 152 94Z" />
      <path d="M177 67Q185 76 197 70M181 46V49" />
    </g>
  ),
  leaf: (
    <>
      <path fill="#a5d454" d="M12 50C-1 13 40 15 55 5C62 42 42 61 12 50Z" />
      <path d="M6 58L45 21M20 44L19 31M30 35L42 36" stroke="#426c37" strokeWidth="3.5" />
    </>
  ),
  rocket: (
    <g transform="translate(33 30) rotate(42)">
      <path fill="#ff9c32" d="M-7 16Q-7 26 0 34Q7 26 7 16Z" />
      <path fill="#f56552" d="M-10 1Q-22 7 -21 23L-8 16H8L21 23Q22 7 10 1Z" />
      <path fill="#fff9e9" d="M0-31Q19-15 10 18H-10Q-19-15 0-31Z" />
      <path fill="#f56552" d="M0-31Q7-25 10-16H-10Q-7-25 0-31ZM-10 12H10V18H-10Z" />
      <circle r="7" cy="-3" fill="#62cfec" />
    </g>
  ),
  star: (
    <>
      <path
        fill="#ffd342"
        d="M28 8Q32 0 36 8L42 21L56 23Q64 24 58 30L47 41L50 54Q51 62 44 58L32 51L20 58Q13 62 14 54L17 41L6 30Q0 24 8 23L22 21Z"
      />
      <Eye x="24" y="33" />
      <Eye x="40" y="33" />
      <path d="M29 39Q32 43 35 39" />
    </>
  ),
  fish: (
    <>
      <path fill="#ff7749" d="M21 20Q30 3 42 19L37 28Z" />
      <path fill="#ffac42" d="M4 34Q22 4 46 28L59 17Q55 34 59 51L46 40Q22 64 4 34Z" />
      <path fill="#fff3d6" d="M25 18Q19 34 25 50Q30 51 35 48Q28 34 35 20Q30 17 25 18Z" />
      <Eye x="16" y="32" />
    </>
  ),
  shell: (
    <>
      <path fill="#b28ae4" d="M15 40L13 55H51L49 40Z" />
      <path fill="#e2b5fa" d="M28 56L7 34Q0 23 12 21Q11 10 23 14Q32 2 41 14Q53 10 52 21Q64 23 57 34L36 56Z" />
      <path d="M12 21L26 46M23 14L30 46M41 14L34 46M52 21L38 46" stroke="#9861b1" />
    </>
  ),
  bird: (
    <>
      <path d="M25 46L21 57H27M37 46L33 57H39" strokeWidth="3" />
      <path fill="#ffba30" d="M16 16L3 23L16 28Z" />
      <path fill="#62bbeb" d="M12 22C12 4 36 2 42 21L49 32L60 30Q57 50 34 50Q12 50 12 22Z" />
      <path fill="#fff8d4" stroke="none" d="M14 27Q14 48 34 48Q32 30 14 27" />
      <path fill="#4287d0" d="M29 33Q28 22 44 29L50 36Q36 45 29 33Z" />
      <Eye x="21" y="19" />
    </>
  ),
  tree: (
    <>
      <path fill="#67c483" d="M26 46C4 53-3 26 16 21C16-1 48-1 48 21C67 26 60 53 38 46Z" />
      <path fill="#df9954" d="M26 59L29 38L20 29L30 34L32 21L34 34L44 29L35 38L38 59Z" />
      <path d="M23 18Q24 14 29 13" stroke="#c7f49e" strokeWidth="4" />
    </>
  ),
}

export function ComparisonPiece({ name }) {
  return (
    <svg
      aria-hidden="true"
      className="lessonSymbol toyBlock"
      data-piece={name}
      viewBox="0 0 64 64"
      stroke="#603e33"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      {pieces[name]}
    </svg>
  )
}
