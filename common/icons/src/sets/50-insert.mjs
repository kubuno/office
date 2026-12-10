// Things inserted in a document: pages, tables, pictures, references, notes.
// Most of them have a 24 px master: they are the large buttons of the Insert tab.

import { SAME, badge, calendarCut, lineArrow, sheet } from '../parts.mjs'

// The 24 px sheet of paper (folded corner), the context of several large icons.
const SHEET_24 = 'paper-edge M5 3h9l5 5v13H5z; -edge M14 3v5h5'
const TABLE_HEAD = 'blue M1 3.5A1.5 1.5 0 0 1 2.5 2h11A1.5 1.5 0 0 1 15 3.5V6H1z'

export default {
  family: 'insert',
  title: 'Insert: pages, tables, pictures, references',
  icons: {
    'cover-page': 'blue r 3 1 10 14 1; paper r 5 3 6 3; |sky M5 8.5h6M5 10.5h6M5 12.5h4',
    'page-break': `${sheet()}; paper r 1 7 14 3; |red:2,1 M1 8.5h14`,
    'section-break': 'paper-edge r 2.5 1.5 11 5; paper-edge r 2.5 10.5 11 4; |blue:2,1 M1 8.5h14',
    'table': { s: `paper-blue r 1.5 2.5 13 11 1; ${TABLE_HEAD}; |sky M5.5 6v7.5M10.5 6v7.5M2 9.5h12`, l: 'paper-blue/2 r 3 5 26 22 2; blue r 3 5 26 6; sky r 4 15 24 2; sky r 4 21 24 2; sky r 11 11 2 15; sky r 19 11 2 15' },
    'table-properties': `paper-blue r 1.5 2.5 13 11 1; ${TABLE_HEAD}; |sky M5.5 6v7.5M2 8.5h12M2 10.5h12`,
    'merge-cells': { s: 'paper-blue r 1.5 2.5 13 10 1; -blue M3.5 7.5h3M5 6l1.5 1.5L5 9M12.5 7.5h-3M11 6L9.5 7.5 11 9', l: `paper-blue/2 r 3 5 26 22 2; ${lineArrow(6, 16, 14, 16, { width: 2, length: 4, half: 3 })}; ${lineArrow(26, 16, 18, 16, { width: 2, length: 4, half: 3 })}` },
    'grid-2': { s: 'paper-blue r 1.5 1.5 12 12 1; |sky M7.5 2v11M2 7.5h11', l: SAME },
    'grid-3': { s: 'paper-blue r 1.5 1.5 13 13 1; |sky M5.5 2v12M10.5 2v12M2 5.5h12M2 10.5h12', l: SAME },
    'rows': 'paper-blue r 1.5 2.5 13 11 1; |sky M2 6.5h12M2 9.5h12',
    'image': { s: 'paper-edge r 1.5 2.5 13 11 1; amber c 5 6 1.5; green M2 13l3.5-4.5L9 13z; sky M6.5 13L10.5 8l3.5 5z', l: 'paper-edge/2 r 3 5 26 22 2; amber c 11 12 3; sky M14 25l7-8 7 8z; green M5 25l7-9 7 9z' },
    'image-off': 'paper-edge r 1.5 2.5 13 11 1; rule c 5 6 1.5; rule M2 13l3.5-4.5L9 13z; rule M6.5 13L10.5 8l3.5 5z; -red/1.5 M2.5 2.5l11 11',
    'image-add': { s: `paper-edge r 1.5 1.5 9 8 1; amber c 4 4 1; green M2 9l3-3.5 3.5 3.5z; ${badge.plus}`, l: 'paper-edge/2 r 3 5 22 18 2; amber c 19 11 2; green M5 21l6-7 5 6 2-2 5 3z; paper r 17 17 15 15; green r 22 18 4 12; green r 18 22 12 4' },
    'shapes': { s: 'sky r 1 8 7 7 1; red c 11 5 4; amber M9 9h6.5l-3.25 6z', l: SAME },
    'text-box': 'paper r 2 4 12 8; |blue:2,1 r 1.5 3.5 13 9; text r 5 6 6 1; text r 7 6 2 5',
    'header': 'paper-edge r 2.5 1.5 11 13 1; blue r 3 2 10 3; |rule M5 8.5h6M5 10.5h6M5 12.5h4',
    'footer': 'paper-edge r 2.5 1.5 11 13 1; blue r 3 11 10 3; |rule M5 3.5h6M5 5.5h6M5 7.5h4',
    'page-number': `${sheet()}; |rule M5.5 6.5h5M5.5 8.5h3; blue r 8 9 7 7 1; paper r 11 10 2 5; paper r 10 11 1 1`,
    'table-of-contents': { s: 'paper-edge r 1.5 1.5 13 13 1; blue r 3 3 3 3; green r 3 7 3 3; amber r 3 11 3 3; |text M7.5 4.5h5M7.5 8.5h5M7.5 12.5h3', l: 'paper-edge/2 r 5 3 22 26 2; blue r 9 8 4 4; text r 15 9 8 2; green r 9 14 4 4; text r 15 15 8 2; amber r 9 20 4 4; text r 15 21 6 2' },
    'symbol': 'blue r 1 1 14 14 2; -paper/1.5 M4.5 12H7v-1.3a3.5 3.5 0 1 1 2 0V12h2.5',
    'calendar-clock': `${calendarCut()}; ${badge.clock}`,
    'caption': 'paper-edge r 1.5 1.5 13 8 1; green M2 9l3.5-4L9 9z; amber c 11 4.5 1.5; blue r 2 11 12 3 1; |paper M4 12.5h8',
    'footnote': `${sheet()}; |rule M5.5 6.5h5M5.5 8.5h5; |edge M5 10.5h4; blue r 6 11 1 3; blue r 5 12 1 1; |sky M8.5 12.5h3`,
    'endnote': `${sheet()}; |rule M5.5 6.5h5M5.5 8.5h5; green r 5 10 2 1; green r 5 12 2 2; |sky M8.5 12.5h3`,
    'link': { s: '-blue/1.5 M7 9.2a2.8 2.8 0 0 0 4 0l2.5-2.5a2.8 2.8 0 0 0-4-4L8.8 3.4; -sky/1.5 M9 6.8a2.8 2.8 0 0 0-4 0L2.5 9.3a2.8 2.8 0 0 0 4 4l.7-.7', l: SAME },
    'unlink': '-ink/1.5 M7 9.2a2.8 2.8 0 0 0 4 0l2.5-2.5a2.8 2.8 0 0 0-4-4L8.8 3.4; -ink/1.5 M9 6.8a2.8 2.8 0 0 0-4 0L2.5 9.3a2.8 2.8 0 0 0 4 4l.7-.7; -red/1.5 M2.5 2.5l11 11',
    'comment': { s: 'purple M2 2h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H8l-3.5 3.5V11H2a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z; |paper M4 5.5h8M4 7.5h5', l: 'purple M5 4h22a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H14l-6 6v-6H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z; paper r 8 9 16 2; paper r 8 14 10 2' },
    'comment-add': `purple M2 1h9a1 1 0 0 1 1 1v6H8v2H5.5L3 12.5V10H2a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1z; ${badge.plus}`,
    'horizontal-rule': '|edge M2 3.5h12M2 12.5h12; #blue M1 8h14',
    'code-block': 'paper-edge r 1.5 2.5 13 11 1; text M1 3.5A1.5 1.5 0 0 1 2.5 2h11A1.5 1.5 0 0 1 15 3.5V5H1z; -blue M5.5 7.5l-2 2 2 2M10.5 7.5l2 2-2 2; -blue M8.8 7.2l-1.6 4.6',
  },
}
