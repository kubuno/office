// Files, storage and places. The sheet a command creates or opens is blue.

import { badge, folder, sheet, sheetCut, sheetLines } from '../parts.mjs'

const CLOUD = 'M4.5 13a3.5 3.5 0 0 1-.4-7 4.5 4.5 0 0 1 8.7 1A3 3 0 0 1 12 13z'

export default {
  family: 'file',
  title: 'Files, storage, places',
  icons: {
    'file-text': `${sheet('blue')}; ${sheetLines()}`,
    'file-add': { s: `${sheetCut('blue')}; ${badge.plus}`, l: 'paper-blue/2 M7 3h12l6 6v20H7z; #blue M19 3v6h6; sky r 11 14 10 2; sky r 11 18 6 2; paper r 17 17 15 15; green r 22 18 4 12; green r 18 22 12 4' },
    'file-check': `${sheetCut('blue')}; ${badge.check}`,
    'file-export': `${sheetCut('blue')}; ${badge.out}`,
    'file-download': `${sheetCut('blue')}; ${badge.down}`,
    'file-search': `${sheetCut('blue')}; ${badge.search}`,
    'file-code': `${sheet('blue')}; -sky M6.5 7.5l-1.5 2 1.5 2M9.5 7.5l1.5 2-1.5 2`,
    'file-spreadsheet': `${sheet('green')}; |green M5.5 7.5h5M5.5 9.5h5M5.5 11.5h5M7.5 7v5`,
    'file-font': `${sheet('blue')}; -blue/1.5 M5.5 12l2.5-5.5 2.5 5.5M6.5 10.5h3`,
    'files': 'paper-edge M1.5 3.5h5l3 3v8h-8z; paper-blue M5.5 1.5h5l3 3v8h-8z; -blue M10.5 1.5v3h3',
    'scroll': 'paper-edge M4.5 1.5h8v11a2 2 0 0 1-2 2h-8a2 2 0 0 0 2-2z; |sky M6.5 4.5h4M6.5 6.5h4M6.5 8.5h4',
    'receipt': 'paper-edge M3.5 1.5h9v13l-1.5-1-1.5 1-1.5-1-1.5 1-1.5-1-1.5 1z; |sky M5.5 4.5h5M5.5 6.5h5; |green M5.5 9.5h5',
    'folder-board': `${folder}; paper r 4 7 2 5; paper r 7 7 2 3; paper r 10 7 2 4`,
    'folder-remove': `${folder}; -mark/1.5 M6 7l4 4M10 7l-4 4`,
    'folder-tree': 'amber M1 2.5A1.5 1.5 0 0 1 2.5 1h1.7l1.3 1.5h3A1.5 1.5 0 0 1 10 4v2a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 1 6z; -edge M4.5 7.5v6h4.5M4.5 9.5H9; sky r 9 8 6 3 1; sky r 9 12 6 3 1',
    'hard-drive': 'paper-edge M3.5 2.5h9l2 6.5h-13z; text r 1 9 14 5 1; green r 11 11 2 1; paper r 3 11 5 1',
    'server': 'text r 1 2 14 5 1; text r 1 9 14 5 1; green r 3 4 2 1; green r 3 11 2 1; paper r 9 4 4 1; paper r 9 11 4 1',
    'cloud': `sky-blue ${CLOUD}`,
    'cloud-off': `-ink ${CLOUD}; -red/1.5 M2.5 2.5l11 11`,
    'home': 'blue M8 1.5L1 8h2v6.5h3.5v-4h3v4H13V8h2z',
    'mail': 'paper-blue r 1.5 3.5 13 9 1; -blue M2 4.5l6 4.5 6-4.5',
    'map': 'green M1.5 3.5l4-1.5v10.5l-4 1.5z; sky M5.5 2l5 2v10.5l-5-2z; green M10.5 4l4-1.5V13l-4 1.5z',
    'book': { s: 'blue M3 3a2 2 0 0 1 2-2h8v14H5a2 2 0 0 1-2-2z; paper M5 12h8v2H5a1 1 0 0 1 0-2z; red M8 1h3v6L9.5 5.8 8 7z', l: 'blue r 6 3 20 26 2; paper r 9 23 17 4; sky r 11 8 10 2; red M19 3h4v9l-2-2-2 2z' },
    'book-open': 'paper-blue M8 3.5C6.5 2.5 4 2.5 1.5 3v9.5c2.5-.5 5-.5 6.5.5 1.5-1 4-1 6.5-.5V3C12 2.5 9.5 2.5 8 3.5z; #blue M8 4v9',
  },
}
