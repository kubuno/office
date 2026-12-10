// Views, windows, layout of the workspace, media.

import { chevronArrow, windowFrame } from '../parts.mjs'

export default {
  family: 'view',
  title: 'Views, windows, media',
  icons: {
    'window': windowFrame('blue'),
    'layout': 'paper-edge r 1.5 2.5 13 11 1; blue r 3 4 10 3; sky r 3 8 4 4; sky r 8 8 5 4',
    'dashboard': { s: 'blue r 2 2 5 7 1; sky r 9 2 5 4 1; sky r 2 11 5 3 1; blue r 9 8 5 6 1', l: 'blue r 3 3 11 15 2; paper r 6 6 5 2; paper r 6 10 3 2; sky r 17 3 12 9 2; sky r 3 21 11 8 2; blue r 17 15 12 14 2; paper r 19 23 2 3; paper r 22 20 2 6; paper r 25 18 2 8' },
    'tiles': 'blue r 2 2 5 5 1; sky r 9 2 5 5 1; sky r 2 9 5 5 1; blue r 9 9 5 5 1',
    'panel-left': 'paper-edge r 1.5 2.5 13 11 1; blue r 2 3 4 10',
    'monitor': 'sky-blue r 1.5 2.5 13 8 1; ink r 7 11 2 2; ink r 5 13 6 1',
    'devices': 'sky-blue r 1.5 2.5 10 7 1; ink r 4 11 5 1; paper-ink r 10.5 6.5 4 8 1',
    'keyboard': 'paper-edge r 1.5 3.5 13 9 1; text M3 6h1v1H3zM5 6h1v1H5zM7 6h1v1H7zM9 6h1v1H9zM11 6h2v1h-2zM3 8h2v1H3zM6 8h1v1H6zM8 8h1v1H8zM10 8h1v1h-1zM12 8h1v1h-1zM4 10h8v1H4z',
    'play': { s: 'green-green M4.5 2.5l9 5.5-9 5.5z', l: 'green-green/2 M9 5l18 11-18 11z' },
    'slideshow': { s: 'paper-blue r 1.5 2.5 13 11 1; green M6 5l5 3-5 3z', l: 'blue r 2 4 28 3 1; paper-blue/2 r 4 7 24 18; green M13 11l8 5-8 5z; blue r 15 26 2 3' },
    'microphone': 'blue r 6 1 4 8 2; -ink M3.5 7.5a4.5 4.5 0 0 0 9 0; ink r 7 12 2 2; ink r 5 14 6 1',
    'volume': 'ink M2 6h3l4-3.5v11L5 10H2z; -blue/1.5 M11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.5a6 6 0 0 1 0 9',
    'fullscreen': '-cur/1.5 M1.5 5.5v-4h4M10.5 1.5h4v4M14.5 10.5v4h-4M5.5 14.5h-4v-4',
    'maximize': { s: '-cur/1.5 M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5L9 7M2.5 13.5L7 9', l: `${chevronArrow(17, 15, 27, 5, { color: 'cur', width: 2, length: 5, half: 5 })}; ${chevronArrow(15, 17, 5, 27, { color: 'cur', width: 2, length: 5, half: 5 })}` },
    'minimize': '-cur/1.5 M13.5 6.5h-4v-4M2.5 9.5h4v4M9.5 6.5L14 2M6.5 9.5L2 14',
  },
}
