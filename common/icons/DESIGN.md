# Kubuno Office icon set - design specification

This folder is the single source of truth of every command icon of the Office
module (ribbons, toolbars, context menus, side panels, dialogs, status bars,
backstage), for the web and for the desktop. The logos of the module and of its
sub-modules are **not** part of this set and are never redrawn here.

The reference of the style is the coloured Paste icon: a flat object, drawn with
few colours, where the colour says what the command is about.

## 1. Architecture

```
common/icons/
  DESIGN.md            this document
  src/palette.mjs      the colour tokens (light value, dark value, meaning)
  src/dsl.mjs          the drawing language: parser, SVG and JSX writers, lint
  src/parts.mjs        the shared keyline objects (sheet, board, calendar, badges...)
  src/sets/NN-*.mjs    the icons, one file per family
  desktop.json         which icons each desktop crate embeds
  build.mjs            the generator
  svg/16, svg/24       generated: plain SVG files (light palette)
  manifest.json        generated: name, family, component, files
  preview/             generated: the contact sheet (light and dark, 16/24/32)
```

Nothing but `src/` and `desktop.json` is edited by hand. `node build.mjs`
(`npm run icons` in `web/`) regenerates every consumer:

- `web/src/icons/generated.tsx` and `web/src/icons/tokens.css`: one React
  component per icon (`<PasteIcon size={16} />`), colours as CSS variables;
- for each target of `desktop.json`: `assets/icons/{light,dark}/<name>.svg` and
  `src/resources/icons.kbres` in the crate (`kbres:ico_<name>`,
  `ico_<name>_dark`, `_large` for the 24 px master).

`node build.mjs --check` (`npm run icons:check`) fails when a generated file is
not up to date. A component never carries its own SVG markup for a command icon.

## 2. Grid and keylines

- **Master: 16 x 16**, drawn for the pixel grid at 100 %. Twenty-eight icons used
  as large ribbon buttons have a second **24 x 24** master, selected from a
  rendered size of 20 px.
- 1 px of **clear space** on each side: the live area is 14 x 14 (x, y from 1 to
  15). Only a corner modifier may touch the edge.
- **Keyline shapes** (all in `parts.mjs`, never redrawn):
  - sheet (portrait paper): 10 x 13, folded top-right corner of 3 px;
  - board / panel / window (landscape): 13 x 11 or 13 x 13, radius 1;
  - disc (status, badge): radius 7 for a status icon, 3.5 for a badge;
  - square object: 12 x 12 or 13 x 13, radius 1.
- **Optical alignment**: a glyph is centred on its ink, not on its box; arrows
  and triangles are shifted half a pixel toward their point.

## 3. Strokes, corners, fills

- Two stroke weights only: **1 px** (detail, outlines) and **2 px** (letterforms,
  main gesture). A 1.5 px stroke is allowed for a glyph drawn in negative on a
  colour fill, where 1 px would close up.
- A 1 px stroke sits on **half-pixel** coordinates, a 2 px stroke and every fill
  on **whole** pixels: no edge is ever anti-aliased at 100 %. The lint of
  `dsl.mjs` rejects a rectangle that breaks this rule.
- Round caps and joins for free strokes; **butt** caps for rules, text lines and
  grid lines (they must end on a pixel).
- Corner radius: 1 px on containers, 0 on cells and bars, full on discs.
- No gradient, no shadow, no opacity, no transform, no `<text>` (the desktop
  renderer has none): letters and digits are drawn as paths.

## 4. Colour

Every colour is a token of `palette.mjs`; a definition never writes a literal.

| Token  | Light   | Dark    | Meaning |
|--------|---------|---------|---------|
| blue   | #2b579a | #5b9be6 | the subject: text, document, structure, selection |
| sky    | #41a5ee | #41a5ee | secondary tone of a blue subject: content lines, links, direction |
| amber  | #ffb900 | #ffb900 | clipboard, highlight, attention, folder, favourite |
| green  | #107c41 | #35a868 | add, accept, run, values and money |
| red    | #d83b01 | #f0623a | delete, reject, stop, error |
| purple | #8764b8 | #a98be0 | people, comments, review, automation |
| ink    | #605e5c | #d2d0ce | neutral glyph on the surface: letterforms, tools, mechanics |
| edge   | #8a8886 | #8a8886 | outline of a paper or container that is only the context |
| text   | #605e5c | #605e5c | neutral glyph on paper (never flips) |
| mark   | #605e5c | #605e5c | neutral glyph on a colour fill |
| rule   | #c8c6c4 | #c8c6c4 | placeholder lines on paper |
| paper  | #ffffff | #f3f2f1 | paper, and glyphs drawn on a colour |
| cur    | currentColor | currentColor | affordances: the colour of the surrounding text |

Rules of use:

1. **One accent per icon**, two at most (the subject and its modifier). Neutral
   tokens do not count.
2. The **subject** of the command is blue; what is only its **context** is
   outlined with `edge`. A sheet is blue when the command is about the document,
   grey when the document is only where something happens.
3. **Green adds, red removes.** In a table, the row or column that is inserted
   is a green band with a plus, the one that is deleted a red band with a cross.
4. **Amber** marks what is held, highlighted or needs attention; **purple** what
   belongs to people and review (comments, tracked changes, sharing, macros).
5. Data series always come in the order sky, green, amber.
6. **Affordances** (chevrons, close, plus, minus, check, plain arrows, grips,
   spinner, maximise and restore) are one tone, `cur`: they belong to the
   control, not to the content.
7. **Status** icons are a filled disc (or triangle, octagon) in the meaning
   colour with the glyph in `paper`.

## 5. Modifiers

- **Create / remove**: a bare green plus or red minus in the lower-right corner
  (centre 12, 12, 5 px wide, 2 px stroke); the base object is cut so that the
  corner is free (`sheetCut`, `calendarCut`).
- **State** (checked, blocked, pending, searched, exported): a disc badge of
  radius 3.5 at the same corner, glyph in `paper`.
- A modifier never changes the base object: `file`, `file-add`, `file-check`
  share the same sheet.

## 6. Metaphors

One object per concept, reused everywhere:

| Concept | Object |
|---------|--------|
| document, page | sheet with a folded corner |
| clipboard commands | amber board with a clip; the pasted sheet in front |
| text formatting | the letter itself in ink, the effect in blue |
| paragraph | ink text lines; the blue mark shows what moves (arrow, triangle) |
| table | blue header band, sky rules; cells as plain grey grid when they are context |
| picture | landscape frame, sky, green hill, amber sun |
| chart | sky / green / amber series on an ink axis |
| comment, review | purple bubble |
| people | purple bust |
| folder, favourite, tag | amber |
| link | sky chain |
| search, zoom | blue lens, ink handle |
| settings, tools | ink gear, wrench |
| time | calendar with a red binding, clock with blue hands |
| run, play | green triangle |
| stop, delete | red |
| lock, protection | amber padlock, blue shield |
| project task, milestone | blue bar, blue diamond |

A new icon first looks for its object in this table and in `parts.mjs`.

## 7. Dark surfaces

- Tokens with a dark value get lighter and slightly less saturated; paper turns
  to #f3f2f1 so that it does not glare; `text`, `mark`, `rule` and `edge` do not
  change because they are always seen against paper or mid-grey.
- Web: `tokens.css` defines the variables for `[data-oi-theme="light"]` and
  `[data-oi-theme="dark"]`; `icons/theme.ts` mirrors the colour scheme of the
  host on the root element. A surface that is dark by design sets the attribute
  itself, or provides `IconThemeContext` (the Script workspace), which also
  reaches portalled menus.
- Desktop: one SVG per theme (`ico_<name>` and `ico_<name>_dark`).

## 8. One-tone rendering

On a saturated surface (title strip, accent button, selected item) a coloured
icon would clash. `tone="mono"` renders the same drawing as a single silhouette
in `currentColor`: `paper` and `mark` shapes are cut out, everything else is
filled. An icon must stay readable in this mode; this is checked on the contact
sheet of the harness.

## 9. Drawing language

A definition is a list of shapes separated by `;`, each `<paint> <geometry>`.

| Paint | Result |
|-------|--------|
| `blue` | fill |
| `paper-blue` | fill, then 1 px outline |
| `-blue` | 1 px stroke, round caps |
| `\|blue` | 1 px stroke, butt caps |
| `=blue` | 2 px stroke, round caps |
| `#blue` | 2 px stroke, butt caps |
| `-blue/1.5` | explicit width |
| `\|blue:1,1` | dashes |
| `blue!` | even-odd fill |

Geometry: `r x y w h [radius]`, `c cx cy r`, or a path starting with `M`.
An icon with a large master is written `{ s: '...', l: '...' }`.

## 10. Adding an icon

1. Name it after what it **means** (`row-insert-above`), never after its shape.
2. Find its object in section 6; build it from `parts.mjs`.
3. Add it to the family file in `src/sets/`, run `npm run icons` in `web/`.
4. Check it in `preview/contact-sheet.html` at 16 px, light and dark, then in
   one-tone.
5. To use it on the desktop, add its name to the target in `desktop.json`.

## 11. Desktop status

`desktop.json` lists no crate yet. The desktop framework draws an image icon
(`kbres:` SVG) in the ribbon on Windows only: off Windows an icon read from a
file draws nothing, and a resource has no per-theme variant. The Documents
window therefore keeps the glyph names of the framework until the framework
renders these SVG files on every system; the generator side is ready (add the
crate and its icon names to `desktop.json`).
