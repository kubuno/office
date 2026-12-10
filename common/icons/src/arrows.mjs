// Arrow geometry of the Kubuno Office icon set (see ../DESIGN.md, "Arrows").
//
// Two things live here: the helpers that DRAW an arrow from its geometry
// (arcArrow, lineArrow), so that a head is never placed by eye, and the check
// that VERIFIES every arrowhead of the set, hand-drawn ones included
// (lintArrows, run by the build and by `npm run icons:check`).

const fmt = v => String(Math.round(v * 100) / 100)
const rad = deg => (deg * Math.PI) / 180

/** A filled head: its base is centred on `base`, its axis is the unit vector `dir`. */
function head(base, dir, length, half, paint) {
  const n = [-dir[1], dir[0]]
  const tip = [base[0] + dir[0] * length, base[1] + dir[1] * length]
  const a = [base[0] + n[0] * half, base[1] + n[1] * half]
  const b = [base[0] - n[0] * half, base[1] - n[1] * half]
  return `${paint} M${fmt(tip[0])} ${fmt(tip[1])}L${fmt(a[0])} ${fmt(a[1])}L${fmt(b[0])} ${fmt(b[1])}z`
}

/**
 * A curved arrow: the arc of centre (cx, cy) and radius r from angle `from` to
 * angle `to` (degrees, 0 = east, growing clockwise on screen), and its head.
 * The head's axis is the tangent of the arc at its end, the head is symmetric
 * about it, the centreline of the arc meets the middle of the head's base, and
 * the arc stops there. Nothing is snapped: the values are exact to 0.01 px.
 */
export function arcArrow(cx, cy, r, from, to, { color = 'blue', headColor = color, width = 1.5, length = 3.5, half = 2.25 } = {}) {
  const cw = to > from
  const at = deg => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))]
  const start = at(from)
  const end = at(to)
  const tangent = cw ? [-Math.sin(rad(to)), Math.cos(rad(to))] : [Math.sin(rad(to)), -Math.cos(rad(to))]
  const large = Math.abs(to - from) > 180 ? 1 : 0
  const arc = `|${color}/${width} M${fmt(start[0])} ${fmt(start[1])}A${r} ${r} 0 ${large} ${cw ? 1 : 0} ${fmt(end[0])} ${fmt(end[1])}`
  return `${arc}; ${head(end, tangent, length, half, headColor)}`
}

/**
 * A straight arrow from (x0, y0) to its tip (x1, y1): the shaft stops at the
 * base of the head, whose axis is the shaft's.
 */
export function lineArrow(x0, y0, x1, y1, { color = 'blue', headColor = color, width = 1.5, length = 3.5, half = 2.25 } = {}) {
  const d = Math.hypot(x1 - x0, y1 - y0)
  const dir = [(x1 - x0) / d, (y1 - y0) / d]
  const base = [x1 - dir[0] * length, y1 - dir[1] * length]
  return `|${color}/${width} M${fmt(x0)} ${fmt(y0)}L${fmt(base[0])} ${fmt(base[1])}; ${head(base, dir, length, half, headColor)}`
}

/**
 * A straight arrow with an open head, from (x0, y0) to its tip (x1, y1): the
 * shaft runs to the tip, and the two legs of the head are symmetric about it.
 */
export function chevronArrow(x0, y0, x1, y1, { color = 'blue', width = 1.5, length = 3, half = 3 } = {}) {
  const d = Math.hypot(x1 - x0, y1 - y0)
  const dir = [(x1 - x0) / d, (y1 - y0) / d]
  const n = [-dir[1], dir[0]]
  const leg = side => `${fmt(x1 - dir[0] * length + side * n[0] * half)} ${fmt(y1 - dir[1] * length + side * n[1] * half)}`
  return `-${color}/${width} M${fmt(x0)} ${fmt(y0)}L${fmt(x1)} ${fmt(y1)}M${leg(1)}L${fmt(x1)} ${fmt(y1)}L${leg(-1)}`
}

// ── Verification ─────────────────────────────────────────────────────────

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]]
const len = v => Math.hypot(v[0], v[1])
const unit = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l] }
const cross = (a, b) => a[0] * b[1] - a[1] * b[0]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1]
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

/** Centre of the circular arc p0 -> p1 of radius r (SVG endpoint parameters). */
function arcCentre(p0, p1, r, large, sweep) {
  const chord = len(sub(p1, p0))
  const radius = Math.max(r, chord / 2)
  const m = mid(p0, p1)
  const h = Math.sqrt(Math.max(0, radius * radius - (chord / 2) ** 2))
  const u = unit(sub(p1, p0))
  const side = large === sweep ? -1 : 1
  return [m[0] + side * h * -u[1], m[1] + side * h * u[0]]
}

/** The subpaths of a path: vertices, straightness, and the outward tangent at each end. */
export function subpaths(d) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []
  const out = []
  let i = 0
  let cur = [0, 0]
  let start = [0, 0]
  let path = null
  let command = ''
  let lastControl = null
  const num = () => Number(tokens[i++])
  const add = (to, tanStart, tanEnd, straight) => {
    path.segments.push({ from: cur, to, tanStart: unit(tanStart), tanEnd: unit(tanEnd), straight })
    cur = to
  }
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++]
    const rel = command === command.toLowerCase()
    const point = () => { const x = num(); const y = num(); return rel ? [cur[0] + x, cur[1] + y] : [x, y] }
    switch (command.toUpperCase()) {
      case 'M': { cur = point(); start = cur; path = { segments: [], closed: false }; out.push(path); command = rel ? 'l' : 'L'; lastControl = null; break }
      case 'L': { const p = point(); add(p, sub(p, cur), sub(p, cur), true); lastControl = null; break }
      case 'H': { const x = num(); const p = [rel ? cur[0] + x : x, cur[1]]; add(p, sub(p, cur), sub(p, cur), true); lastControl = null; break }
      case 'V': { const y = num(); const p = [cur[0], rel ? cur[1] + y : y]; add(p, sub(p, cur), sub(p, cur), true); lastControl = null; break }
      case 'C': { const c1 = point(); const c2 = point(); const p = point(); const from = cur; add(p, len(sub(c1, from)) ? sub(c1, from) : sub(c2, from), len(sub(p, c2)) ? sub(p, c2) : sub(p, c1), false); lastControl = c2; break }
      case 'S': { const c1 = lastControl ? [2 * cur[0] - lastControl[0], 2 * cur[1] - lastControl[1]] : cur; const c2 = point(); const p = point(); const from = cur; add(p, len(sub(c1, from)) ? sub(c1, from) : sub(c2, from), len(sub(p, c2)) ? sub(p, c2) : sub(p, c1), false); lastControl = c2; break }
      case 'Q': { const c = point(); const p = point(); const from = cur; add(p, sub(c, from), sub(p, c), false); lastControl = null; break }
      case 'A': {
        const r = num(); num(); num(); const large = num(); const sweep = num(); const p = point(); const from = cur
        const c = arcCentre(from, p, r, large, sweep)
        const turn = v => (sweep ? [-v[1], v[0]] : [v[1], -v[0]])
        add(p, turn(sub(from, c)), turn(sub(p, c)), false); lastControl = null; break
      }
      case 'Z': { if (path && len(sub(cur, start)) > 1e-6) add(start, sub(start, cur), sub(start, cur), true); if (path) path.closed = true; cur = start; lastControl = null; break }
      default: throw new Error(`unsupported path command "${command}"`)
    }
  }
  return out.filter(p => p.segments.length)
}

/** Distance from point p to the triangle t (0 inside it). */
function distanceToTriangle(p, t) {
  const signs = [0, 1, 2].map(k => cross(sub(t[(k + 1) % 3], t[k]), sub(p, t[k])))
  if (signs.every(s => s >= 0) || signs.every(s => s <= 0)) return 0
  return Math.min(...[0, 1, 2].map(k => {
    const a = t[k]; const b = t[(k + 1) % 3]
    const ab = sub(b, a)
    const f = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab)))
    return len(sub(p, [a[0] + ab[0] * f, a[1] + ab[1] * f]))
  }))
}

const TOLERANCE = 0.25

/** The tones an arrow may take: the action blue, the text colour for an affordance, the meaning colours of a trend, paper on a colour fill. */
const ARROW_COLORS = new Set(['blue', 'cur', 'green', 'red', 'paper'])

/**
 * Every arrowhead of the icon must sit on the stroke that carries it: the end
 * of the stroke is the middle of the head's base (or the corner of an open
 * chevron), the head's axis is the tangent of the stroke at that end, and the
 * head is symmetric about it. Tolerance: 0.25 px.
 */
export function lintArrows(shapes, where, scale = 1) {
  const problems = []
  const ends = [] // open stroke ends: { at, out (outward unit tangent), owner }
  const triangles = []
  const chevrons = []
  for (const shape of shapes) {
    if (shape.tag !== 'path') continue
    let paths
    try { paths = subpaths(shape.geometry.d) } catch (error) { problems.push(`${where}: ${error.message}`); continue }
    for (const p of paths) {
      const vertices = [p.segments[0].from, ...p.segments.map(s => s.to)]
      const straight = p.segments.every(s => s.straight)
      if (shape.paint.fill && p.closed && straight && p.segments.length === 3) triangles.push(Object.assign(vertices.slice(0, 3), { color: shape.paint.fill }))
      if (!shape.paint.stroke || p.closed) continue
      const first = p.segments[0]
      const last = p.segments[p.segments.length - 1]
      if (straight && p.segments.length === 2) {
        const [a, k, b] = vertices
        const la = len(sub(a, k)); const lb = len(sub(b, k))
        const cos = dot(unit(sub(a, k)), unit(sub(b, k)))
        if (Math.abs(la - lb) <= 0.3 && cos > -0.65 && cos < 0.65 && la <= 6.5 * scale) { chevrons.push({ corner: k, axis: unit(sub(k, mid(a, b))), owner: p, color: shape.paint.stroke }); continue }
      }
      ends.push({ at: first.from, out: [-first.tanStart[0], -first.tanStart[1]], owner: p, color: shape.paint.stroke })
      ends.push({ at: last.to, out: last.tanEnd, owner: p, color: shape.paint.stroke })
    }
  }
  const say = (kind, at, what) => problems.push(`${where}: ${kind} near ${fmt(at[0])},${fmt(at[1])}: ${what}`)
  for (const t of triangles) {
    // A triangle is the head of the stroke that ends in it or against it (0.75 px);
    // its apex is the vertex that points most along that stroke.
    let best = null
    for (const e of ends) {
      const gap = distanceToTriangle(e.at, t)
      if (gap > 0.75 * scale) continue
      for (let k = 0; k < 3; k++) {
        const base = mid(t[(k + 1) % 3], t[(k + 2) % 3])
        const along = dot(unit(sub(t[k], base)), e.out)
        if (!best || gap < best.gap - 1e-6 || (Math.abs(gap - best.gap) <= 1e-6 && along > best.along)) best = { gap, along, d: len(sub(e.at, base)), e, apex: t[k], b1: t[(k + 1) % 3], b2: t[(k + 2) % 3], base }
      }
    }
    if (!best || Math.max(len(sub(t[0], t[1])), len(sub(t[1], t[2])), len(sub(t[2], t[0]))) > 7.5 * scale) continue // a shape, not a head
    const { e, apex, b1, b2 } = best
    if (best.along <= 0) continue // the stroke leaves the triangle: not its head
    if (len(sub(e.at, apex)) < best.d) continue // the stroke ends at a corner of a shape, not at the base of a head
    if (!ARROW_COLORS.has(e.color)) say('arrow', apex, `an arrow is ${[...ARROW_COLORS].join(', ')}, not ${e.color}`)
    if (t.color !== e.color) say('arrowhead', apex, `the head is ${t.color} and its shaft is ${e.color}: an arrow has one colour`)
    if (best.d > TOLERANCE) say('arrowhead', apex, `the stroke ends ${fmt(best.d)} px from the middle of the head's base`)
    if (Math.abs(cross(sub(apex, e.at), e.out)) > TOLERANCE) say('arrowhead', apex, `the tip is ${fmt(Math.abs(cross(sub(apex, e.at), e.out)))} px off the tangent of the stroke`)
    if (Math.abs(len(sub(apex, b1)) - len(sub(apex, b2))) > TOLERANCE || Math.abs(dot(sub(b1, b2), e.out)) > TOLERANCE) say('arrowhead', apex, 'the head is not symmetric about the stroke')
  }
  for (const c of chevrons) {
    const near = ends.filter(e => e.owner !== c.owner && len(sub(e.at, c.corner)) <= 1.25 * scale).sort((a, b) => len(sub(a.at, c.corner)) - len(sub(b.at, c.corner)))[0]
    if (!near || dot(near.out, c.axis) <= 0) continue
    if (!ARROW_COLORS.has(near.color)) say('arrow', c.corner, `an arrow is ${[...ARROW_COLORS].join(', ')}, not ${near.color}`)
    if (near.color !== c.color) say('chevron head', c.corner, `the head is ${c.color} and its shaft is ${near.color}: an arrow has one colour`)
    if (Math.abs(cross(sub(near.at, c.corner), c.axis)) > TOLERANCE) say('chevron head', c.corner, `the shaft ends ${fmt(Math.abs(cross(sub(near.at, c.corner), c.axis)))} px off the axis of the head`)
    if (Math.abs(cross(near.out, c.axis)) > 0.14) say('chevron head', c.corner, 'the head does not point along the shaft')
  }
  return problems
}
