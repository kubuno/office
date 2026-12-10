// Things inserted in a document: pages, tables, pictures, references, notes.
// Most of them have a 24 px master: they are the large buttons of the Insert tab.

import { badge, calendarCut, sheet } from '../parts.mjs'

// The 24 px sheet of paper (folded corner), the context of several large icons.
const SHEET_24 = 'paper-edge M5 3h9l5 5v13H5z; -edge M14 3v5h5'
const TABLE_HEAD = 'blue M1 3.5A1.5 1.5 0 0 1 2.5 2h11A1.5 1.5 0 0 1 15 3.5V6H1z'

export default {
  family: 'insert',
  title: 'Insert: pages, tables, pictures, references',
  icons: {
    'cover-page': {
      s: 'blue r 3 1 10 14 1; paper r 5 3 6 3; |sky M5 8.5h6M5 10.5h6M5 12.5h4',
      l: 'blue r 5 3 14 18 1.5; paper r 7 5.5 10 4 .7; sky r 7 12 10 1.4 .7; sky r 7 15 10 1.4 .7; sky r 7 18 6 1.4 .7',
    },
    'page-break': {
      s: `${sheet()}; paper r 1 7 14 3; |red:2,1 M1 8.5h14`,
      l: `${SHEET_24}; paper r 3 10.5 18 3; |red/1.6:2.4,1.8 M4 12h16`,
    },
    'section-break': 'paper-edge r 2.5 1.5 11 5; paper-edge r 2.5 10.5 11 4; |blue:2,1 M1 8.5h14',
    'table': {
      s: `paper-blue r 1.5 2.5 13 11 1; ${TABLE_HEAD}; |sky M5.5 6v7.5M10.5 6v7.5M2 9.5h12`,
      l: 'paper-blue/1.3 r 3.5 4.5 17 15 1.4; blue M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5H3z; -sky/1.1 M9 8.5V19.5M15 8.5V19.5M3.5 14H20.5',
    },
    'table-properties': `paper-blue r 1.5 2.5 13 11 1; ${TABLE_HEAD}; |sky M5.5 6v7.5M2 8.5h12M2 10.5h12`,
    'merge-cells': 'paper-blue r 1.5 2.5 13 10 1; -blue M3.5 7.5h3M5 6l1.5 1.5L5 9M12.5 7.5h-3M11 6L9.5 7.5 11 9',
    'grid-2': 'paper-blue r 1.5 1.5 12 12 1; |sky M7.5 2v11M2 7.5h11',
    'grid-3': 'paper-blue r 1.5 1.5 13 13 1; |sky M5.5 2v12M10.5 2v12M2 5.5h12M2 10.5h12',
    'columns': 'paper-blue r 1.5 2.5 13 11 1; |sky M5.5 3v10M10.5 3v10',
    'rows': 'paper-blue r 1.5 2.5 13 11 1; |sky M2 6.5h12M2 9.5h12',
    'image': {
      s: 'paper-edge r 1.5 2.5 13 11 1; amber c 5 6 1.5; green M2 13l3.5-4.5L9 13z; sky M6.5 13L10.5 8l3.5 5z',
      l: 'paper-edge/1.1 r 3 4.5 18 15 1.6; amber c 8 9 1.9; green M4 18L9.5 12 13 15.5 16 12.5 20 18z; sky M12.5 18L16 12.5 20 18z',
    },
    'image-off': 'paper-edge r 1.5 2.5 13 11 1; rule c 5 6 1.5; rule M2 13l3.5-4.5L9 13z; rule M6.5 13L10.5 8l3.5 5z; -red/1.5 M2.5 2.5l11 11',
    'image-add': `paper-edge r 1.5 1.5 9 8 1; amber c 4 4 1; green M2 9l3-3.5 3.5 3.5z; ${badge.plus}`,
    'shapes': {
      s: 'sky r 1 8 7 7 1; red c 11 5 4; amber M9 9h6.5l-3.25 6z',
      l: 'sky r 3.5 12.5 8 8 1.2; red c 16.5 7.5 4; amber M13 12.5L20.5 12.5L16.75 20z',
    },
    'text-box': {
      s: 'paper r 2 4 12 8; |blue:2,1 r 1.5 3.5 13 9; text r 5 6 6 1; text r 7 6 2 5',
      l: 'paper r 3.5 6 17 12 1.2; |blue/1.3:2.6,1.8 r 3.5 6 17 12 1.2; -text/1.5 M8 10H16M12 10V15',
    },
    'smart-art': {
      s: 'blue r 5 1 5 4 1; green r 1 11 5 4 1; amber r 9 11 5 4 1; |ink M7.5 5v3.5M3.5 11V8.5h8V11',
      l: 'blue r 9 3.5 6 5 1; green r 3 15 6 5 1; amber r 15 15 6 5 1; |ink/1.2 M12 8.5V11.5M6 15V11.5H18V15',
    },
    'header': {
      s: 'paper-edge r 2.5 1.5 11 13 1; blue r 3 2 10 3; |rule M5 8.5h6M5 10.5h6M5 12.5h4',
      l: 'paper-edge/1.1 r 4 3.5 16 17 1.4; blue M4 5a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 5v3H4z; -rule/1.2 M7 12H17M7 15H17M7 18H13',
    },
    'footer': {
      s: 'paper-edge r 2.5 1.5 11 13 1; blue r 3 11 10 3; |rule M5 3.5h6M5 5.5h6M5 7.5h4',
      l: 'paper-edge/1.1 r 4 3.5 16 17 1.4; blue M4 16h16v3a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z; -rule/1.2 M7 6H17M7 9H17M7 12H13',
    },
    'page-number': {
      s: `${sheet()}; |rule M5.5 6.5h5M5.5 8.5h3; blue r 8 9 7 7 1; paper r 11 10 2 5; paper r 10 11 1 1`,
      l: `${SHEET_24}; -rule/1.1 M8 12H16M8 15H12; blue r 13.5 14.5 7 7 1; -paper/1.2 M16 17l1.3-.9v3.8`,
    },
    'table-of-contents': {
      s: 'paper-edge r 1.5 1.5 13 13 1; blue r 3 3 3 3; green r 3 7 3 3; amber r 3 11 3 3; |text M7.5 4.5h5M7.5 8.5h5M7.5 12.5h3',
      l: 'paper-edge/1.1 r 4 4 16 16 1.6; blue c 7.5 8 1; green c 7.5 12 1; amber c 7.5 16 1; -text/1.3 M10 8H17M10 12H17M10 16H14.5',
    },
    'symbol': {
      s: 'blue r 1 1 14 14 2; -paper/1.5 M4.5 12H7v-1.3a3.5 3.5 0 1 1 2 0V12h2.5',
      l: 'blue r 3.5 3.5 17 17 2; -paper/1.8 M7.5 17h3v-1.7a5 5 0 1 1 3 0V17h3',
    },
    'equation': {
      s: 'paper-blue r 1.5 1.5 13 13 2; -blue/1.5 M4.5 6h7M6.5 6v5.5M9.8 6v4.5a1 1 0 0 0 1.7.7',
      l: 'paper-blue/1.3 r 3.5 3.5 17 17 2; -blue/1.6 M7.5 9.5h9.5M10 9.5V17M14.2 9.5v6a1.3 1.3 0 0 0 2.3 1',
    },
    'calendar-clock': {
      s: `${calendarCut()}; ${badge.clock}`,
      l: 'paper-edge/1.1 r 3.5 5 17 15 1.8; red M3.5 6.8A1.8 1.8 0 0 1 5.3 5h13.4a1.8 1.8 0 0 1 1.8 1.8V9h-17z; -red/1.6 M7.5 3.5V6.5M16.5 3.5V6.5; paper-blue/1.2 c 12 14.5 3.6; -blue/1.2 M12 12.7V14.5L13.4 15.4',
    },
    'caption': {
      s: 'paper-edge r 1.5 1.5 13 8 1; green M2 9l3.5-4L9 9z; amber c 11 4.5 1.5; blue r 2 11 12 3 1; |paper M4 12.5h8',
      l: 'paper-edge/1.1 r 3.5 4 17 10 1.4; green M6 7L9 10.5L12 8L18 13.5H6z; amber c 8 7 1.2; blue r 4.5 16.5 15 3.6 1; -paper/1.1 M6.5 18.3H17.5',
    },
    'footnote': {
      s: `${sheet()}; |rule M5.5 6.5h5M5.5 8.5h5; |edge M5 10.5h4; blue r 6 11 1 3; blue r 5 12 1 1; |sky M8.5 12.5h3`,
      l: `${SHEET_24}; -rule/1.2 M8 9.5H16M8 12H16; |edge M7.5 14.5H16.5; -blue/1.2 M8 16.8l1.2-.8v3.5; -sky/1.1 M11.5 18H16`,
    },
    'endnote': {
      s: `${sheet()}; |rule M5.5 6.5h5M5.5 8.5h5; green r 5 10 2 1; green r 5 12 2 2; |sky M8.5 12.5h3`,
      l: `${SHEET_24}; -rule/1.2 M8 9.5H16M8 12H16M8 14.5H16; green r 8 16.2 1.5 1.2; green r 8 18 1.5 2; -sky/1.1 M11.5 18.5H16`,
    },
    'link': {
      s: '-blue/1.5 M7 9.2a2.8 2.8 0 0 0 4 0l2.5-2.5a2.8 2.8 0 0 0-4-4L8.8 3.4; -sky/1.5 M9 6.8a2.8 2.8 0 0 0-4 0L2.5 9.3a2.8 2.8 0 0 0 4 4l.7-.7',
      l: '-blue/1.7 M10 14a3 3 0 0 1 0-4l2.5-2.5a3 3 0 0 1 4.2 4.2L15 13.5; -sky/1.7 M14 10a3 3 0 0 1 0 4l-2.5 2.5a3 3 0 0 1-4.2-4.2L9 10.5',
    },
    'unlink': '-ink/1.5 M7 9.2a2.8 2.8 0 0 0 4 0l2.5-2.5a2.8 2.8 0 0 0-4-4L8.8 3.4; -ink/1.5 M9 6.8a2.8 2.8 0 0 0-4 0L2.5 9.3a2.8 2.8 0 0 0 4 4l.7-.7; -red/1.5 M2.5 2.5l11 11',
    'comment': {
      s: 'purple M2 2h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H8l-3.5 3.5V11H2a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z; |paper M4 5.5h8M4 7.5h5',
      l: 'purple M4 5.5h16v10h-9l-4 4v-4h-3z; -paper/1.3 M8 9.5H16M8 12.5H13',
    },
    'comment-add': `purple M2 1h9a1 1 0 0 1 1 1v6H8v2H5.5L3 12.5V10H2a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1z; ${badge.plus}`,
    'horizontal-rule': {
      s: '|edge M2 3.5h12M2 12.5h12; #blue M1 8h14',
      l: '-edge/1.2 M5 7H19M5 17H19; -blue/2 M4 12H20',
    },
    'code-block': {
      s: 'paper-edge r 1.5 2.5 13 11 1; text M1 3.5A1.5 1.5 0 0 1 2.5 2h11A1.5 1.5 0 0 1 15 3.5V5H1z; -blue M5.5 7.5l-2 2 2 2M10.5 7.5l2 2-2 2; -blue M8.8 7.2l-1.6 4.6',
      l: 'paper-edge/1.1 r 3.5 5 17 14 1.6; text M3.5 6.6A1.6 1.6 0 0 1 5.1 5h13.8a1.6 1.6 0 0 1 1.6 1.6V8h-17z; -blue/1.4 M9 12L7 14L9 16M15 12L17 14L15 16M13 11.5L11 16.5',
    },
  },
}
