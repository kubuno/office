// Charts and data. Axes are ink; series take blue, sky, green and amber in that order.

const AXES = '|ink M1.5 1v13.5H15'

import { lineArrow } from '../parts.mjs'

export default {
  family: 'chart',
  title: 'Charts and data',
  icons: {
    'chart-column': { s: `${AXES}; sky r 3 8 3 6; green r 7 5 3 9; amber r 11 2 3 12`, l: 'rule r 6 9 23 1; rule r 6 15 23 1; rule r 6 21 23 1; ink r 3 3 2 26; ink r 3 27 26 2; sky r 8 18 5 9; green r 15 13 5 14; amber r 22 7 5 20' },
    'chart-bar': `${AXES}; sky r 2 2 6 3; green r 2 6 9 3; amber r 2 10 12 3`,
    'chart-stacked': `${AXES}; blue r 3 9 3 5; sky r 3 6 3 3; blue r 7 7 3 7; sky r 7 3 3 4; blue r 11 10 3 4; sky r 11 5 3 5`,
    'chart-line': { s: `${AXES}; -blue/1.5 M3 11l3-4 3 2.5L13.5 3; -green M3 12.5l3-1 3 .5 4.5-3`, l: 'rule r 6 9 23 1; rule r 6 15 23 1; rule r 6 21 23 1; ink r 3 3 2 26; ink r 3 27 26 2; -green/2 M8 24l6-3 5 2 8-6; -blue/2 M8 19l6-7 5 4 8-9; blue c 14 12 2; blue c 19 16 2' },
    'chart-area': `${AXES}; sky M2 14V9l3.5-3 3 2.5L14 3v11z; -blue/1.5 M2.5 9l3-3 3 2.5L13.5 3.5`,
    'chart-pie': 'sky c 8 8 7; blue M8 8V1a7 7 0 0 1 7 7z; amber M8 8h7a7 7 0 0 1-3.5 6.060z',
    'chart-donut': 'sky! M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zM8 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6z; blue M8 1a7 7 0 0 1 7 7h-4a3 3 0 0 0-3-3z',
    'chart-scatter': `${AXES}; blue c 4.5 10.5 1.5; green c 7.5 6.5 1.5; amber c 11 9 1.5; sky c 12.5 3.5 1.5`,
    'chart-radar': 'paper-edge M8 1.5l6.2 4.5-2.4 7.3H4.2L1.8 6z; sky-blue M8 4l3.5 3-1.5 4.5H5.5L4 6.5z',
    'gauge': '-edge/2 M2 11.5a6 6 0 0 1 12 0; -green/2 M2 11.5a6 6 0 0 1 3-5.2; -ink/1.5 M8 11.5l3-4; ink c 8 11.5 1.5',
    'pulse': '-blue/1.5 M1.5 8.5H4L6 3.5l3.5 9.5 2-4.5h3',
    'trend-up': '-green/1.5 M1.5 11.5l4-4 3 3L14 5; -green/1.5 M10 4.5h4.5V9',
    'trend-down': '-red/1.5 M1.5 4.5l4 4 3-3L14 11; -red/1.5 M10 11.5h4.5V7',
    'database': { s: 'blue M2 3.5C2 2.1 4.7 1 8 1s6 1.1 6 2.5v9C14 13.9 11.3 15 8 15s-6-1.1-6-2.5z; -paper M2 6.5C2 7.9 4.7 9 8 9s6-1.1 6-2.5M2 9.5C2 10.9 4.7 12 8 12s6-1.1 6-2.5', l: 'blue M4 7C4 4.2 9.4 2 16 2s12 2.2 12 5v18c0 2.8-5.4 5-12 5S4 27.8 4 25z; sky M16 3.5c5.5 0 10 1.6 10 3.5s-4.5 3.5-10 3.5S6 8.9 6 7s4.5-3.5 10-3.5z; -paper/2 M4 13c0 2.8 5.4 5 12 5s12-2.2 12-5M4 19c0 2.8 5.4 5 12 5s12-2.2 12-5' },
    'pivot': { s: 'paper-blue r 1.5 1.5 13 13 1; blue r 2 2 12 3; sky r 2 5 3 9; -blue M6.5 11.5H11V8M9.5 9.5L11 8l1.5 1.5', l: `paper-blue/2 r 3 3 26 26 2; blue r 4 4 24 6; sky r 4 10 6 18; |blue/2 M13 23h10; ${lineArrow(22, 23, 22, 13, { width: 2, length: 4, half: 3.5 })}` },
  },
}
