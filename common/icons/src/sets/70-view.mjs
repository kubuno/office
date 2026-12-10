// Views, windows, layout of the workspace, media.

import { windowFrame } from '../parts.mjs'

export default {
  family: 'view',
  title: 'Views, windows, media',
  icons: {
    'window': windowFrame('blue'),
    'layout': 'paper-edge r 1.5 2.5 13 11 1; blue r 3 4 10 3; sky r 3 8 4 4; sky r 8 8 5 4',
    'dashboard': 'blue r 2 2 5 7 1; sky r 9 2 5 4 1; sky r 2 11 5 3 1; blue r 9 8 5 6 1',
    'tiles': 'blue r 2 2 5 5 1; sky r 9 2 5 5 1; sky r 2 9 5 5 1; blue r 9 9 5 5 1',
    'panel-left': 'paper-edge r 1.5 2.5 13 11 1; blue r 2 3 4 10',
    'monitor': 'sky-blue r 1.5 2.5 13 8 1; ink r 7 11 2 2; ink r 5 13 6 1',
    'devices': 'sky-blue r 1.5 2.5 10 7 1; ink r 4 11 5 1; paper-ink r 10.5 6.5 4 8 1',
    'keyboard': 'paper-edge r 1.5 3.5 13 9 1; text M3 6h1v1H3zM5 6h1v1H5zM7 6h1v1H7zM9 6h1v1H9zM11 6h2v1h-2zM3 8h2v1H3zM6 8h1v1H6zM8 8h1v1H8zM10 8h1v1h-1zM12 8h1v1h-1zM4 10h8v1H4z',
    'play': 'green-green M4.5 2.5l9 5.5-9 5.5z',
    'slideshow': 'paper-blue r 1.5 2.5 13 11 1; green M6 5l5 3-5 3z',
    'film': 'text r 1 2 14 12 1; paper r 2 4 2 2; paper r 2 7 2 2; paper r 2 10 2 2; paper r 12 4 2 2; paper r 12 7 2 2; paper r 12 10 2 2; sky r 5 4 6 8',
    'microphone': 'blue r 6 1 4 8 2; -ink M3.5 7.5a4.5 4.5 0 0 0 9 0; ink r 7 12 2 2; ink r 5 14 6 1',
    'volume': 'ink M2 6h3l4-3.5v11L5 10H2z; -blue/1.5 M11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.5a6 6 0 0 1 0 9',
    'fullscreen': '-cur/1.5 M1.5 5.5v-4h4M10.5 1.5h4v4M14.5 10.5v4h-4M5.5 14.5h-4v-4',
    'maximize': '-cur/1.5 M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5L9 7M2.5 13.5L7 9',
    'minimize': '-cur/1.5 M13.5 6.5h-4v-4M2.5 9.5h4v4M9.5 6.5L14 2M6.5 9.5L2 14',
  },
}
