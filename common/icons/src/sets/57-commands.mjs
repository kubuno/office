// Commands of the editors that have their own object: references of a
// document, cells of a sheet, slides and their guides, strokes and connectors
// of a drawing. Same rules as everywhere: the subject is blue, what is added is
// green, what is removed is red, the context is grey.

import { arcArrow, lineArrow, sheet } from '../parts.mjs'

const PLUS = 'cut r 10 8 4 8; cut r 8 10 8 4; #green M12 9v6M9 12h6'
const MINUS = 'cut r 8 10 8 4; #red M9 12h6'
const OUT = '-cut/3.5 M9.25 12.25h5M12.25 10.25l2 2-2 2; -blue/1.5 M9.25 12.25h5M12.25 10.25l2 2-2 2'
const GRID = 'paper-edge r 1.5 1.5 13 13; |edge M5.5 2v12M10.5 2v12M2 5.5h12M2 10.5h12'
const SLIDE = 'paper-edge r 1.5 3.5 13 9 1'

export default {
  family: 'command',
  title: 'Commands: references, cells, slides, strokes',
  icons: {
    // Document
    'link-previous': 'paper-edge r 1.5 1.5 6 13 1; paper-blue r 8.5 1.5 6 13 1; -blue M11 7.5H4.5M6.5 5.5l-2 2 2 2',
    'page-one': 'paper-blue r 3.5 1.5 9 13 1; |sky M6 5.5h4M6 8.5h4M6 11.5h2',
    'page-count': 'paper-edge r 5.5 1.5 9 11 1; paper-blue r 1.5 4.5 9 10 1; blue M5 7h2v5H6V8H5z',
    'track-changes': { s: `${sheet('edge')}; purple r 1 6 1 6; |text M5.5 6.5h5M5.5 11.5h3; |red M5.5 9.5h5`, l: 'paper-edge/2 M9 3h12l6 6v20H9z; #edge M21 3v6h6; purple r 3 11 2 15; text r 13 13 10 1; red r 13 17 10 2; text r 13 22 10 1; sky r 13 25 6 1' },
    'table-of-figures': 'paper-blue r 1.5 2.5 5 4; |ink M8 3.5h7M8 5.5h5; paper-blue r 1.5 9.5 5 4; |ink M8 10.5h7M8 12.5h5',
    'index': { s: '|ink M1 3.5h5M1 7.5h7M1 11.5h4; |rule:1,1 M7 3.5h5M9 7.5h3M6 11.5h6; blue r 13 3 2 1; blue r 13 7 2 1; blue r 13 11 2 1', l: 'ink r 3 7 10 2; ink r 3 15 14 2; ink r 3 23 8 2; |rule:2,2 M15 8.5h8M19 16.5h4M13 24.5h10; blue r 25 6 4 4; blue r 25 14 4 4; blue r 25 22 4 4' },
    'cross-reference': '|ink M2 2.5h12M2 5.5h5; paper-blue r 1.5 9.5 6 4; -blue M12.5 5.5v6H9M10.5 10l-1.5 1.5 1.5 1.5',

    // Cells
    'paste-special': 'amber r 2 2 9 12 1; ink r 5 1 3 2 0.5; paper-blue r 6.5 6.5 8 8 1; -blue M10.5 8.5v4M8.8 9.5l3.4 2M12.2 9.5l-3.4 2',
    'cells-insert': `${GRID}; green r 5 5 6 6; #paper M8 6.5v3M6.5 8h3`,
    'cells-delete': `${GRID}; red r 5 5 6 6; -paper/1.5 M6.5 6.5l3 3M9.5 6.5l-3 3`,
    'group-rows': '-blue M4.5 2.5h-3v11h3; paper-edge r 6.5 1.5 8 13; |edge M7 5.5h7M7 10.5h7',
    'group-columns': '-blue M2.5 4.5v-3h11v3; paper-edge r 1.5 6.5 13 8; |edge M5.5 7v7M10.5 7v7',
    'group-expand': 'paper-blue r 2.5 2.5 11 11 1; #blue M8 5v6M5 8h6',
    'group-collapse': 'paper-blue r 2.5 2.5 11 11 1; #blue M5 8h6',
    'column-width': 'paper-blue r 5.5 1.5 5 13; |sky M6 4.5h4; -blue M4 7.5H1.5M3 6L1.5 7.5 3 9M12 7.5h2.5M13 6l1.5 1.5L13 9',
    'chip': 'paper-blue r 1.5 4.5 13 7 3.5; purple c 5 8 2; |sky M8.5 7.5h4',
    'comment-remove': 'purple M2 2h12a1 1 0 0 1 1 1v4H8v4H5.5L3 13.5V11H2a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z; #red M9 12h6',
    'borders': '|blue r 1.5 1.5 13 13; |edge:1,1 M7.5 3v10M3 7.5h10',

    // Slides
    'slide-add': `paper-blue r 1.5 2.5 12 9 1; |sky M4 5.5h7M4 7.5h4; ${PLUS}`,
    'slide-number': 'paper-blue r 1.5 3.5 13 9 1; |rule M4 6.5h6; blue r 10 9 3 2',
    'slide-background': 'sky M2 4h12L2 12z; |blue r 1.5 3.5 13 9 1',
    'guides': `${SLIDE}; |sky:2,1 M8.5 1v14M1 8.5h14`,
    'guide-vertical': `${SLIDE}; |sky M8.5 1v14`,
    'guide-horizontal': `${SLIDE}; |sky M1 8.5h14`,
    'guides-clear': `${SLIDE}; |sky:2,1 M6.5 1v14M1 6.5h14; ${MINUS}`,
    'transition': 'sky-blue r 6.5 3.5 8 9 1; |blue M1 5.5h4M2 8.5h3M1 11.5h4',
    'animation': 'amber M10 2l1.5 3.5 3.5.4-2.6 2.5.7 3.6-3.1-1.8-3.1 1.8.7-3.6L5 5.9l3.5-.4z; |blue M1 6.5h3M1 9.5h4M2 12.5h4',
    'apply-all': 'paper-edge r 5.5 1.5 9 6 1; paper-edge r 3.5 3.5 9 6 1; paper-blue r 1.5 5.5 9 6 1; -green/1.5 M9 12.5l2 2 3.5-4',
    'title-box': 'paper r 2 4 12 8; |blue:2,1 r 1.5 3.5 13 9; text r 4 6 8 2; |rule M4 10.5h5',
    'text-columns': '|ink M1 3.5h6M1 6.5h6M1 9.5h6M1 12.5h6; |blue M9 3.5h6M9 6.5h6M9 9.5h6M9 12.5h6',
    'text-effects': 'sky-blue! M8 2l5 12h-2.6l-.9-2.5h-3L5.6 14H3zM7.2 9.5h1.6L8 7z',

    // Pictures
    'image-filter': 'sky c 6 6 4; amber c 10 6 4; green c 8 10 4',
    'image-replace': `paper-blue r 1.5 5.5 10 9 1; green M3 13l2.5-3 2 2 1.5-1.5 2 2.5z; ${arcArrow(10, 7, 4.5, -160, -45, { length: 2.5, half: 1.75 })}`,
    'image-export': `paper-blue r 1.5 2.5 10 9 1; green M3 10l2.5-3 2 2 1.5-1.5 2 2.5z; ${OUT}`,
    'export-all': `paper-edge r 3.5 1.5 9 7 1; paper-blue r 1.5 4.5 9 7 1; ${OUT}`,

    // Objects and strokes
    'bring-forward': 'paper-edge r 1.5 1.5 9 9 1; blue r 5 5 10 10 1',
    'send-backward': 'blue r 1 1 10 10 1; paper-edge r 5.5 5.5 9 9 1',
    'same-width': 'blue r 3 2 10 4; sky r 3 8 10 4; |ink M3 14.5h10M3.5 13v3M12.5 13v3',
    'same-height': 'blue r 2 3 4 10; sky r 8 3 4 10; |ink M14.5 3v10M13 3.5h3M13 12.5h3',
    'stretch-width': '|ink M1.5 2v12M14.5 2v12; sky r 3 5 10 6',
    'stretch-height': '|ink M2 1.5h12M2 14.5h12; sky r 5 3 6 10',
    'quick-style': { s: 'paper-blue r 1.5 1.5 6 6 1; sky r 9 1 6 7 1; amber r 1 9 7 6 1; paper-purple r 9.5 9.5 5 5 1', l: 'paper-blue/2 r 3 3 12 12 2; sky r 18 2 12 14 2; amber r 2 18 14 12 2; paper-purple/2 r 19 19 10 10 2' },
    'shadow': 'rule r 5 5 10 10 1; paper-blue r 1.5 1.5 10 10 1',
    'outline': 'paper r 3 3 10 10; #blue M3 3h10v10H3z',
    'opacity': 'rule r 2 2 4 4; rule r 10 2 4 4; rule r 6 6 4 4; rule r 2 10 4 4; rule r 10 10 4 4; |blue r 1.5 1.5 13 13 1',
    'corner-radius': '-blue/1.5 M2.75 14V7a4.25 4.25 0 0 1 4.25-4.25h7; ink c 8 8 1',
    'line': '-blue/1.5 M3 13L13 3; paper-blue r 1.5 11.5 3 3; paper-blue r 11.5 1.5 3 3',
    'line-weight': 'blue r 2 2 12 1; blue r 2 6 12 2; blue r 2 11 12 3',
    'line-style': '|blue M2 3.5h12; |blue:3,2 M2 7.5h12; |blue:1,1 M2 11.5h12',
    'line-solid': '#blue M2 8h12',
    'line-dashed': '#blue:3,2 M2 8h12',
    'line-dotted': '#blue:2,2 M2 8h12',
    'arrow-end': `${lineArrow(2, 8, 15, 8, { width: 2, length: 5, half: 3.5 })}`,
    'connector-elbow': 'blue r 1 2 5 4 1; blue r 10 10 5 4 1; -ink M6 4.5h2.5v7H10',
    'connector-straight': 'blue r 1 2 5 4 1; blue r 10 10 5 4 1; -ink M6 6l4 4',
    'properties': 'paper-edge r 2.5 1.5 11 13 1; blue r 4 4 2 2; blue r 4 7 2 2; blue r 4 10 2 2; |text M7 4.5h5M7 7.5h5M7 10.5h3',
    'template': { s: 'paper-blue r 1.5 1.5 13 13 1; blue r 3 3 10 3; sky r 3 8 4 5; |rule M9 8.5h4M9 10.5h4M9 12.5h2', l: 'paper-blue/2 r 3 3 26 26 2; blue r 6 6 20 5; sky r 6 14 8 12; rule r 17 15 9 1; rule r 17 18 9 1; rule r 17 21 9 1; rule r 17 24 5 1' },

    // Data and tasks
    'column-formula': 'paper-edge r 1.5 1.5 6 13; |edge M2 5.5h5M2 9.5h5; green r 9 1 6 14 1; #paper M10.5 6h3M10.5 10h3',
    'subtask-add': 'blue r 1 2 8 3 1; -edge M3.5 5v5.5H6; #green M11 7v6M8 10h6',
    'task-add': { s: `blue r 1 2 9 3 1; sky r 1 7 6 3 1; ${PLUS}`, l: 'blue r 2 4 18 6 2; sky r 2 14 12 6 2; green r 23 18 3 11; green r 19 22 11 3' },
    'header-footer-close': { s: 'paper-edge r 2.5 1.5 10 13 1; blue r 3 2 9 3; -cut/3.5 M9.5 9.5l5 5M14.5 9.5l-5 5; -red/1.5 M9.5 9.5l5 5M14.5 9.5l-5 5', l: 'paper-edge/2 r 5 3 20 26 2; blue r 6 4 18 5; rule r 9 12 12 1; rule r 9 15 12 1; rule r 9 18 6 1; -cut/7 M19 20l9 9M28 20l-9 9; -red/3 M19 20l9 9M28 20l-9 9' },
  },
}
