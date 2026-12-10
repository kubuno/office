// Affordances: the small marks of the interface itself (chevrons, close, add,
// drag handles, plain arrows). They are not commands with a subject, so they
// carry no colour of their own: one tone, the colour of the text around them.

import { chevronArrow } from '../parts.mjs'

export default {
  family: 'affordance',
  title: 'Affordances (one tone, text colour)',
  icons: {
    'check': '-cur/1.5 M3 8.5l3.5 3.5 6.5-7.5',
    'check-double': '-cur/1.5 M1.5 8.5l3 3 5.5-6.5; -cur/1.5 M8.5 11l.5.5 5.5-6.5',
    'close': '-cur/1.5 M4 4l8 8M12 4l-8 8',
    'plus': '#cur M8 3v10M3 8h10',
    'minus': '#cur M3 8h10',
    'chevron-down': '-cur/1.5 M4 6l4 4 4-4',
    'chevron-up': '-cur/1.5 M4 10l4-4 4 4',
    'chevron-left': '-cur/1.5 M10 4L6 8l4 4',
    'chevron-right': '-cur/1.5 M6 4l4 4-4 4',
    'chevrons-left': '-cur/1.5 M8 4L4 8l4 4M12 4L8 8l4 4',
    'chevrons-right': '-cur/1.5 M4 4l4 4-4 4M8 4l4 4-4 4',
    'chevrons-expand': '-cur/1.5 M5 6l3-3 3 3M5 10l3 3 3-3',
    'chevrons-collapse': '-cur/1.5 M5 3l3 3 3-3M5 13l3-3 3 3',
    'arrow-up': '-cur/1.5 M8 13V3M4 7l4-4 4 4',
    'arrow-down': '-cur/1.5 M8 3v10M4 9l4 4 4-4',
    'arrow-left': '-cur/1.5 M13 8H3M7 4L3 8l4 4',
    'arrow-right': { s: '-cur/1.5 M3 8h10M9 4l4 4-4 4', l: `${chevronArrow(4, 16, 28, 16, { color: 'cur', width: 2, length: 8, half: 8 })}` },
    'arrow-up-right': '-cur/1.5 M4.5 11.5l7-7M6 4.5h5.5V10',
    'arrows-horizontal': '-cur/1.5 M2 8h12M5 5L2 8l3 3M11 5l3 3-3 3',
    'arrows-vertical': '-cur/1.5 M5 2.5V13M2.5 10.5L5 13l2.5-2.5M11 13.5V3M8.5 5.5L11 3l2.5 2.5',
    'arrow-to-bottom': '-cur/1.5 M8 2v8M4.5 6.5L8 10l3.5-3.5; |cur M3 13.5h10',
    'arrow-to-top': '-cur/1.5 M8 14V6M4.5 9.5L8 6l3.5 3.5; |cur M3 2.5h10',
    'arrow-corner': '-cur/1.5 M3 3v6h9.5M9.5 6l3 3-3 3',
    'more-vertical': 'cur c 8 3 1.25; cur c 8 8 1.25; cur c 8 13 1.25',
    'grip-vertical': 'cur c 6 3 1; cur c 6 8 1; cur c 6 13 1; cur c 10 3 1; cur c 10 8 1; cur c 10 13 1',
    'grip-horizontal': 'cur c 3 6 1; cur c 8 6 1; cur c 13 6 1; cur c 3 10 1; cur c 8 10 1; cur c 13 10 1',
    'spinner': '-cur/1.5 M8 2a6 6 0 1 0 6 6',
  },
}
