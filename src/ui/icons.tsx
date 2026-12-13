/**
 * Íconos de las cartas, dibujados a mano en el estilo de la app: trazo de tinta grueso,
 * puntas redondeadas, rellenos negros planos y algún brillo de papel. Lienzo 48×48.
 */
import type { ReactNode } from 'react';

const I: Record<string, ReactNode> = {
  lips: <>
    <path className="f" d="M6 24 C10 16 17 14 24 19 C31 14 38 16 42 24 C37 33 30 36 24 36 C18 36 11 33 6 24 Z" />
    <path className="p" d="M8 24 C15 26 19 24.5 24 26 C29 24.5 33 26 40 24" />
    <path className="p thin" d="M14 20 C16 18.5 18 18.5 20 19.5" />
  </>,
  heart: <>
    <path className="f" d="M24 41 C11 32 6 24 8 16 C10 9 19 8 24 15 C29 8 38 9 40 16 C42 24 37 32 24 41 Z" />
    <path className="p thin" d="M13 16 C14 13 16 12 18 12.5" />
  </>,
  hearts: <>
    <path d="M18 36 C8 29 5 23 6.5 17 C8 11.5 15 11 18 16 C21 11 28 11.5 29.5 17 C31 23 28 29 18 36 Z" />
    <path className="f" d="M31 40 C22 34 19 29 20.5 24 C22 19 28 18.5 31 23 C34 18.5 40 19 41.5 24 C43 29 40 34 31 40 Z" />
  </>,
  ask: <>
    <path d="M10 9 H38 A4 4 0 0 1 42 13 V29 A4 4 0 0 1 38 33 H22 L14 40 V33 H10 A4 4 0 0 1 6 29 V13 A4 4 0 0 1 10 9 Z" />
    <path d="M19.5 17 A4.5 4.5 0 1 1 26 21 C24.5 22 24 23 24 24.5" />
    <circle className="f" cx="24" cy="28.6" r="1.6" />
  </>,
  talk: <>
    <path className="f" d="M10 9 H38 A4 4 0 0 1 42 13 V29 A4 4 0 0 1 38 33 H22 L14 40 V33 H10 A4 4 0 0 1 6 29 V13 A4 4 0 0 1 10 9 Z" />
    <circle className="pf" cx="16" cy="21" r="2.2" /><circle className="pf" cx="24" cy="21" r="2.2" /><circle className="pf" cx="32" cy="21" r="2.2" />
  </>,
  cloud: <>
    <path d="M14 32 A7 7 0 0 1 13 18 A9 9 0 0 1 30 14 A8 8 0 0 1 40 26 A6 6 0 0 1 36 32 Z" />
    <circle className="f" cx="12" cy="38" r="2.6" /><circle className="f" cx="7" cy="43" r="1.6" />
    <path className="thin" d="M20 24 H31" /><path className="thin" d="M18 28 H27" />
  </>,
  flame: <>
    <path className="f" d="M24 43 C14 43 9 35 12 28 C14 23 20 20 19 11 C27 15 31 22 30 28 C33 26 34 23 33 19 C39 25 39 33 36 37 C34 41 29 43 24 43 Z" />
    <path className="p" d="M24 39 C20 39 18 35 20 32 C21 30 23 29 23 26 C27 29 29 32 28 35 C27 38 26 39 24 39 Z" />
  </>,
  eye: <>
    <path d="M5 24 C11 14 37 14 43 24 C37 34 11 34 5 24 Z" />
    <circle className="f" cx="24" cy="24" r="6.5" /><circle className="pf" cx="26.5" cy="21.5" r="2" />
    <path className="thin" d="M12 13 L10 9 M24 11 V6 M36 13 L38 9" />
  </>,
  blindfold: <>
    <path className="f" d="M4 19 C16 15 32 15 44 19 L44 28 C32 24 16 24 4 28 Z" />
    <path className="p" d="M11 23 C13 25 16 25 18 23 M30 23 C32 25 35 25 37 23" />
    <path d="M40 27 C42 32 44 35 46 37 M38 28 C38 34 38 38 37 42" />
  </>,
  ear: <>
    <path d="M30 9 C20 7 13 14 13 23 C13 30 19 31 19 36 C19 41 24 43 27 40 C30 37 29 33 33 30 C37 27 38 23 38 19 C38 13 35 10 30 9 Z" />
    <path className="thin" d="M21 22 C21 17 29 16 30 22 C31 26 25 27 25 31" />
    <path className="thin" d="M8 17 Q5 23 8 29 M4 14 Q0 23 4 32" />
  </>,
  ice: <>
    <path d="M11 17 L24 11 L37 17 L37 32 L24 38 L11 32 Z" />
    <path d="M11 17 L24 23 L37 17 M24 23 V38" />
    <path className="thin" d="M15 22 V27 M28 15.5 L32 17.5" />
    <path className="f" d="M40 38 C40 41 38 43 36.5 43 C35 43 33 41 33 38 C33 36 36.5 32 36.5 32 C36.5 32 40 36 40 38 Z" />
  </>,
  music: <>
    <path d="M18 34 V12 L37 7 V29" />
    <path className="f" d="M18 12 L37 7 V13 L18 18 Z" />
    <ellipse className="f" cx="14" cy="34" rx="5" ry="4" transform="rotate(-18 14 34)" />
    <ellipse className="f" cx="33" cy="29" rx="5" ry="4" transform="rotate(-18 33 29)" />
  </>,
  shirt: <>
    <path className="f" d="M16 8 L7 14 L11 22 L15 19.5 V41 H33 V19.5 L37 22 L41 14 L32 8 C30 12.5 18 12.5 16 8 Z" />
    <path className="p thin" d="M20 9.5 C22 12 26 12 28 9.5" />
  </>,
  undies: <>
    <path className="f" d="M7 14 H41 L37 26 C31 28 27.5 32 26.5 38 H21.5 C20.5 32 17 28 11 26 Z" />
    <path className="p" d="M8 19 H40" />
  </>,
  heel: <>
    <path className="f" d="M6 34 C6 28 10 26 14 27 C20 28 24 24 28 17 C30 13 35 12 38 15 L42 20 V24 C38 24 34 26 31 31 L28 36 H23 C21 34 16 33 12 35 Z" />
    <path d="M38 24 L40 41" />
  </>,
  hand: <>
    <path d="M17 42 C12 38 9 32 9 26 V20 A3 3 0 0 1 15 20 V25 M15 24 V11 A3 3 0 0 1 21 11 V23 M21 23 V9 A3 3 0 0 1 27 9 V23 M27 23 V12 A3 3 0 0 1 33 12 V29 C33 36 30 42 24 42 Z" />
    <path className="thin" d="M38 13 L42 10 M39 19 H44 M37 7 L39 3" />
  </>,
  hug: <>
    <circle className="f" cx="16" cy="13" r="5.5" /><circle cx="32" cy="13" r="5.5" />
    <path className="f" d="M5 42 C5 29 11 23 16 23 C21 23 26 28 26 42 Z" />
    <path d="M22 42 C22 29 27 23 32 23 C37 23 43 29 43 42" />
    <path d="M10 33 C18 28 29 28 38 33" />
  </>,
  clock: <>
    <circle cx="24" cy="27" r="15" />
    <path className="f" d="M21 6 H27 V11 H21 Z" />
    <path d="M24 27 V18 M24 27 L31 31" />
    <path className="thin" d="M37 12 L40 9" />
  </>,
  hourglass: <>
    <path d="M12 6 H36 M12 42 H36" />
    <path d="M15 6 C15 18 24 20 24 24 C24 28 15 30 15 42 M33 6 C33 18 24 20 24 24 C24 28 33 30 33 42" />
    <path className="f" d="M18 41 C18 35 22 33 24 31 C26 33 30 35 30 41 Z" />
    <path className="f" d="M19 13 H29 C28 17 25 19 24 20 C23 19 20 17 19 13 Z" />
  </>,
  bed: <>
    <path d="M5 14 V40 M43 26 V40 M5 34 H43" />
    <path className="f" d="M5 26 H43 V34 H5 Z" />
    <rect x="9" y="18" width="12" height="7" rx="3.5" />
    <path className="p thin" d="M26 29 H38" />
  </>,
  shower: <>
    <path d="M10 42 V12 C10 8 13 6 17 6 C21 6 24 8 24 12" />
    <path className="f" d="M16 15 H32 L29 20 H19 Z" />
    <path className="thin" d="M19 25 L17 30 M24 25 V31 M29 25 L31 30 M21 34 L20 38 M27 34 L28 38" />
  </>,
  wall: <>
    <rect x="5" y="9" width="38" height="30" rx="2" />
    <path d="M5 19 H43 M5 29 H43 M17 9 V19 M31 9 V19 M11 19 V29 M25 19 V29 M37 19 V29 M18 29 V39 M32 29 V39" />
    <path className="f" d="M25 19 H37 V29 H25 Z" />
  </>,
  phone: <>
    <rect x="12" y="4" width="24" height="40" rx="5" />
    <path className="f" d="M24 30 C17 25 15 21 16.5 18 C18 15 22 15 24 18 C26 15 30 15 31.5 18 C33 21 31 25 24 30 Z" />
    <path className="thin" d="M21 39 H27" />
  </>,
  drop: <>
    <path className="f" d="M24 5 C24 5 11 21 11 30 C11 37 17 43 24 43 C31 43 37 37 37 30 C37 21 24 5 24 5 Z" />
    <path className="p" d="M17 30 C17 34 19 36 21.5 37" />
  </>,
  cherry: <>
    <path d="M17 31 C18 22 22 12 31 7 M31 7 C30 16 32 24 33 29" />
    <path className="f" d="M31 7 C35 5 40 6 42 9 C38 12 34 11 31 7 Z" />
    <circle className="f" cx="15" cy="35" r="7" /><circle className="f" cx="33" cy="34" r="7" />
    <path className="p thin" d="M12 33 A3 3 0 0 1 14 31 M30 32 A3 3 0 0 1 32 30" />
  </>,
  rope: <>
    <path d="M6 30 C6 18 22 16 24 24 C26 32 42 30 42 18" />
    <path d="M6 18 C6 30 22 32 24 24 C26 16 42 18 42 30" />
    <path className="thin" d="M6 18 L3 14 M6 30 L3 34 M42 18 L45 14 M42 30 L45 34" />
  </>,
  crown: <>
    <path className="f" d="M7 35 L9 14 L18 23 L24 10 L30 23 L39 14 L41 35 Z" />
    <path d="M7 40 H41" />
    <circle className="pf" cx="24" cy="28" r="2.4" /><circle className="pf" cx="15" cy="30" r="1.6" /><circle className="pf" cx="33" cy="30" r="1.6" />
  </>,
  camera: <>
    <path d="M6 16 H14 L17 11 H31 L34 16 H42 V38 H6 Z" />
    <circle className="f" cx="24" cy="26" r="7.5" /><circle className="pf" cx="26.5" cy="23.5" r="2" />
    <path className="thin" d="M36 21 H39" />
  </>,
  memory: <>
    <path d="M10 8 L38 6 L41 40 L13 42 Z" />
    <path className="f" d="M13 11 L36 9.5 L37.5 31 L14.5 32.5 Z" />
    <path className="p" d="M26 27 C20 23 19 20 20 18 C21 16 24 16 25.5 18.5 C27 16 30 16 31 18 C32 20 30.5 23 26 27 Z" />
  </>,
  laugh: <>
    <circle cx="24" cy="24" r="17" />
    <path d="M15 20 C16.5 17.5 19 17.5 20.5 20 M27.5 20 C29 17.5 31.5 17.5 33 20" />
    <path className="f" d="M14 26 H34 C33 33 29 36 24 36 C19 36 15 33 14 26 Z" />
  </>,
  moon: <>
    <path className="f" d="M30 6 C20 8 14 17 15 26 C16 35 24 42 34 41 C28 38 24 32 24 24 C24 16 27 10 30 6 Z" />
    <path className="thin" d="M38 12 L38 18 M35 15 H41 M41 26 V30 M39 28 H43" />
  </>,
  perfume: <>
    <rect x="11" y="18" width="26" height="24" rx="6" />
    <path className="f" d="M19 10 H29 V18 H19 Z" />
    <path d="M29 12 C33 11 35 9 36 6" />
    <path className="thin" d="M17 26 V34" />
    <path className="thin" d="M40 6 L43 4 M40 10 H44" />
  </>,
  house: <>
    <path d="M6 23 L24 8 L42 23 M11 19 V41 H37 V19" />
    <path className="f" d="M24 36 C18 32 16.5 29 17.5 26.5 C18.5 24 22 24 24 26.5 C26 24 29.5 24 30.5 26.5 C31.5 29 30 32 24 36 Z" />
  </>,
  mirror: <>
    <ellipse cx="24" cy="20" rx="12" ry="15" />
    <path d="M24 35 V43 M15 43 H33" />
    <path className="thin" d="M18 13 L23 8 M18 20 L28 10" />
  </>,
  chair: <>
    <path d="M14 6 V42 M14 25 H34 V42" />
    <path className="f" d="M14 22 H35 V27 H14 Z" />
    <path d="M14 6 H20 V22" />
  </>,
  table: <>
    <path className="f" d="M4 16 H44 V22 H4 Z" />
    <path d="M9 22 V42 M39 22 V42 M9 32 H39" />
    <path className="thin" d="M30 9 V13 M34 7 V13 M26 11 V13" />
  </>,
  stairs: <>
    <path d="M5 42 H15 V33 H24 V24 H33 V15 H43" />
    <path className="f" d="M5 42 H15 V33 H24 V24 H33 V15 H43 V42 Z" />
    <path className="thin" d="M8 10 L14 4" />
  </>,
  bulb: <>
    <path d="M17 32 C12 28 10 24 10 19 A14 14 0 0 1 38 19 C38 24 36 28 31 32 V36 H17 Z" />
    <path d="M18 40 H30 M20 44 H28" />
    <path className="thin" d="M19 18 C19 15 21 13 24 13" />
  </>,
  bulbOff: <>
    <path className="f" d="M17 32 C12 28 10 24 10 19 A14 14 0 0 1 38 19 C38 24 36 28 31 32 V36 H17 Z" />
    <path d="M18 40 H30 M20 44 H28 M6 6 L42 42" />
  </>,
  tongue: <>
    <path className="f" d="M6 20 C14 15 34 15 42 20 C38 31 31 34 24 34 C17 34 10 31 6 20 Z" />
    <path className="p" d="M17 25 C17 38 31 38 31 25 Z" />
    <path className="thin" d="M24 27 V33" />
  </>,
  bite: <>
    <path d="M6 18 C14 12 34 12 42 18 C38 33 31 37 24 37 C17 37 10 33 6 18 Z" />
    <path className="f" d="M9 19 L13 25 L17 19.5 L21 26 L24 20 L27 26 L31 19.5 L35 25 L39 19 C30 15.5 18 15.5 9 19 Z" />
  </>,
  feather: <>
    <path d="M38 6 C24 8 14 18 12 34 L8 42" />
    <path className="f" d="M38 6 C40 18 32 30 14 32 C16 20 26 10 38 6 Z" />
    <path className="p thin" d="M34 12 L18 28 M24 14 L26 20 M30 22 L22 21" />
  </>,
  wind: <>
    <path d="M5 18 H30 A5 5 0 1 0 25 13 M5 26 H38 A5 5 0 1 1 33 31 M5 34 H20" />
  </>,
  sparkle: <>
    <path className="f" d="M22 4 C23 15 27 19 38 20 C27 21 23 25 22 36 C21 25 17 21 6 20 C17 19 21 15 22 4 Z" />
    <path className="f" d="M37 30 C37.5 35 39 36.5 44 37 C39 37.5 37.5 39 37 44 C36.5 39 35 37.5 30 37 C35 36.5 36.5 35 37 30 Z" />
  </>,
  lock: <>
    <path d="M15 21 V15 A9 9 0 0 1 33 15 V21" />
    <rect className="f" x="9" y="21" width="30" height="22" rx="4" />
    <path className="p" d="M24 37 C20 34 19 32 19.6 30.4 C20.3 28.8 22.6 28.8 24 30.6 C25.4 28.8 27.7 28.8 28.4 30.4 C29 32 28 34 24 37 Z" />
  </>,
  candle: <>
    <rect className="f" x="16" y="20" width="16" height="22" rx="2" />
    <path d="M24 20 V15" />
    <path className="f" d="M24 4 C24 4 19 10 19 13 C19 16 21 17 24 17 C27 17 29 16 29 13 C29 10 24 4 24 4 Z" />
    <path className="p thin" d="M20 26 V34" />
  </>,
  cup: <>
    <path className="f" d="M8 18 H34 V28 C34 36 29 41 21 41 C13 41 8 36 8 28 Z" />
    <path d="M34 21 H37 A5 5 0 0 1 37 31 H33" />
    <path className="thin" d="M15 6 C13 9 17 11 15 14 M22 6 C20 9 24 11 22 14 M29 6 C27 9 31 11 29 14" />
  </>,
  dinner: <>
    <circle cx="24" cy="25" r="12" /><circle className="f" cx="24" cy="25" r="6" />
    <path d="M6 8 V18 C6 20 8 21 8 21 V42 M8 8 V16 M10 8 V18 C10 20 8 21 8 21" />
    <path d="M40 42 V8 C44 12 44 22 40 24" />
  </>,
  masks: <>
    <path className="f" d="M5 10 H24 V22 C24 29 19 33 14.5 33 C10 33 5 29 5 22 Z" />
    <path className="p" d="M9 17 H13 M16 17 H20 M10 25 C12 28 17 28 19 25" />
    <path d="M24 16 H43 V28 C43 35 38 39 33.5 39 C29 39 24 35 24 28 Z" />
    <path d="M28 23 H32 M35 23 H39 M29 33 C31 30 36 30 38 33" />
  </>,
  noPhone: <>
    <rect x="14" y="5" width="20" height="36" rx="4" />
    <path className="thin" d="M21 36 H27" />
    <circle className="f" cx="36" cy="36" r="9" />
    <path className="p" d="M31 31 L41 41" />
  </>,
  repeat: <>
    <path d="M10 22 A14 14 0 0 1 36 15 M38 26 A14 14 0 0 1 12 33" />
    <path className="f" d="M37 7 L40 18 L29 17 Z M11 41 L8 30 L19 31 Z" />
    <path className="f" d="M24 30 C20 27.5 19 25.5 19.6 24 C20.3 22.5 22.6 22.5 24 24.3 C25.4 22.5 27.7 22.5 28.4 24 C29 25.5 28 27.5 24 30 Z" />
  </>,
  pin: <>
    <path className="f" d="M24 44 C24 44 10 29 10 19 A14 14 0 0 1 38 19 C38 29 24 44 24 44 Z" />
    <path className="p" d="M24 27 C19.5 24 18.3 21.6 19 19.8 C19.8 18 22.4 18 24 20.2 C25.6 18 28.2 18 29 19.8 C29.7 21.6 28.5 24 24 27 Z" />
  </>,
  yes: <>
    <circle className="f" cx="24" cy="24" r="18" />
    <path className="p" d="M15 24 L21.5 30.5 L33 17" />
  </>,
  lotus: <>
    <path className="f" d="M24 36 C17 30 17 18 24 9 C31 18 31 30 24 36 Z" />
    <path d="M24 36 C16 36 8 30 6 21 C13 21 20 26 24 36 Z M24 36 C32 36 40 30 42 21 C35 21 28 26 24 36 Z" />
    <path d="M8 41 H40" />
  </>,
  domino: <>
    <path className="f" d="M4 17 C10 13 18 14 24 18 C30 14 38 13 44 17 C44 25 40 30 34 30 C29 30 26 27 24 24 C22 27 19 30 14 30 C8 30 4 25 4 17 Z" />
    <ellipse className="pf" cx="14" cy="21" rx="4" ry="3" /><ellipse className="pf" cx="34" cy="21" rx="4" ry="3" />
    <path className="thin" d="M4 17 L1 13 M44 17 L47 13" />
  </>,
  shield: <>
    <path className="f" d="M24 4 L40 10 V22 C40 32 33 39 24 44 C15 39 8 32 8 22 V10 Z" />
    <path className="p" d="M24 31 C19 27.5 17.7 25 18.5 23 C19.3 21 22 21 24 23.5 C26 21 28.7 21 29.5 23 C30.3 25 29 27.5 24 31 Z" />
  </>,
  swap: <>
    <path d="M8 16 H38 M30 8 L38 16 L30 24 M40 32 H10 M18 24 L10 32 L18 40" />
  </>,
  double: <>
    <rect x="13" y="5" width="24" height="32" rx="3" />
    <rect className="f" x="7" y="11" width="24" height="32" rx="3" />
    <path className="p" d="M13 21 L25 33 M25 21 L13 33" />
  </>,
  coin: <>
    <ellipse className="f" cx="24" cy="24" rx="15" ry="18" />
    <ellipse className="p" cx="24" cy="24" rx="9.5" ry="12" />
    <path className="p" d="M24 17 V31" />
    <path className="thin" d="M42 12 L45 9 M43 20 H47" />
  </>,
  dice: <>
    <rect className="f" x="7" y="7" width="34" height="34" rx="7" />
    <circle className="pf" cx="16" cy="16" r="3" /><circle className="pf" cx="24" cy="24" r="3" /><circle className="pf" cx="32" cy="32" r="3" />
  </>,
  sofa: <>
    <path d="M9 20 V14 A4 4 0 0 1 13 10 H35 A4 4 0 0 1 39 14 V20" />
    <path className="f" d="M5 22 A3 3 0 0 1 11 22 V26 H37 V22 A3 3 0 0 1 43 22 V36 H5 Z" />
    <path d="M9 36 V41 M39 36 V41" />
  </>,
  silence: <>
    <path className="f" d="M6 26 C10 20 17 18 24 22 C31 18 38 20 42 26 C37 33 30 35 24 35 C18 35 11 33 6 26 Z" />
    <path d="M24 6 V36" />
    <path className="f" d="M20.5 6 A3.5 3.5 0 0 1 27.5 6 V18 H20.5 Z" />
  </>,
  water: <>
    <path d="M14 8 H34 L31 42 H17 Z" />
    <path className="f" d="M16 22 H32 L31 42 H17 Z" />
  </>,
};

export type IconName = keyof typeof I;
export const ICON_NAMES = Object.keys(I) as IconName[];

export function CardIcon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`card-icon ${className}`} aria-hidden>
      {I[name] ?? I.heart}
    </svg>
  );
}
