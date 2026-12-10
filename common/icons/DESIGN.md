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
  desktop.json         the desktop crates that embed icons (which ones: read from their views)
  build.mjs            the generator
  svg/16, svg/32       generated: plain SVG files (light palette)
  manifest.json        generated: name, family, component, files
  preview/             generated: the contact sheet (light and dark, 16/24/32)
```

Nothing but `src/` and `desktop.json` is edited by hand. `node build.mjs`
(`npm run icons` in `web/`) regenerates every consumer:

- `web/src/icons/generated.tsx` and `web/src/icons/tokens.css`: one React
  component per icon (`<PasteIcon size={16} />`), colours as CSS variables;
- for each target of `desktop.json`: `assets/icons/{light,dark}/{16,32}/<name>.svg`
  and `src/resources/icons.kbres` in the crate - the icons its views name
  (`{Res paste, Source=icons}`), in every drawing they have (section 11).

`node build.mjs --check` (`npm run icons:check`) fails when a generated file is
not up to date. A component never carries its own SVG markup for a command icon.

## 2. Grid and keylines

- **Master: 16 x 16**, drawn for the pixel grid at 100 %. It is the icon of
  every small button, menu, panel and dialog, and it scales to 150 % and 200 %
  on the pixel grid (a 1 px stroke on a half-pixel becomes 1.5 or 2 px with both
  edges on whole pixels).
- **Large drawing: 32 x 32**, for the icons shown by large ribbon buttons (see
  "Large ribbon buttons" below). The component shows it from a rendered size of
  24 px; 24 px is the 32 px drawing at 75 %.
- 1 px of **clear space** on each side: the live area is 14 x 14 (x, y from 1 to
  15). Only a corner modifier may touch the edge.
- **Keyline shapes** (all in `parts.mjs`, never redrawn):
  - sheet (portrait paper): 10 x 13, folded top-right corner of 3 px;
  - board / panel / window / slide (landscape): 13 x 9 to 13 x 13, radius 1;
  - disc (status, badge): radius 7 for a status icon, 3.5 for a badge;
  - square object: 12 x 12 or 13 x 13, radius 1.
- **Optical alignment**: a glyph is centred on its ink, not on its box; arrows
  and triangles are shifted half a pixel toward their point.

## 3. Strokes, corners, fills

One stroke system for the whole set, three weights, each with one role:

| Weight | Role | Placement |
|--------|------|-----------|
| 1 px   | structure: outlines of papers and containers, text lines, grid lines, connectors | centre on a half-pixel |
| 1.5 px | glyphs: letterforms, arrows, checks, symbols, free curves | diagonals and curves; a straight stem is centred on a quarter-pixel so that its edges fall on pixels |
| 2 px   | solid bars: plus and minus modifiers, underline and strike bars, handles | centre on a whole pixel (drawn as a fill) |

- No other weight exists. The lint of `dsl.mjs` rejects a rectangle that is
  off the grid.
- Round caps and joins for glyphs; **butt** caps for structure and bars (they
  must end on a pixel).
- Corner radius: 1 px on containers, 0 on cells and bars, full on discs.
- No gradient, no shadow, no opacity, no transform, no `<text>` (the desktop
  renderer has none): letters and digits are drawn as paths.

### Large ribbon buttons

A large ribbon button shows its icon at **32 px**, in every editor, and **every
icon shown by a large button has its own 32 px drawing**, written next to its
16 px master: `{ s: '...', l: '...' }`. There is no exception: a letter, a
symbol or a plain arrow is redrawn too, because its 16 px strokes doubled are
too heavy at that size.

- Same palette, same metaphor, **same silhouette** as the 16 px master: the
  user must recognise the icon when a group collapses from large to small. The
  large drawing adds what 16 px cannot carry (text lines on a sheet, the rules
  of a table, the hole of a clip, the gridlines of a chart), never another
  object.
- Weights at 32 px are lighter, relative to the size, than the 16 px ones:

  | Role | 16 px | 32 px |
  |---|---|---|
  | Structure (outlines, frames, axes) | 1 px | 2 px, on whole pixels |
  | Detail (text lines, table rules, gridlines) | 1 px | 1 px, as whole-pixel rectangles |
  | Glyphs (letters, symbols, arrows, chain links) | 1.5 px | 2 px |
  | Marks (check, cross, plus and minus bars) | 1.5 to 2 px | 3 px |

  So a glyph is 1/16 of the icon instead of 1/11, and the detail lines are
  half the weight of the frame that holds them: that is where the air comes
  from. Solid shapes (a play triangle, a tag, a quote mark) have no stroke to
  lighten; they are redrawn on the 32 px grid with the detail they can carry.
- Radius 2 on containers, clear space 2 px.
- Arrows follow the arrow rules: one colour, and the head comes from
  `lineArrow`, `arcArrow` or `chevronArrow` (open head), never placed by eye.
  The arrow check runs on the 32 px drawings with its distances doubled.

`npm run icons:check` fails when an icon shown by a `size: 'large'` ribbon
item has no 32 px drawing, or when that item asks for another size than 32.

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

### Family treatments

No icon is a bare outline by accident. Each family that is mostly neutral has a
stated treatment:

| Family | Treatment |
|--------|-----------|
| Character format (bold, italic, underline, strikethrough, sub/superscript, case, size) | the sample letter is ink; whatever the command adds to it is blue (the underline bar, the strike bar, the small digit, the size arrow). Bold and Italic are the letter alone, as in every office suite: a colour there would read as the font colour command, which is the letter with a colour bar. |
| Paragraph alignment | four text lines alternating ink and blue; the blue lines are the ones whose position shows the alignment |
| Indents, spacing, sorting | text lines or letters in ink, the movement (triangle, arrow) in blue; the sorted bars are sky so that the arrow stays the only blue |
| Symbols (hash, percent, omega, sigma, parentheses, infinity, function) | the symbol is the subject of the command: blue |
| History and rotation (undo, redo, refresh, rotate, reset, history) | one blue curved arrow, shaft and head in the same tone |
| Tables and cells | blue header or frame when the table is the subject; grey cells when they are the context of a green insertion or a red deletion |
| Slides and guides | the slide is a landscape paper; guides are sky lines across it |
| Strokes and connectors | the stroke itself is blue, the shapes it joins are blue blocks, the connector is ink |
| Affordances (chevrons, close, plus, minus, check, grips) | one tone, the colour of the surrounding text: they belong to the control |

### Arrows

An arrow is one object: its shaft and its head have **one colour**, in the light
and in the dark palette. Three tones exist, each with a reason:

- **blue**, the tone of the subject, for every arrow that is the action of the
  command (undo, redo, rotate, refresh, history, sort, replace, export, compare,
  connectors with a head): the arrow is what the command does;
- **the text colour** (`cur`) for the plain arrows of the affordance family
  (arrow-up, arrow-corner, maximise...), which belong to the control like
  chevrons do;
- **green or red** only where the direction itself is the value (trend up,
  trend down), and **paper** for an arrow drawn on a colour fill.

Never an ink shaft with a blue head, never a head of another tone.

The head is placed by geometry, not by eye (`arcArrow` and `lineArrow` of
`src/arrows.mjs`, re-exported by `parts.mjs`):

- the axis of the head is the tangent of the stroke at its end (the axis of the
  shaft for a straight arrow);
- the head is symmetric about that axis;
- the centreline of the stroke meets the middle of the head's base, and the
  stroke stops there: no overlap past the head, no gap;
- values are computed first and kept to 0.01 px; nothing is snapped on one side
  only. A straight shaft sits on the half-pixel (1 px, 1.5 px on a quarter) or
  on the whole pixel (2 px).

`npm run icons:check` verifies all of this on every icon, hand-drawn heads
included (`lintArrows`): a filled head against a stroke end, or an open
chevron head at the end of a shaft, fails the build when the stroke ends more
than 0.25 px from the middle of the base, when the tip is more than 0.25 px off
the tangent, when the head is not symmetric, or when head and shaft differ in
colour or use a tone outside the list above.

## 5. Modifiers

- **Create / remove**: a bare green plus or red minus in the lower-right corner
  (centre 12, 12, 5 px wide, 2 px stroke); the base object is cut so that the
  corner is free (`sheetCut`, `calendarCut`).
- **State** (checked, blocked, pending, searched, exported): a disc badge of
  radius 3.5 at the same corner, glyph in `paper`.
- **Knock-out**: where a badge overlaps the base object, the object is cut
  out around the badge, following the badge's shape with a gap of 1 px (2 px
  on the 32 px grid): the shape of the badge enlarged by the gap is painted
  `cut` just before the badge. A `cut` shape erases what is painted before it,
  so the gap shows whatever the icon sits on, in the light and the dark theme
  and on a hovered or pressed button. A badge is never laid on a `paper` pad:
  a pad that leaves the object shows as a light square on a dark surface.
  The knock-out shapes of a drawing follow each other; the build checks it.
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
| slide | landscape paper; new slide = slide with the green plus |
| guide | sky line across a grey slide |
| transition, animation | speed lines in blue before the slide or the star |
| insert / delete cells, rows, columns | grey grid with a green band and plus, or a red band and cross |
| group, outline level | blue bracket along grey rows or columns; expand and collapse are a blue box with plus or minus |
| stroke weight, style | blue lines of growing weight, or solid, dashed, dotted |
| connector | two blue blocks joined by an ink line (elbow or straight) |
| order (forward, backward) | the blue square is the object that moves, the grey one stays |
| export | the object with a blue arrow leaving its lower right corner |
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
- Desktop: one SVG file per theme, declared as the variants `<name>` and
  `<name>.theme-dark` of one resource; the framework paints the one of the
  current theme and follows a theme switch (section 11).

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
| `cut`, `-cut/3.5` | knock-out: erases what is painted before it (fill or stroke) |

Geometry: `r x y w h [radius]`, `c cx cy r`, or a path starting with `M`.

## 10. Adding an icon

1. Name it after what it **means** (`row-insert-above`), never after its shape.
2. Find its object in section 6; build it from `parts.mjs`.
3. Add it to the family file in `src/sets/`, run `npm run icons` in `web/`.
4. Check it in `preview/contact-sheet.html` at 16 px, light and dark, then in
   one-tone.
5. To use it on the desktop, name it in the view (`SmallIcon="{Res <name>,
   Source=icons}"`) and run `npm run icons`: the generator embeds what the
   views name.

## 11. Desktop

The desktop apps show the same drawings as the web, from the same definitions.
Nothing is copied by hand: `desktop.json` lists the crates, and for each one the
generator reads the views (`.kbview`, `.kbcontrol`) and embeds the icons they
name.

```json
{ "targets": [ { "crate": "desktop/common/kubuno-office-documents-ui", "set": "icons", "views": ["src/views", "src/pages"] } ] }
```

- `set` is the name of the resource file (`src/resources/icons.kbres`) and the
  `Source` of the references: `SmallIcon="{Res paste, Source=icons}"`. The name
  of an icon is the same on the web and on the desktop (`paste`, `align-left`).
  An optional `icons` list adds icons that only code names.
- For each icon the generator writes up to four files and declares them as the
  **variants** of one resource (framework `desktop-v0.1.15-alpha`,
  `kubuno_desktop::resources::variant`):

  | Entry | File | Shown |
  |---|---|---|
  | `paste` | `assets/icons/light/16/paste.svg` | light theme, below 24 DIP |
  | `paste.theme-dark` | `assets/icons/dark/16/paste.svg` | dark theme, below 24 DIP |
  | `paste.size-32` | `assets/icons/light/32/paste.svg` | light theme, from 24 DIP (large ribbon buttons) |
  | `paste.size-32.theme-dark` | `assets/icons/dark/32/paste.svg` | dark theme, from 24 DIP |

  A dark file exists only where it differs from the light one, a 32 px file only
  for the icons that have a 32 px drawing. The view never names a variant: the
  framework picks the drawing for the theme and the size it paints at, and
  repaints with the other one when the theme changes.
- The files carry the literal colours of `palette.mjs` for their theme; `cur`
  stays `currentColor`, which the framework resolves to the colour of the
  control. The framework renders them with its own SVG renderer, identically on
  Windows, Linux and macOS, at the device pixel size (100 %, 150 %, 200 %).
- A small ribbon item shows its icon at 16 DIP, a large one at 32 DIP.
- A ribbon group names the icon that stands for the group (`<RibbonGroup
  Icon="{Res caption, Source=icons}">`): it is what the group shows, at 32 DIP,
  once folded into a button for lack of room. It is the metaphor of the group,
  not its first command's (Captions: a captioned picture; Index: entries and
  their pages; Citations: the book; Table of authorities: the scales), and it
  needs a 32 px drawing.
- `npm run icons:check` fails when a view names an icon that does not exist,
  when a `Size="Large"` ribbon element or a ribbon group shows an icon without
  a 32 px drawing, and when an asset or `icons.kbres` is not up to date (or is
  left over).
- The resource file is generated, but it is an ordinary `.kbres`: the Visual
  Studio resource editor opens it and shows every drawing; the designer's
  resource picker writes the same `{Res name, Source=icons}` reference.

Wired so far: Kubuno Documents (every ribbon command, the Backstage and the
find bar). The quick access toolbar (Save, Undo, Redo) keeps the framework's
one-tone glyphs: it sits on the accent band of the title bar, where the web
renders its icons one-tone too (section 8).
