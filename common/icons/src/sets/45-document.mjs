// Commands of the document editor that have their own object: paragraph
// geometry, page setup, table surgery. In a table, what is added is green,
// what is removed is red, what stays is drawn as plain cells.

import { sheet, sheetCut } from '../parts.mjs'

const CELLS_BELOW = 'paper-edge r 1.5 7.5 13 6; |edge M2 10.5h12M5.5 8v5M10.5 8v5'
const CELLS_ABOVE = 'paper-edge r 1.5 1.5 13 6; |edge M2 4.5h12M5.5 2v5M10.5 2v5'
const CELLS_RIGHT = 'paper-edge r 7.5 1.5 6 13; |edge M10.5 2v12M8 5.5h5M8 10.5h5'
const CELLS_LEFT = 'paper-edge r 1.5 1.5 6 13; |edge M4.5 2v12M2 5.5h5M2 10.5h5'

export default {
  family: 'document',
  title: 'Document: paragraph, page, table',
  icons: {
    'line-spacing': '-blue M3.5 2.5v11M1.5 4.5l2-2 2 2M1.5 11.5l2 2 2-2; |ink M8 3.5h7M8 7.5h7M8 11.5h7',
    'indent-first-line': '|ink M6 3.5h8M2 6.5h12M2 9.5h12M2 12.5h8; blue M1 1.5l3.5 2-3.5 2z',
    'indent-hanging': '|ink M2 3.5h12M6 6.5h8M6 9.5h8M6 12.5h5; blue M1 6l3.5 2-3.5 2z',
    'heading-numbering': 'blue M3 1h1v5H3zM2 2h1v1H2z; blue M6 6h1v5H6zM5 7h1v1H5z; blue M5 11h3v1H5zM7 12h1v1H7zM5 13h3v1H5zM5 14h1v1H5zM5 15h3v1H5z; |ink M6 3.5h9M9 8.5h6M10 13.5h5',
    'go-to': 'blue M1 7h6V4l5 4-5 4V9H1z; ink r 13 2 2 12',
    'drop-cap': 'blue! M1 9l3-8h2l3 8H7.3l-.6-1.8H3.3L2.7 9zM3.8 5.7h2.4L5 2.5z; |ink M11 2.5h4M11 5.5h4M11 8.5h4M1 11.5h14M1 14.5h9',
    'signature': '|ink M1 13.5h14; -ink M2 9l2 2M4 9l-2 2; -blue/1.5 M6.5 11c1-4.5 2.5-8 3.5-7s-1.5 5.5-.5 6.5 2-2 3-2 .5 1.5 2 1.5',
    'margins': { s: 'paper-edge r 2.5 1.5 11 13 1; |blue:1,1 M5.5 2v12M10.5 2v12M3 4.5h10M3 11.5h10', l: 'paper-edge/2 r 5 3 22 26 2; |blue:2,2 M10.5 4v24M21.5 4v24M6 9.5h20M6 22.5h20' },
    'page-width': 'paper-edge r 2.5 1.5 11 13 1; -blue M4.5 7.5h7M6 6L4.5 7.5 6 9M10 6l1.5 1.5L10 9',
    'file-edit': { s: `${sheetCut('blue')}; |sky M4.5 7.5h3M4.5 9.5h2; amber M12.5 8.5l2 2-3.5 3.5-2-2z; ink M9 12l2 2-2.8.8z`, l: 'paper-blue/2 M7 3h12l6 6v20H7z; #blue M19 3v6h6; sky r 11 13 10 1; sky r 11 16 10 1; sky r 11 19 5 1; cut-cut/4 M25.5 12.5l5 5L20 28l-6.5 1.5L15 23z; red M25.5 12.5l5 5-2 2-5-5z; amber M23.5 14.5l5 5L20 28l-5-5z; ink M15 23l5 5-6.5 1.5z' },
    'page-first': `${sheet('blue')}; blue r 5 6 6 3; |sky M5.5 11.5h5`,
    'word-count': '|ink M2 3.5h12M2 6.5h8; blue M2 9h1v5H2zM1 10h1v1H1z; blue M5 9h3v1H5zM7 10h1v1H7zM5 11h3v1H5zM5 12h1v1H5zM5 13h3v1H5z; blue M10 9h3v1h-3zM12 10h1v1h-1zM11 11h2v1h-2zM12 12h1v1h-1zM10 13h3v1h-3z',
    'text-to-table': '|ink M1 4.5h4M1 7.5h4M1 10.5h4; -blue M6 7.5h2.5M7.5 6.5l1 1-1 1; paper-blue r 10.5 3.5 4 8; |sky M11 7.5h3',
    'table-to-text': 'paper-blue r 1.5 3.5 4 8; |sky M2 7.5h3; -blue M7 7.5h2.5M8.5 6.5l1 1-1 1; |ink M11 4.5h4M11 7.5h4M11 10.5h4',
    'row-insert-above': `green r 1 2 14 4 1; #paper M8 2.5v3M6.5 4h3; ${CELLS_BELOW}`,
    'row-insert-below': `${CELLS_ABOVE}; green r 1 10 14 4 1; #paper M8 10.5v3M6.5 12h3`,
    'column-insert-left': `green r 2 1 4 14 1; #paper M4 6.5v3M2.5 8h3; ${CELLS_RIGHT}`,
    'column-insert-right': `${CELLS_LEFT}; green r 10 1 4 14 1; #paper M12 6.5v3M10.5 8h3`,
    'row-delete': 'paper-edge r 1.5 1.5 13 13; |edge M5.5 2v12M10.5 2v12; red r 1 6 14 4; -paper/1.5 M6.5 6.5l3 3M9.5 6.5l-3 3',
    'column-delete': 'paper-edge r 1.5 1.5 13 13; |edge M2 5.5h12M2 10.5h12; red r 6 1 4 14; -paper/1.5 M6.5 6.5l3 3M9.5 6.5l-3 3',
    'table-delete': 'paper-edge r 1.5 1.5 12 11 1; |edge M2 5.5h11M2 9.5h6M5.5 2v10M9.5 2v6; red c 12 12 3.5; -paper M10.5 10.5l3 3M13.5 10.5l-3 3',
    'split-cells': 'paper-blue r 1.5 2.5 13 10 1; |blue M7.5 3v9; -blue M6 7.5H3M4.5 6L3 7.5 4.5 9M9 7.5h3M10.5 6L12 7.5 10.5 9',
    'split-table': 'paper-blue r 1.5 1.5 13 5; blue r 2 2 12 2; |sky M5.5 4v2M10.5 4v2; paper-blue r 1.5 9.5 13 5; |sky M5.5 10v4M10.5 10v4',
    'distribute-rows': '-blue M2.5 2.5v11M1 4l1.5-1.5L4 4M1 12l1.5 1.5L4 12; paper-blue r 6.5 1.5 8 13; |sky M7 5.5h7M7 10.5h7',
    'distribute-columns': '-blue M2.5 2.5h11M4 1L2.5 2.5 4 4M12 1l1.5 1.5L12 4; paper-blue r 1.5 6.5 13 8; |sky M5.5 7v7M10.5 7v7',
    'autofit': 'paper-blue r 1.5 2.5 13 10 1; -blue M4 7.5h8M5.5 6L4 7.5 5.5 9M10.5 6L12 7.5 10.5 9',
  },
}
