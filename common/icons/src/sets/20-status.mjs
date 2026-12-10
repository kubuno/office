// Status, protection and marks. A status is a filled disc (or its warning
// shape) in the colour of its meaning, with the glyph cut in paper white.

import { lockBody, rosette, shield } from '../parts.mjs'

const BANG = 'r 7 4 2 5; {c} r 7 10 2 2'
const bang = c => `${c} ${BANG.replace('{c}', c)}`

export default {
  family: 'status',
  title: 'Status, protection, marks',
  icons: {
    'info': 'blue c 8 8 7; paper r 7 7 2 5; paper r 7 4 2 2',
    'help': 'blue c 8 8 7; -paper/1.5 M6 6.3a2 2 0 1 1 3.1 1.6C8.4 8.4 8 8.8 8 9.6; paper c 8 11.8 1',
    'alert-circle': `red c 8 8 7; ${bang('paper')}`,
    'alert-triangle': `amber-amber M8 2.5l6 11H2z; mark r 7 6 2 4; mark r 7 11 2 1`,
    'alert-octagon': `red M5.5 1h5L15 5.5v5L10.5 15h-5L1 10.5v-5z; ${bang('paper')}`,
    'check-circle': 'green c 8 8 7; -paper/1.5 M4.5 8.5l2.5 2.5 4.5-5',
    'close-circle': 'red c 8 8 7; -paper/1.5 M5.5 5.5l5 5M10.5 5.5l-5 5',
    'pause-circle': 'amber c 8 8 7; mark r 5 5 2 6; mark r 9 5 2 6',
    'ban': '-red/1.5 c 8 8 6.25; -red/1.5 M3.6 3.6l8.8 8.8',
    'checkbox': 'blue r 2 2 12 12 2; -paper/1.5 M4.5 8l2.5 2.5 4.5-5',
    'radio': '-blue c 8 8 6.5; blue c 8 8 3',
    'badge-check': `green ${rosette(8, 8, 7.5, 6.2, 10)}; -paper/1.5 M5 8.3l2.2 2.2 3.8-4.5`,
    'target': { s: '-red c 8 8 6.5; -red c 8 8 3.5; red c 8 8 1.25', l: '-red/2 c 16 16 13; -red/2 c 16 16 9; -red/2 c 16 16 5; red c 16 16 2' },
    'focus': '-ink M1.5 5V2.5a1 1 0 0 1 1-1H5M11 1.5h2.5a1 1 0 0 1 1 1V5M14.5 11v2.5a1 1 0 0 1-1 1H11M5 14.5H2.5a1 1 0 0 1-1-1V11; blue c 8 8 2.5',

    'lock': { s: `=ink M5 7.5V5a3 3 0 0 1 6 0v2.5; ${lockBody()}`, l: '-ink/3 M10.5 16v-6a5.5 5.5 0 0 1 11 0v6; amber r 6 14 20 15 2; mark c 16 20 2; mark r 15 20 2 5' },
    'unlock': { s: `=ink M5 7.5V5a3 3 0 0 1 5.8-1; ${lockBody()}`, l: '-ink/3 M10.5 16v-6a5.5 5.5 0 0 1 10.7-1.8; amber r 6 14 20 15 2; mark c 16 20 2; mark r 15 20 2 5' },
    'key': '=amber c 5 11 2.5; =amber M7 9l6.5-6.5M11 5l2 2M9 7l1.5 1.5',
    'shield-check': { s: `${shield('green')}; -paper/1.5 M5 8l2.2 2.2L11 5.8`, l: 'green M16 2l12 4v9c0 7-4.8 12.4-12 15-7.2-2.6-12-8-12-15V6z; -paper/3 M10 16l4.5 4.5L22 12' },
    'shield-alert': `${shield('amber')}; mark r 7 4 2 5; mark r 7 10 2 2`,
    'shield-question': `${shield('blue')}; -paper/1.5 M6.2 5.8a1.9 1.9 0 1 1 2.9 1.6c-.7.4-1.1.8-1.1 1.5; paper c 8 11.3 1`,
    'shield-off': { s: '-ink M8 1.5l5.5 1.9v4.1c0 3.2-2.2 5.7-5.5 7-3.3-1.3-5.5-3.8-5.5-7V3.4z; -red/1.5 M2.5 2.5l11 11', l: '-ink/2 M16 3l11 3.8v8.2c0 6.4-4.4 11.4-11 14-6.6-2.6-11-7.6-11-14V6.8z; -red/3 M5 5l22 22' },

    'eye': { s: 'paper-blue M1.5 8s2.5-4.5 6.5-4.5 6.5 4.5 6.5 4.5-2.5 4.5-6.5 4.5S1.5 8 1.5 8z; blue c 8 8 2.25', l: 'paper-blue/2 M3 16s5-9 13-9 13 9 13 9-5 9-13 9S3 16 3 16z; sky c 16 16 5; blue c 16 16 2.5' },
    'eye-off': 'paper-ink M1.5 8s2.5-4.5 6.5-4.5 6.5 4.5 6.5 4.5-2.5 4.5-6.5 4.5S1.5 8 1.5 8z; ink c 8 8 2.25; -red/1.5 M2.5 2.5l11 11',

    'star': 'amber-amber M8 2l1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3l-3.7 2 .8-4.1L2 6.3l4.2-.5z',
    'star-outline': '-amber M8 2l1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3l-3.7 2 .8-4.1L2 6.3l4.2-.5z',
    'flag': 'ink r 3 1 1 14; red M4 2h9l-2.5 3L13 8H4z',
    'flag-pennant': 'ink r 3 1 1 14; red M4 2l9.5 3.5L4 9z',
    'pin': 'red M5.5 1h5l-.5 5 2.5 2.5V10h-9V8.5L6 6z; ink M7 10h2l-1 5z',
    'tag': { s: 'amber-amber M2.5 2.5h5l6 6-5 5-6-6z; paper c 5.5 5.5 1.25', l: 'amber-amber/2 M5 5h10l12 12-10 10L5 15z; paper c 11 11 2.5' },
    'bookmark': 'red-red M4.5 1.5h7v13L8 11.5l-3.5 3z',
    'lightbulb': 'amber M8 1a4.5 4.5 0 0 0-2.5 8.2V11h5V9.2A4.5 4.5 0 0 0 8 1z; ink r 6 12 4 1; ink r 7 14 2 1',
    'bolt': 'amber-amber M9 1.5L3.5 9h4l-1 5.5L12.5 7h-4z',
    'flame': 'red M8 1c.5 2.5 4 4.5 4 8.5a4 4 0 0 1-8 0c0-1.5.5-2.5 1.5-3.5.2 1 .7 1.7 1.5 2C7 5.5 7 3 8 1z; amber M8 14.5a2 2 0 0 1-2-2c0-1.2 1-1.8 2-3.5 1 1.7 2 2.3 2 3.5a2 2 0 0 1-2 2z',
    'snowflake': '-sky M8 1.5v13M2.4 4.75l11.2 6.5M13.6 4.75L2.4 11.25; -sky M6.5 2.5L8 4l1.5-1.5M6.5 13.5L8 12l1.5 1.5',
    'sparkles': 'purple M6.5 2l1.3 3.7L11.5 7 7.8 8.3 6.5 12 5.2 8.3 1.5 7l3.7-1.3z; amber M12 9l.8 2.2L15 12l-2.2.8L12 15l-.8-2.2L9 12l2.2-.8z',
    'magic-wand': '=ink M2.5 13.5l6.5-6.5; purple M11.5 1l.9 2.6L15 4.5l-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z; amber c 13.5 10.5 1; amber c 5 3 1',
    'thumbs-up': 'green M5 7l3-5.5c1.2 0 2 .8 2 2V6h3a1.5 1.5 0 0 1 1.5 1.8l-1 5A1.5 1.5 0 0 1 12 14H5z; green r 1 7 3 7 .5',
    'thumbs-down': 'red M5 9l3 5.5c1.2 0 2-.8 2-2V10h3a1.5 1.5 0 0 0 1.5-1.8l-1-5A1.5 1.5 0 0 0 12 2H5z; red r 1 2 3 7 .5',
    'smile': 'amber c 8 8 7; mark c 5.5 6.5 1; mark c 10.5 6.5 1; -mark M5 9.5a3.5 3.5 0 0 0 6 0',
    'accessibility': 'blue c 8 8 7; paper c 8 4.25 1.25; -paper M4.5 6.5h7M8 6.5v3M8 9.5l-2 3.5M8 9.5l2 3.5',
  },
}
