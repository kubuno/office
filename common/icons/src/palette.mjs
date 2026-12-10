// The palette of the Kubuno Office icon set (see ../DESIGN.md).
//
// Every colour an icon may use is a token of this table: a definition never
// writes a literal colour. Each token carries its value on a light surface and
// on a dark surface; the web resolves it through a CSS variable, the desktop
// receives one SVG per theme.

/** token -> [light, dark, meaning] */
export const PALETTE = {
  blue:   ['#2b579a', '#5b9be6', 'the subject: text, document, structure, selection'],
  sky:    ['#41a5ee', '#41a5ee', 'secondary tone of a blue subject: content lines, links, direction'],
  amber:  ['#ffb900', '#ffb900', 'clipboard, highlight, attention, folder, favourite'],
  green:  ['#107c41', '#35a868', 'add, accept, run, values and money'],
  red:    ['#d83b01', '#f0623a', 'delete, reject, stop, error'],
  purple: ['#8764b8', '#a98be0', 'people, comments, review, automation'],
  ink:    ['#605e5c', '#d2d0ce', 'neutral glyph drawn on the surface: letterforms, tools, mechanics'],
  edge:   ['#8a8886', '#8a8886', 'outline of a paper or a container that is only the context'],
  text:   ['#605e5c', '#605e5c', 'neutral glyph drawn on paper (never flips)'],
  mark:   ['#605e5c', '#605e5c', 'neutral glyph drawn on a colour fill (cut out of the fill in the one-tone rendering)'],
  rule:   ['#c8c6c4', '#c8c6c4', 'placeholder lines on paper'],
  paper:  ['#ffffff', '#f3f2f1', 'paper, and glyphs drawn on a colour'],
  cur:    ['currentColor', 'currentColor', 'affordance glyphs: they take the colour of the text around them'],
}

export const TOKENS = Object.keys(PALETTE)

/** The literal colour of `token` in `theme` ('light' | 'dark'). */
export function colorOf(token, theme) {
  const entry = PALETTE[token]
  if (!entry) throw new Error(`unknown colour token "${token}"`)
  return theme === 'dark' ? entry[1] : entry[0]
}
