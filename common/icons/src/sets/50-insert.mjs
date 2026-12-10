// Things inserted in a document: pages, tables, pictures, references, notes.
// Most of them have a 24 px master: they are the large buttons of the Insert tab.

import { badge, calendarCut, lineArrow, sheet } from '../parts.mjs'

// The 24 px sheet of paper (folded corner), the context of several large icons.
const SHEET_24 = 'paper-edge M5 3h9l5 5v13H5z; -edge M14 3v5h5'
const TABLE_HEAD = 'blue M1 3.5A1.5 1.5 0 0 1 2.5 2h11A1.5 1.5 0 0 1 15 3.5V6H1z'

export default {
  family: 'insert',
  title: 'Insert: pages, tables, pictures, references',
  icons: {
    'cover-page': 'blue r 3 1 10 14 1; paper r 5 3 6 3; |sky M5 8.5h6M5 10.5h6M5 12.5h4',
    'page-break': `${sheet()}; cut r 1 7 14 3; |red:2,1 M1 8.5h14`,
    'section-break': 'paper-edge r 2.5 1.5 11 5; paper-edge r 2.5 10.5 11 4; |blue:2,1 M1 8.5h14',
    'table': { s: `paper-blue r 1.5 2.5 13 11 1; ${TABLE_HEAD}; |sky M5.5 6v7.5M10.5 6v7.5M2 9.5h12`, l: 'paper-blue/2 r 3 4 26 24 2; blue M5 3h22a3 3 0 0 1 3 3v5H2V6a3 3 0 0 1 3-3z; sky r 4 16 24 1; sky r 4 22 24 1; sky r 11 11 1 17; sky r 20 11 1 17' },
    'table-properties': `paper-blue r 1.5 2.5 13 11 1; ${TABLE_HEAD}; |sky M5.5 6v7.5M2 8.5h12M2 10.5h12`,
    'merge-cells': { s: 'paper-blue r 1.5 2.5 13 10 1; -blue M3.5 7.5h3M5 6l1.5 1.5L5 9M12.5 7.5h-3M11 6L9.5 7.5 11 9', l: `paper-blue/2 r 3 5 26 22 2; sky r 4 11 24 1; sky r 4 20 24 1; sky r 11 6 1 5; sky r 20 6 1 5; sky r 11 21 1 5; sky r 20 21 1 5; ${lineArrow(6, 16, 15, 16, { width: 2, length: 4, half: 3.5 })}; ${lineArrow(26, 16, 17, 16, { width: 2, length: 4, half: 3.5 })}` },
    'grid-2': { s: 'paper-blue r 1.5 1.5 12 12 1; |sky M7.5 2v11M2 7.5h11', l: 'paper-blue/2 r 3 3 26 26 2; sky r 15 4 2 24; sky r 4 15 24 2' },
    'grid-3': { s: 'paper-blue r 1.5 1.5 13 13 1; |sky M5.5 2v12M10.5 2v12M2 5.5h12M2 10.5h12', l: 'paper-blue/2 r 3 3 26 26 2; sky r 11 4 1 24; sky r 20 4 1 24; sky r 4 11 24 1; sky r 4 20 24 1' },
    'rows': 'paper-blue r 1.5 2.5 13 11 1; |sky M2 6.5h12M2 9.5h12',
    'image': { s: 'paper-edge r 1.5 2.5 13 11 1; amber c 5 6 1.5; green M2 13l3.5-4.5L9 13z; sky M6.5 13L10.5 8l3.5 5z', l: 'paper-edge/2 r 3 5 26 22 2; amber c 10 12 3; green M4 26l8-10 8 10z; paper M12 16l2.4 3-2.4 1.6-2.4-1.6z; sky M15 26l7-8 6 7v1z' },
    'image-off': 'paper-edge r 1.5 2.5 13 11 1; rule c 5 6 1.5; rule M2 13l3.5-4.5L9 13z; rule M6.5 13L10.5 8l3.5 5z; -red/1.5 M2.5 2.5l11 11',
    'image-add': { s: `paper-edge r 1.5 1.5 9 8 1; amber c 4 4 1; green M2 9l3-3.5 3.5 3.5z; ${badge.plus}`, l: 'paper-edge/2 r 3 4 22 18 2; amber c 9 10 2; green M4 21l6-7 6 7z; sky M12 21l6-6 6 5v1z; cut r 21 17 7 15; cut r 17 21 15 7; green r 23 19 3 11; green r 19 23 11 3' },
    'shapes': { s: 'sky r 1 8 7 7 1; red c 11 5 4; amber M9 9h6.5l-3.25 6z', l: 'sky r 2 16 14 14 2; red c 22 10 8; amber M18 18h13l-6.5 12z' },
    'text-box': { s: 'paper r 2 4 12 8; |blue:2,1 r 1.5 3.5 13 9; text r 5 6 6 1; text r 7 6 2 5', l: 'paper-blue/2 r 4 7 24 18 1; text r 9 11 10 2; text r 13 13 2 8; sky r 21 15 4 1; sky r 21 18 4 1; sky r 21 21 4 1' },
    'header': { s: 'paper-edge r 2.5 1.5 11 13 1; blue r 3 2 10 3; |rule M5 8.5h6M5 10.5h6M5 12.5h4', l: 'paper-edge/2 r 5 3 22 26 2; blue r 6 4 20 6; rule r 10 14 12 1; rule r 10 18 12 1; rule r 10 22 12 1; rule r 10 26 8 1' },
    'footer': 'paper-edge r 2.5 1.5 11 13 1; blue r 3 11 10 3; |rule M5 3.5h6M5 5.5h6M5 7.5h4',
    'page-number': `${sheet()}; |rule M5.5 6.5h5M5.5 8.5h3; blue r 8 9 7 7 1; paper r 11 10 2 5; paper r 10 11 1 1`,
    'table-of-contents': { s: 'paper-edge r 1.5 1.5 13 13 1; blue r 3 3 3 3; green r 3 7 3 3; amber r 3 11 3 3; |text M7.5 4.5h5M7.5 8.5h5M7.5 12.5h3', l: 'paper-edge/2 r 5 3 22 26 2; blue r 9 8 3 3; text r 14 9 9 1; green r 9 13 3 3; text r 14 14 9 1; amber r 9 18 3 3; text r 14 19 7 1; sky r 9 23 3 3; text r 14 24 9 1' },
    'symbol': 'blue r 1 1 14 14 2; -paper/1.5 M4.5 12H7v-1.3a3.5 3.5 0 1 1 2 0V12h2.5',
    'calendar-clock': `${calendarCut()}; ${badge.clock}`,
    'caption': { s: 'paper-edge r 1.5 1.5 13 8 1; green M2 9l3.5-4L9 9z; amber c 11 4.5 1.5; blue r 2 11 12 3 1; |paper M4 12.5h8', l: 'paper-edge/2 r 3 3 26 16 2; green M4 18l7-8 7 8z; amber c 22 9 3; blue r 4 22 24 7 2; paper r 8 25 16 1' },
    'footnote': { s: `${sheet()}; |rule M5.5 6.5h5M5.5 8.5h5; |edge M5 10.5h4; blue r 6 11 1 3; blue r 5 12 1 1; |sky M8.5 12.5h3`, l: 'paper-edge/2 r 5 3 22 26 2; rule r 9 8 14 1; rule r 9 12 14 1; rule r 9 16 10 1; edge r 9 20 8 1; blue r 10 22 2 5; blue r 9 23 1 1; sky r 14 23 9 1; sky r 14 25 6 1' },
    'endnote': `${sheet()}; |rule M5.5 6.5h5M5.5 8.5h5; green r 5 10 2 1; green r 5 12 2 2; |sky M8.5 12.5h3`,
    'link': { s: '-blue/1.5 M7 9.2a2.8 2.8 0 0 0 4 0l2.5-2.5a2.8 2.8 0 0 0-4-4L8.8 3.4; -sky/1.5 M9 6.8a2.8 2.8 0 0 0-4 0L2.5 9.3a2.8 2.8 0 0 0 4 4l.7-.7', l: '-blue/2 M14 18.4a5.6 5.6 0 0 0 8 0l5-5a5.6 5.6 0 0 0-8-8L17.6 6.8; -sky/2 M18 13.6a5.6 5.6 0 0 0-8 0L5 18.6a5.6 5.6 0 0 0 8 8l1.4-1.4' },
    'unlink': '-ink/1.5 M7 9.2a2.8 2.8 0 0 0 4 0l2.5-2.5a2.8 2.8 0 0 0-4-4L8.8 3.4; -ink/1.5 M9 6.8a2.8 2.8 0 0 0-4 0L2.5 9.3a2.8 2.8 0 0 0 4 4l.7-.7; -red/1.5 M2.5 2.5l11 11',
    'comment': { s: 'purple M2 2h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H8l-3.5 3.5V11H2a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z; |paper M4 5.5h8M4 7.5h5', l: 'purple M5 4h22a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H14l-6 6v-6H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z; paper r 8 8 16 2; paper r 8 12 16 2; paper r 8 16 10 2' },
    'comment-add': `purple M2 1h9a1 1 0 0 1 1 1v6H8v2H5.5L3 12.5V10H2a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1z; ${badge.plus}`,
    'horizontal-rule': '|edge M2 3.5h12M2 12.5h12; #blue M1 8h14',
    'code-block': 'paper-edge r 1.5 2.5 13 11 1; text M1 3.5A1.5 1.5 0 0 1 2.5 2h11A1.5 1.5 0 0 1 15 3.5V5H1z; -blue M5.5 7.5l-2 2 2 2M10.5 7.5l2 2-2 2; -blue M8.8 7.2l-1.6 4.6',
  },
}
