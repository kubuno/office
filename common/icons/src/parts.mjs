// Recurring parts of the set (16 px grid). An object that appears in several
// icons is drawn here once, so that it is the same object everywhere: the
// sheet of paper, the clipboard, the calendar, the person, the folder, the
// shield, the window, and the modifier badges of the lower right corner.

/** Sheet of paper, portrait 10 x 14, folded corner. Blue when the sheet is the subject. */
export const sheet = (c = 'edge') => `paper-${c} M3.5 1.5h6l3 3v10h-9z; -${c} M9.5 1.5v3h3`

/** The sheet with its lower right corner left free for a badge. */
export const sheetCut = (c = 'edge') =>
  `paper M2.5 1.5h5l3 3v3.5h-3v6h-5z; -${c} M7 14.5H2.5v-13h5l3 3V8; -${c} M7.5 1.5v3h3`

/** Three text lines on the sheet. */
export const sheetLines = (c = 'sky') => `|${c} M5.5 7.5h5M5.5 9.5h5M5.5 11.5h3`

/** Clipboard: amber board, grey clip. */
export const board = 'amber r 2 2 10 13 1; ink r 5 1 4 3 1'

/** Calendar: paper block, coloured header, two rings. */
export const calendar = (c = 'red') =>
  `paper-edge r 1.5 2.5 13 12 1; ${c} M1 3.5A1.5 1.5 0 0 1 2.5 2h11A1.5 1.5 0 0 1 15 3.5V6H1z; |${c} M4.5 1v2M11.5 1v2`

/** The calendar with its lower right corner left free for a badge. */
export const calendarCut = (c = 'red') =>
  `paper M1.5 5.5h13v2.5h-6.5v6.5h-5.5a1 1 0 0 1-1-1z; -edge M8 14.5H2.5a1 1 0 0 1-1-1V5.5M14.5 5.5V8; ${c} M1 3.5A1.5 1.5 0 0 1 2.5 2h11A1.5 1.5 0 0 1 15 3.5V6H1z; |${c} M4.5 1v2M11.5 1v2`

/** Person (head and shoulders) centred on x, shoulders resting on y. */
export const person = (x = 8, y = 14, c = 'purple') =>
  `${c} c ${x} ${y - 9} 3; ${c} M${x - 5} ${y}v-1a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v1z`

/** Small person, for groups and badges. */
export const personSmall = (x, y, c = 'purple') =>
  `${c} c ${x} ${y - 6.5} 2; ${c} M${x - 3.5} ${y}v-.5a3 3 0 0 1 3-3h1a3 3 0 0 1 3 3v.5z`

/** Folder, amber. */
export const folder = 'amber M1 3.5A1.5 1.5 0 0 1 2.5 2h3.2l1.8 2h6A1.5 1.5 0 0 1 15 5.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 12.5z'

/** Shield silhouette. */
export const shield = (c = 'blue') => `${c} M8 1l6 2v4.5c0 3.5-2.4 6.2-6 7.5-3.6-1.3-6-4-6-7.5V3z`

/** Window / panel frame 14 x 12 with a title bar. */
export const windowFrame = (bar = 'blue') =>
  `paper-edge r 1.5 2.5 13 11 1; ${bar} M1 3.5A1.5 1.5 0 0 1 2.5 2h11A1.5 1.5 0 0 1 15 3.5V5H1z`

/** Padlock body with its keyhole; the shackle is drawn by the icon. */
export const lockBody = (c = 'amber') => `${c} r 3 7 10 8 1; mark r 7 9 2 4`

/** Modifier badges: lower right corner, centred on (12, 12), 6 x 6. */
export const badge = {
  plus: '#green M12 9v6M9 12h6',
  minus: '#red M9 12h6',
  cross: '-red/1.5 M9.5 9.5l5 5M14.5 9.5l-5 5',
  check: '-green/1.5 M9 12.5l2 2 4-4.5',
  down: '-blue/1.5 M12 9v5.5M9.5 12.5L12 15l2.5-2.5',
  out: '-blue/1.5 M9 12h5.5M12.5 9.5L15 12l-2.5 2.5',
  search: '-ink/1.5 c 11.5 11.5 2.25; -ink/1.5 M13.25 13.25L15 15',
  clock: 'paper-blue c 12 12 3.5; -blue M12 10.5V12l1 1',
}

/**
 * Large drawing of an icon that has no detail to gain at 32 px (a letterform, a
 * symbol, a plain arrow): the large button shows its 16 px master at 200 %,
 * which lands on the pixel grid. Written as `l: SAME`, so that the choice is stated.
 */
export const SAME = 'same'

// Computed arrows: the arc or the shaft and its head, placed by geometry (see arrows.mjs).
export { arcArrow, lineArrow } from './arrows.mjs'

/** Solid arrows (a 2 px shaft and a triangular head), for commands that move something. */
export const arrow = {
  right: (c = 'blue') => `${c} M2 7h7V4l5 4-5 4V9H2z`,
  left: (c = 'blue') => `${c} M14 7H7V4L2 8l5 4V9h7z`,
  up: (c = 'blue') => `${c} M7 14V7H4l4-5 4 5H9v7z`,
  down: (c = 'blue') => `${c} M7 2v7H4l4 5 4-5H9V2z`,
}

/** A rosette (seal) with `n` scallops, as path data. */
export function rosette(cx, cy, outer, inner, n) {
  const points = []
  for (let i = 0; i < n * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner
    const angle = (Math.PI * i) / n - Math.PI / 2
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)} ${(cy + radius * Math.sin(angle)).toFixed(2)}`)
  }
  return `M${points.join('L')}z`
}

/** A gear with `teeth` teeth and its hub hole, as path data (use an even-odd fill). */
export function gear(cx, cy, outer, root, hole, teeth) {
  const points = []
  const step = (Math.PI * 2) / teeth
  for (let i = 0; i < teeth; i += 1) {
    const a = i * step - Math.PI / 2
    for (const [radius, offset] of [[root, -0.3], [outer, -0.16], [outer, 0.16], [root, 0.3]]) {
      const angle = a + offset * step
      points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)} ${(cy + radius * Math.sin(angle)).toFixed(2)}`)
    }
  }
  return `M${points.join('L')}zM${cx} ${cy - hole}a${hole} ${hole} 0 1 0 0 ${hole * 2} ${hole} ${hole} 0 0 0 0-${hole * 2}z`
}
