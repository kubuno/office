// Drawing and arranging objects. A drawn object is sky with a blue outline; the
// object a command acts on is blue, its neighbours sky, guides and frames ink.

const CORNERS = '|ink M1.5 4V1.5H4M12 1.5h2.5V4M14.5 12v2.5H12M4 14.5H1.5V12'

import { SAME } from '../parts.mjs'

export default {
  family: 'draw',
  title: 'Drawing, shapes, arranging',
  icons: {
    'square': 'sky-blue r 2.5 2.5 11 11 1',
    'rectangle': 'sky-blue r 1.5 4.5 13 7 1',
    'selection': '|blue:2,1 r 2.5 2.5 11 11',
    'circle-dashed': '|edge/1.5:2.4,1.9 c 8 8 5.75',
    'circle-outline': '-edge/1.5 c 8 8 5.75',
    'checkbox-empty': 'paper-edge r 2.5 2.5 11 11 2',
    'select-all': 'sky r 4 4 8 8; |blue:2,1 r 1.5 1.5 13 13',
    'select-area': '|blue:2,1 r 1.5 1.5 9 9; paper-ink M8.5 8.5l6 2.3-2.6 1.1-1.1 2.6z',
    'pointer': 'paper-ink M3.5 1.5l9 6.5-4 .8 2.3 4.2-1.8 1-2.3-4.3-3.2 2.8z',
    'hand': '-ink M5.5 8V3.5a1 1 0 0 1 2 0V7m0-4.5a1 1 0 0 1 2 0V7m0-3.5a1 1 0 0 1 2 0V8m0-2.5a1 1 0 0 1 2 0V10c0 3-1.5 4.5-4.5 4.5-2.5 0-3.5-1-4.7-3L2.5 9a1.1 1.1 0 0 1 1.8-1.2l1.2 1.7',
    'curve': { s: '-blue/1.5 M3 12.5C4.5 4 10 12 13 3.5; paper-ink r 1.5 10.5 3 3; paper-ink r 11.5 1.5 3 3', l: SAME },
    'pen-nib': 'ink! M8 1l4 6-2 5H6L4 7zM8 6a1.25 1.25 0 1 0 0 2.5A1.25 1.25 0 0 0 8 6z; blue r 5 13 6 2',
    'pencil': { s: 'amber M10.5 2.5l3 3L6 13l-3-3z; red M11.5 1.5a1 1 0 0 1 1.4 0l1.6 1.6a1 1 0 0 1 0 1.4l-1 1-3-3z; ink M3 10l3 3-4.2 1.2z', l: SAME },
    'edit-line': 'amber M9.5 1.5l3 3L6 11 3 8z; ink M3 8l3 3-4.2 1.2z; red M10.5.5l1-.5 3 3-.5 1-1.5 1.5-3-3z; |blue M8 14.5h7',
    'stamp': 'ink M6 1h4v4.5l2 2.5v2H4V8l2-2.5z; red r 2 12 12 2',
    'sticky-note': { s: 'amber M2 2h12v8l-4 4H2z; paper M10 14v-4h4z', l: 'amber M4 4h24v16l-8 8H4z; paper M20 28v-8h8z; mark r 8 10 12 2; mark r 8 15 8 2' },
    'artboard': { s: 'sky r 5 5 6 6; |ink M4.5 1v14M11.5 1v14M1 4.5h14M1 11.5h14', l: SAME },
    'crop': { s: 'sky r 5 5 6 6; #ink M4 1v11h11M1 4h11v11', l: SAME },
    'layers': 'blue M8 1.5l6.5 3.5L8 8.5 1.5 5z; -sky/1.5 M2 8l6 3.2L14 8; -sky/1.5 M2 11l6 3.2 6-3.2',
    'group': `sky r 3 3 6 6 1; blue r 7 7 6 6 1; ${CORNERS}`,
    'ungroup': 'sky r 1 1 6 6 1; blue r 9 9 6 6 1; |ink:1,1 M8.5 3.5h3v4M7.5 12.5h-3v-4',
    'bring-to-front': { s: 'paper-edge r 1.5 1.5 7 7 1; paper-edge r 7.5 7.5 7 7 1; blue r 4 4 8 8 1', l: SAME },
    'send-to-back': { s: 'blue r 4 4 8 8 1; paper-edge r 1.5 1.5 7 7 1; paper-edge r 7.5 7.5 7 7 1', l: SAME },
    'flip-horizontal': '|ink:2,1 M7.5 1v14; blue M5.5 3.5v9H1z; paper-blue M9.5 3.5v9h4.5z',
    'flip-vertical': '|ink:2,1 M1 7.5h14; blue M3.5 5.5h9V1z; paper-blue M3.5 9.5h9v4.5z',
    'object-align-left': '|ink M1.5 1v14; blue r 3 3 11 4; sky r 3 9 7 4',
    'object-align-center': '|ink M7.5 1v14; blue r 2 3 11 4; sky r 4 9 7 4',
    'object-align-right': '|ink M14.5 1v14; blue r 2 3 11 4; sky r 6 9 7 4',
    'object-align-top': '|ink M1 1.5h14; blue r 3 3 4 11; sky r 9 3 4 7',
    'object-align-middle': { s: '|ink M1 7.5h14; blue r 3 2 4 11; sky r 9 4 4 7', l: SAME },
    'object-align-bottom': '|ink M1 14.5h14; blue r 3 2 4 11; sky r 9 6 4 7',
    'distribute-horizontal': '|ink M1.5 1v14M14.5 1v14; blue r 4 4 3 8; blue r 9 4 3 8',
    'distribute-vertical': '|ink M1 1.5h14M1 14.5h14; blue r 4 4 8 3; blue r 4 9 8 3',
    'fork': '-blue/1.5 M1.5 8H6l3.5-4.5H14M6 8l3.5 4.5H14; -blue/1.5 M12 1.5l2 2-2 2M12 10.5l2 2-2 2',
    'split-view': { s: 'paper-edge r 1.5 1.5 13 12 1; sky r 2 2 12 5; |blue M2 7.5h12', l: 'paper-edge/2 r 3 4 26 24 2; sky r 4 5 24 10; blue r 3 15 26 2' },
    'stack': 'paper-edge r 1.5 1.5 9 9 1; paper-edge r 3.5 3.5 9 9 1; paper-blue r 5.5 5.5 9 9 1',
    'move': '-blue/1.5 M8 1.5v13M1.5 8h13M6 3.5l2-2 2 2M6 12.5l2 2 2-2M3.5 6l-2 2 2 2M12.5 6l2 2-2 2',
    'magnet': 'red M2 2h4v6a2 2 0 0 0 4 0V2h4v6A6 6 0 0 1 2 8z; ink r 2 2 4 3; ink r 10 2 4 3',
    'anchor': '-blue/1.5 c 8 3.5 2; -blue/1.5 M8 5.5V14M2.5 9.5a5.5 5.5 0 0 0 11 0M5.5 8h5',
    'ruler': 'amber r 1 5 14 6 1; |mark M3.5 5v3M6.5 5v2M9.5 5v3M12.5 5v2',
  },
}
