// The drawing notation of the icon set, and its two writers (SVG text, JSX).
//
// An icon is a list of shapes separated by ";". A shape is "<paint> <geometry>".
//
//   paint      blue            fill
//              paper-blue      fill and a 1 px outline (round joins)
//              -blue           1 px stroke, round caps and joins
//              |blue           1 px stroke, butt caps, mitred joins (axis-aligned hairlines)
//              =blue           2 px stroke, round caps and joins
//              #blue           2 px stroke, butt caps, mitred joins
//              .../1.5         another stroke width
//              ...:2,1         a dash pattern (butt caps)
//              blue!           even-odd fill
//
//   geometry   r x y w h [rx]  rectangle
//              c cx cy r       circle
//              M...            path data
//
// The notation is deliberately small: flat fills and strokes only. No text, no
// gradient, no opacity, no transform, no clipping, so that every renderer of
// the suite (browsers, Direct2D, the portable rasteriser) draws the same pixels.

import { TOKENS, colorOf } from './palette.mjs'

const PAINT = /^([-|=#]?)([a-z]+)(?:-([a-z]+))?(!)?(?:\/([\d.]+))?(?::([\d.,]+))?$/

/**
 * The knock-out pseudo colour: a shape painted `cut` erases everything painted
 * before it, whatever the background the icon sits on (see DESIGN.md, Modifiers).
 */
const CUT = 'cut'

function token(name, where) {
  if (name !== CUT && !TOKENS.includes(name)) throw new Error(`${where}: unknown colour token "${name}"`)
  return name
}

function parsePaint(text, where) {
  const m = PAINT.exec(text)
  if (!m) throw new Error(`${where}: cannot read the paint "${text}"`)
  const [, kind, first, second, evenOdd, width, dash] = m
  const paint = {}
  if (kind === '') {
    paint.fill = token(first, where)
    if (evenOdd) paint.fillRule = 'evenodd'
    if (second) {
      paint.stroke = token(second, where)
      paint.strokeWidth = Number(width ?? 1)
      paint.strokeLinejoin = 'round'
    }
  } else {
    if (second) throw new Error(`${where}: a stroke paint takes one colour ("${text}")`)
    paint.stroke = token(first, where)
    paint.strokeWidth = Number(width ?? (kind === '=' || kind === '#' ? 2 : 1))
    if (kind === '-' || kind === '=') {
      paint.strokeLinecap = 'round'
      paint.strokeLinejoin = 'round'
    }
  }
  if (dash) paint.strokeDasharray = dash.split(',').join(' ')
  return paint
}

/** Reads a definition into shapes: `{ tag, geometry: {...}, paint: {...} }`. */
export function parse(definition, where) {
  const shapes = []
  for (const raw of definition.split(';')) {
    const text = raw.trim().replace(/\s+/g, ' ')
    if (!text) continue
    const space = text.indexOf(' ')
    if (space < 0) throw new Error(`${where}: a shape needs a paint and a geometry ("${text}")`)
    const paint = parsePaint(text.slice(0, space), where)
    const rest = text.slice(space + 1)
    let tag
    let geometry
    if (rest.startsWith('r ')) {
      const n = rest.slice(2).split(' ').map(Number)
      if (n.length < 4 || n.length > 5 || n.some(Number.isNaN)) throw new Error(`${where}: bad rectangle "${rest}"`)
      tag = 'rect'
      geometry = { x: n[0], y: n[1], width: n[2], height: n[3] }
      if (n[4]) geometry.rx = n[4]
    } else if (rest.startsWith('c ')) {
      const n = rest.slice(2).split(' ').map(Number)
      if (n.length !== 3 || n.some(Number.isNaN)) throw new Error(`${where}: bad circle "${rest}"`)
      tag = 'circle'
      geometry = { cx: n[0], cy: n[1], r: n[2] }
    } else if (/^[Mm]/.test(rest)) {
      tag = 'path'
      geometry = { d: rest }
    } else {
      throw new Error(`${where}: unknown geometry "${rest}"`)
    }
    shapes.push({ tag, geometry, paint })
  }
  if (shapes.length === 0) throw new Error(`${where}: empty icon`)
  return shapes
}

export const isCut = shape => (shape.paint.fill ?? shape.paint.stroke) === CUT

/** True when the drawing has knock-out shapes (it then needs a mask id). */
export const hasCut = shapes => shapes.some(isCut)

/** The shapes below the knock-outs, the knock-outs, and the shapes above them. */
function layers(shapes) {
  const first = shapes.findIndex(isCut)
  if (first < 0) return undefined
  let last = first
  while (last + 1 < shapes.length && isCut(shapes[last + 1])) last++
  return { under: shapes.slice(0, first), cuts: shapes.slice(first, last + 1), over: shapes.slice(last + 1) }
}

/** Markup of a drawing; its knock-outs become a mask over the shapes painted before them. */
function markup(shapes, grid, color, name, close, id) {
  const one = shape => `<${shape.tag} ${attributes(shape, t => (t === CUT ? '#000' : color(t)), name).map(([k, v]) => `${k}="${v}"`).join(' ')}${close}`
  const split = layers(shapes)
  if (!split) return shapes.map(one).join('')
  const mask = `<mask id=${id.def} maskUnits="userSpaceOnUse" x="0" y="0" width="${grid}" height="${grid}"><rect width="${grid}" height="${grid}" fill="#fff"${close}${split.cuts.map(one).join('')}</mask>`
  return `${mask}<g mask=${id.ref}>${split.under.map(one).join('')}</g>${split.over.map(one).join('')}`
}

const SVG_NAMES = {
  fillRule: 'fill-rule', strokeWidth: 'stroke-width', strokeLinecap: 'stroke-linecap',
  strokeLinejoin: 'stroke-linejoin', strokeDasharray: 'stroke-dasharray',
}

function attributes(shape, color, name) {
  const out = []
  for (const [key, value] of Object.entries(shape.geometry)) out.push([key, String(value)])
  const { paint } = shape
  if (paint.fill) out.push(['fill', color(paint.fill)])
  for (const key of ['fillRule', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'strokeDasharray']) {
    if (paint[key] === undefined) continue
    out.push([name(key), key === 'stroke' ? color(paint.stroke) : String(paint[key])])
  }
  return out
}

/** A stand-alone SVG document for `theme` ('light' | 'dark'). */
export function toSvg(shapes, grid, theme, overrides = {}) {
  const body = markup(shapes, grid, t => overrides[t] ?? colorOf(t, theme), key => SVG_NAMES[key] ?? key, '/>', { def: '"cut"', ref: '"url(#cut)"' })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${grid}" height="${grid}" viewBox="0 0 ${grid} ${grid}" fill="none">${body}</svg>\n`
}

/**
 * The shapes as JSX children; colours are the CSS variables of the web tokens.
 * A drawing with knock-outs refers to the variable `id` (the mask id).
 */
export function toJsx(shapes, grid) {
  return markup(shapes, grid, t => (t === 'cur' ? 'currentColor' : `var(--oi-${t})`), key => key, ' />', { def: '{id}', ref: '{`url(#${id})`}' })
}

/** The shapes as SVG markup whose colours are CSS variables (the preview sheet). */
export function toThemedMarkup(shapes, grid, id) {
  return markup(shapes, grid, t => (t === 'cur' ? 'currentColor' : `var(--oi-${t})`), key => SVG_NAMES[key] ?? key, '/>', { def: `"${id}"`, ref: `"url(#${id})"` })
}

/**
 * Grid discipline of a 16 px master: what can be checked mechanically.
 * A filled rectangle sits on whole pixels; a 1 px outlined rectangle sits on
 * half pixels (its stroke then covers whole pixels); a 2 px one on whole pixels.
 */
export function lint(shapes, where) {
  const problems = []
  const whole = v => Math.abs(v - Math.round(v)) < 1e-6
  const half = v => whole(v - 0.5)
  const split = layers(shapes)
  if (split && split.under.length === 0) problems.push(`${where}: a knock-out has nothing under it`)
  if (split && split.over.some(isCut)) problems.push(`${where}: the knock-out shapes of a drawing follow each other`)
  for (const shape of shapes) {
    if (shape.tag !== 'rect') continue
    const { x, y, width, height } = shape.geometry
    const w = shape.paint.stroke ? shape.paint.strokeWidth : 0
    const onGrid = w === 1 ? half : whole
    if (w !== 0 && w !== 1 && w !== 2) continue
    if (![x, y].every(onGrid) || ![width, height].every(whole)) {
      problems.push(`${where}: rectangle ${x} ${y} ${width} ${height} is off the pixel grid`)
    }
  }
  return problems
}
