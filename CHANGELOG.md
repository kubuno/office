# Changelog

All notable changes to **kubuno-office** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this
project adheres to [Semantic Versioning](https://semver.org/). Entries are added under
`[Unreleased]` **as the change is made**; `_tools/release.sh` stamps them under the version
number at release time, and CI publishes that section as the GitHub Release notes.

## [Unreleased]

## [0.1.10] - 2026-12-10

### Added
- Desktop: the ribbon of Kubuno Documents adapts to the width of the window step by step. Before a group folds into a button, the least used groups of the tab first hide the labels of their small buttons, then turn their large buttons into small ones; a group folds only when that is not enough, and nothing folds in a wide window. A folded group shows an icon that stands for the group (Captions, Index, Citations, Table of authorities… each has its own), and the icon set gains the 32 px drawings they need (paragraph mark, find, header, text box, margins, footnote, caption, index, scales, quick styles).
- Desktop: in the ribbon of Kubuno Documents, the menu buttons that stood as a lone icon among labelled buttons (Cover page, Margins, Table of contents, Date and time, Symbols, Next footnote, Text tools) show their label, a group folded for lack of room is a button carrying the group's name, the label of "Insert a footnote" no longer runs into its icon, and the zoom percentage of the status bar is clear of the window's resize grip.
- Desktop: Kubuno Documents shows the multicolour icons of the web editor - the same drawing for the same command - in its ribbon, its Backstage and its find bar, on Windows, Linux and macOS, with the light or the dark palette of the current theme (it follows a theme switch) and the dedicated 32 px drawing on large buttons. The icons come from the single icon set of the module: `npm run icons` now reads the views of a desktop crate, writes the SVG files they need (light and dark, 16 and 32 px) with their resource declarations, and `npm run icons:check` fails when a view names an unknown icon, when a large button has no 32 px drawing or when a generated desktop file is out of date. Requires the desktop framework `desktop-v0.1.15-alpha`.
- Office icon set: `common/icons` is now the single source of every command icon of the module (400 icons on a 16 px pixel grid, sharp at 150 % and 200 %, with a 32 px drawing for large ribbon buttons), with its design specification (`common/icons/DESIGN.md`: palette, grid, keylines, stroke rules, metaphors, dark surfaces) and a generator (`npm run icons` in `web/`, `npm run icons:check` to verify) that writes the web components, the plain SVG files and a contact sheet, and can write the resources of a desktop crate.
- Desktop: Kubuno Documents runs on Linux and macOS (the same window as on Windows: ribbon, rulers, paginated pages, editing). Text is measured and painted by the portable text engine; documents set in Arial, Times New Roman, Courier New, Calibri or Cambria use the metric-compatible open families (Liberation, Carlito, Caladea) when the system lacks them, so the pages break like on Windows. Copy and paste use the system clipboard (private format, HTML, text, PNG images and image files); dates follow the local time zone and the UI language.
- Desktop: `KUBUNO_DOC_MEASURE=portable` makes the Windows app measure with the portable text engine instead of DirectWrite (to compare layouts across systems).
- **Demo mode** (`KUBUNO_DEMO_MODE=1`, set by the core on a public demo). A font can no longer be imported from a third-party address: the request is refused with HTTP 403 ("Disabled in the demo") and the fonts screen only offers fonts from the drive. New `GET /office/demo` endpoint reports the flag to the web UI.

### Changed
- Documents: several commands show an icon closer to what they do, in the desktop ribbon and, where the command exists there, in the web editor: the task list (a checked list instead of a ticked box that looked like a pressed toggle), paragraph shading (the paint bucket instead of the format painter) and page borders (the borders icon instead of a dashed selection). Desktop only: Insert a caption (a captioned picture), Insert a citation (quotation marks), Mark citation (the scales of the table of authorities), Insert a footnote / an endnote (the note icons), Next footnote, Show notes, Details, Text tools, Paste without formatting and Macros.
- Web: every large ribbon button has its own icon drawing made for that size (63 icons), with lighter strokes and more detail than the small icon enlarged: lined sheets, ruled tables, chart gridlines, finer letters and arrows.
- Web: large ribbon buttons show their icon at the same size, 32 px, in every editor (several editors used 15 to 24 px).
- Web: all command icons of the nine editors (ribbons, toolbars, context menus, side panels, dialogs, status bars, backstage) are redrawn in the coloured style of the Paste icon. Colour now carries meaning: blue for the document and its structure, green for adding, red for deleting, amber for the clipboard and highlights, purple for comments and review. The icons follow light and dark themes, and turn to a single tone on coloured title strips. The logos of the module and of its editors are unchanged.
- Web: commands that shared a generic glyph in Spreadsheets, Presentations, Diagrams, Data, Maths, Whiteboard and Projects have their own icon too (inserting and deleting cells, grouping rows and columns, borders, paste special, new slide, guides, transitions and animations, picture filters and export, stroke weight and style, connectors, object order and size, sub-tasks). Large ribbon buttons use the same drawing as small ones, with one stroke weight system.
- Web: Documents commands that shared a generic glyph have their own icon (line spacing, first-line and hanging indents, heading numbering, margins, page width, drop cap, signature line, word count, text to table and back, inserting and deleting table rows and columns, merging and splitting cells, splitting a table).
- Desktop: Kubuno Documents is built on the desktop framework 0.1.13-alpha, and its window (views, ribbon, page canvas, rulers, document painter, resources) moved from the Windows crate to the portable `kubuno-office-documents-ui` crate, so the Linux and macOS apps run the same code as Windows. The Windows app is unchanged (it keeps its splash screen, manifest and icon).

### Fixed
- Web: icons with a badge (plus, minus, cross, export arrow) no longer show a light square behind the badge in the dark theme or on a hovered button; the icon is cut out around the badge instead.
- Web: arrowheads of curved arrows (undo, redo, rotate, reset, refresh, history, replace picture) sat beside their arc; they are now centred on it and point along it. Every arrow has one colour, shaft and head alike (sort, compare, replace, workflow arrows are blue instead of grey). The icon check now fails on a misplaced or two-tone arrowhead.
- `build_kbpkg.sh` no longer fails on Windows (Git Bash) with "Système non pris en charge : Windows_NT": the `OS` environment variable that Windows sets is now recognised (as are MINGW/MSYS/Cygwin `uname` values) and maps to the `windows` target.

## [0.1.9] - 2026-12-10

### Added
- Mobile: the reader and the editor now draw the formatting inside a paragraph (bold, italic, underline, strikethrough, text colour, highlight, links) as inline runs, in paragraphs, list items and quotes, instead of one look per block. Up to 10 runs per block keep their own look; the text of any further run is appended to the tenth.
- Mobile: the block editor's text is a multiline field (it was a single line with a preview below): Enter inserts a line break, the text is written into the paragraph as you type, and a "Rétablir" button (with the new RotateCcw icon) puts back the text the block was opened with. Paragraphs that hold line breaks can now be edited.
- Mobile: Kubuno Documents is now a working Rust app (it was a layout stub). It signs in through the core's shared screens and talks to the Office module: the document list (Recents, Browse with All / Starred / Shared / Trash, Templates), search and sorting; creating a document (blank or from a template) or importing a Word / OpenDocument file; renaming, starring, duplicating, trashing, restoring and deleting for good; a reader for the body (headings, paragraphs, nested lists, quotes, code, tables, images); an editor working block by block (text, bold, italic, underline, headings, bullet and numbered lists, insert and delete a block) with the editing session, guarded saving and the "your version or the server's" choice on a conflict; export to DOCX / ODT (saved or sent through the system share sheet) and writing back to the original file; sharing by public link and with people; and an offline copy of the lists and of the last opened documents.
- Mobile: `mobile/android/build-apk.sh` builds the APK with the Java glue the file picker needs, and the Android crate declares it (`has_code`, `KubunoActivity`, `singleTop`).
- Mobile: a `render_scenes` example (feature `preview`) renders the main screens with sample documents, without a server or a device.

### Fixed
- Desktop: Building a desktop `.rsproj` with MSBuild / Visual Studio on Windows no longer fails with an output filename collision: a `desktop/Directory.Build.props` passes `--exclude` to the workspace-wide cargo build so the Linux and macOS entry points, which share the Windows binary name, are not compiled there.
- Diagrams and Presentations (Windows): « Nouveau diagramme » / « Nouvelle présentation » on the start page (and « Nouveau » in the File menu) did nothing visible without a signed-in account. The new window it spawned was launched with no arguments, so it landed on the start page again. It is now launched with `--new` and opens a blank diagram (or a new presentation) straight in the editor.

### Changed
- Visual Studio web projects (`.esproj`) now reference `Kubuno.Web.Sdk` 1.0.2, the version shipped with the Kubuno Visual Studio extension, which removes the MSB4240 conflicting-version warning when building a solution.
- Rust projects now build with `Kubuno.Rust.Sdk` 1.1.2, which fixes the workspace build arguments being passed to cargo as a single argument.
- Mobile app built on the Kubuno mobile crates 0.1.6-alpha.
- Desktop app built on kubuno-desktop 0.1.10-alpha: the ribbon's inline galleries (e.g. Styles in Documents) now shrink to as few as three items before their group folds into a drop-down, and colour glyphs are drawn by the shared renderer. The splash screen is centred on the screen.
- Mobile client now depends on core's mobile crates through the published `mobile-v0.1.1-alpha` tag, so the repository builds on its own.
- Mobile app: the shared-renderer app descriptor sets the new optional `on_event` / `view_index` hooks explicitly, so it compiles against the published renderer.

- **Desktop framework updated to `desktop-v0.1.7-alpha`**, which adds the portable renderer and paint types (Canvas v2) and provides the shared dialogs, file dialogs, zoom
  control, start page and avatar stack the desktop apps now use.
  The other Office desktop apps now name the framework's portable colour type in their controls, and the Spreadsheets pictures are decoded into device-independent images; nothing changes on screen.
- **Office desktop apps: the questions, file pickers, status bar zoom, start page and presence avatars are the shared
  Kubuno controls.** Documents, Spreadsheets, Presentations, Diagrams, Projects, Maths and Whiteboard no longer carry
  their own copies: confirmations and one-line questions use the framework's `ConfirmBox` / `InputBox`, the Open/Save
  dialogs its `OpenFileDialog` / `SaveFileDialog`, the status bar its `<ZoomControl>`, the Diagrams and Presentations
  backstage home its `<StartPage>`, and the people editing with you its `<AvatarStack>`. Visible differences: in a
  question every answer now sits on the right of the button bar (Diagrams' « Don't save » used to be on the left);
  answers typed in a one-line question are trimmed of surrounding spaces; the Diagrams and Whiteboard zoom tooltips are
  now translated (they were always in French); avatar initials take the first letters of the first two words (« Jean
  Paul Sartre » shows « JP », not « JS ») and also split on « . », « @ », « - » and « _ »; hovering the « +N » chip
  lists the names it hides. Diagrams now behaves like the other editors when its recovery or conflict question is
  closed without an answer: the copy kept on this PC is restored, and a conflict stays unresolved (it used to discard
  the local copy and take the server's version).
- **Documents desktop now builds and runs natively on Linux and macOS, not only Windows.** The parts of the app
  that spoke to the operating system directly are now written per OS: text is measured with DirectWrite on Windows
  and with the framework's portable text engine on Linux and macOS; pictures are decoded with WIC on Windows and
  with a portable decoder elsewhere; the clipboard, the IME and the system caret are the Windows ones on Windows
  and do nothing elsewhere for now; dates come from the Windows locale on Windows and from the system clock
  elsewhere. On Linux and macOS the window, its ribbon and the document are drawn by the same portable renderer, so
  Documents looks the same as on Windows - the one difference is that each system lays the text out with its own
  installed fonts, so a line may wrap a word earlier or later. This is the Office half of the portable-desktop
  effort; it needs the desktop framework's own portable build, which is not released yet.
- **Documents desktop: the page is painted through the framework's portable drawing surface (Canvas v2), not
  through Direct2D directly.** The document body, selection, caret, tables, images, page decorations and the
  watermark are now drawn with device-neutral commands, so the very same painter produces the very same picture
  whether the window is drawn by Direct2D on Windows or by the portable raster renderer. This is the step that lets
  Documents render identically on Linux and macOS. On Windows nothing changes on screen: the window is pixel-for-pixel
  what it was before (verified by comparing the raster and Direct2D renders of the same document). The app's own
  Confirm and Prompt dialogs, the status-bar zoom slider and the file dialogs are dropped in favour of the ones the
  desktop framework now provides for every app.
- **The ribbon comes from the shared Kubuno UI library.** The module's own copy of the ribbon is replaced by the
  one of `@kubuno/ui` (0.1.18), shared by every module that has a ribbon. No visible change: the ribbon is the same one, now maintained once for every module.
- **The Documents mobile app moves to Kubuno views (Rust), laid out like the desktop apps.** `mobile/` is now a Cargo
  workspace holding Office's mobile apps, three crates per app as on the desktop: Documents is
  `common/kubuno-office-documents-mobile-common` (its `.kbview` screens, edited in Visual Studio),
  `android/kubuno-office-documents-mobile-android` (the APK - package `com.kubuno.documents`, launcher icon = the
  Documents web logo) and `ios/kubuno-office-documents-mobile-ios`, shown in the Visual Studio solution under
  `Mobile/Common`, `Mobile/Android` and `Mobile/iOS`; the other Office apps will join the same way. The screens used to
  live inside the core's mobile renderer; they are now the module's own, rendered and run by the shared Kubuno mobile
  renderer and Android / iOS shells of the core. The previous Kotlin/Jetpack Compose Docs app is retired from
  `mobile/` - it stays in the git history as the functional reference for migrating the app's behaviour, which is
  still to come. The `mobile` workflow builds the new APK with cargo-apk.
- **Desktop framework updated to `desktop-v0.1.5-alpha`: the Office desktop apps use less memory.** The framework
  now bounds the Direct2D image and icon caches (a decoded picture is tens of megabytes, so these could grow without
  limit) and shares one HTTP client across all accounts instead of building a new TLS stack per sign-in - so the
  apps keep far less in RAM when browsing large documents and image-heavy content.
- **Office desktop apps: the ribbon shows only « Fichier » until a document is open, like the web.** When an
  editor is launched with no file and no `--doc` - the empty default placeholder - the ribbon now hides every
  content tab (Accueil, Insertion, Mise en page…) and lands on the « Fichier » backstage, matching the web's
  `ModuleHome`; the content tabs appear as soon as a real document is opened (a local file or `--doc`). Applies to
  Documents, Spreadsheets, Presentations, Diagrams, Projects, Maths and Whiteboard. (Data has no « Fichier »
  backstage tab yet, so its tabs are unchanged.)
- **Desktop: emoji in colour.** Desktop app built on kubuno-desktop 0.1.8-alpha: emoji are drawn in colour.

### Fixed

- **Diagrams (desktop and web): the label of a flipped shape was drawn mirrored, and shapes covered connector labels** (a « oui » / « non » label showed as « i » / « no »). A flipped shape now draws its text outside the mirroring transform (still rotated with the shape), and connector labels are drawn in a pass after all the shapes.

- **Diagrams and Presentations desktop: the diagram canvas, the shape palettes, the template previews, the slide canvas, the slide thumbnails and the slideshow were blank** with the default portable renderer (they only painted with `KUBUNO_RENDERER=d2d`). They now draw through Canvas v2 as well, using the same shared painting helpers as the Whiteboard (new `kubuno-office-desktop-surface` crate); the Direct2D paths are unchanged. With the portable renderer, text shadows are unblurred, and image filters, the text outline and the image tint are not drawn (as with Direct2D).
- **Whiteboard desktop: the board canvas was blank** (no dots, no elements) with the default portable renderer; it only painted with `KUBUNO_RENDERER=d2d`. The board now draws through the framework canvas, so the background and all elements appear. The Calques list also shows localised names for shapes (« Ellipse », « Rectangle arrondi »; "Ellipse", "Rounded rectangle") instead of raw type names.

- **Kubuno Documents no longer opens stuck on the « Fichier » backstage.** With no file and no `--doc` it showed only the backstage (no tabs, no page, Escape and typing did nothing, and no way out); it now opens on a blank editable page with the full ribbon.
- **Kubuno Spreadsheets, Projects, Maths and Whiteboard no longer open stuck on the « Fichier » backstage.** With no file and no `--doc` they showed only the backstage with no tabs and no way out; they now open on the working view (grid, Gantt, maths page, canvas) with the full ribbon.
- **Kubuno Presentations: the « Diaporama » title-bar button is no longer truncated.**
- **Kubuno Projects: « Export CSV » is translated in French, and « Propriétés » has its own backstage icon.**
- **Kubuno Whiteboard: the window title no longer repeats the app name** (« Tableau blanc - Kubuno Tableau blanc »), and the backstage shows the localised background name instead of the raw « dots ».
- **Kubuno Documents opens from a whole-workspace build (e.g. Visual Studio) again.** Its three platform entry points (windows/linux/macos) share the `kubuno-documents` binary name, so building the whole desktop workspace at once overwrote the real Windows binary with a portable one that exits with no window. The workspace now declares `default-members` limited to the Windows and common crates; the Linux/macOS entry points are built on their own OS with `-p`.

### Changed
- **Desktop framework updated to `desktop-v0.1.4-alpha`.** The Visual Studio view designer now labels each control
  on its design surface with a corner tag (its type and `x:Name`), and its selection, hover and parent adorners
  match the web designer exactly (colour, weight and size) - so controls in a `.kbview` can be told apart.
- Renamed the Documents desktop crates to `kubuno-office-documents`(`-common`/`-linux`/`-macos`) for naming consistency with the other Office desktop apps (exe unchanged: `kubuno-documents.exe`).

### Fixed
- **Whiteboard desktop: the Propriétés panel is no longer cut off at the top.** When the board was drawn, the
  canvas left the drawing transform set on the device context; the first inspector panel painted right after it
  (Propriétés, above Calques) inherited that transform and lost its upper rows. The board's drawing surface now
  restores the context's transform when it is done, so both side panels paint in full.
- **Office desktop apps: the dialogs of the ribbon open at once and whole.** In Kubuno Documents (Lien, Lien e-mail,
  Signet, Volet Vérifications, Note de bas de page / de fin) and Kubuno Spreadsheets (Nouveau, Dupliquer, Tri
  personnalisé, Valeur cible, Tableau croisé dynamique, Protéger la feuille, Chiffrer le classeur, the equation
  dialog opened by a double click, the password of an encrypted workbook), a dialog no longer waits for the end of
  the window's frame before opening, now that the desktop framework paints a dialog opened from a ribbon command
  whole. A dialog opened from a pop-up (the grid's context menu, the Équation gallery's « Insérer une nouvelle
  équation ») still opens once the pop-up has closed, so it is not left open under the dialog.
- **Spreadsheets: removing a sheet's protection is saved.** « Ôter la protection » sent `protection: null`, which the server took for « unchanged », so the sheet came back protected after a reload; the server now removes the protection on an explicit `null` (the desktop app sends the same).

### Added
- **Kubuno Maths for the desktop: the shared engine.** Groundwork for a native desktop version of the Maths
  (expression editor, calculator, computer algebra, graphs, matrices, statistics) sub-application. The existing
  `kubuno-office-math-core` typesetting crate gains an `engine` module - a platform-neutral Rust port of the web
  Maths workbench (no UI): the expression tree with its LaTeX serialiser/parser, the numeric calculator, the CAS
  (differentiate, integrate, simplify, expand, factor, solve, exact roots, Taylor, limits, function study), numeric
  linear algebra, descriptive statistics, number theory, the function-graph model, and the stored block-document
  model (plain LaTeX / multipage / `%%KBMATH-DOC%%` forms) round-tripped byte-identically to what the web writes.
  It matches the web's behaviour and number formatting exactly. No user-visible app ships yet; see the design note
  `vskubuno/docs/MATHS-DESKTOP.md`.
- **Kubuno Whiteboard for the desktop: the shared engine.** Groundwork for a native desktop version of the
  Whiteboard (infinite canvas) sub-application: a platform-neutral engine crate
  (`kubuno-office-whiteboard-core`) ported from the web Whiteboard editor - the scene held losslessly
  (sticky notes, text, shapes, arrows, frames, images, freehand strokes), the Yjs CRDT document the web syncs
  (an `elements` map and a `strokes` array) with its gzipped `.kbwbd` snapshot, the infinite-canvas viewport,
  hit-testing, resize handles, grouping and z-order, the Excalidraw import, undo/redo of local changes, and a
  renderer-neutral drawing surface with the web's painters. Shapes reuse `kubuno-office-shapes-core`, so a
  board draws the same geometries as the slides and the spreadsheet. No user-visible app ships yet; see the
  design note `vskubuno/docs/WHITEBOARD-DESKTOP.md`.
- **Kubuno Whiteboard for the desktop: the inspector panels and in-place text editing.** The native Whiteboard
  app gains the two side panels of the web editor: **Calques**, the board's elements in paint order (a type
  icon and a name per row, the selected one highlighted; click a row to select that element on the canvas), and
  **Propriétés**, the selected element's type, position, size, colour, outline and text, or a hint when nothing
  is selected. Double-clicking a sticky note or a text box now edits its text in place, with a caret, arrow and
  Home/End navigation, Backspace/Delete and Enter for a new line, and Escape to finish.
- **Kubuno Data for the desktop: the shared engine.** Groundwork for a native desktop version of the Data (BI)
  sub-application: a platform-neutral engine crate (`kubuno-office-data-core`) ported from the web Data editor -
  the report document held losslessly, the Power BI-like value formatting, the row-to-series shaping and chart
  statistics, the chart palettes and report themes, the per-visual field wells, the 38-visual catalogue, and the
  report-editing operations with inverse-operation undo/redo. No user-visible app ships yet; see the design note
  `vskubuno/docs/DATA-DESKTOP.md`.
- **Office desktop apps: one window per document, like Word.** Opening a document that is already open in Kubuno
  Documents, Spreadsheets, Diagrams, Presentations or Projects - the same server document, or the same local file
  however its path is written (case, `/` or `\`, `..`, `\\?\`) - now brings its window to the front (restored,
  focused, or its taskbar button flashing when Windows refuses the focus) instead of opening a second editor on the
  same document. Another document still opens in a window of its own, and a new blank document is never affected.
  A window that crashed never blocks its document. Shared by every app (`kubuno-office-desktop-shared::single`),
  over Kubuno Desktop's single-instance primitive (needs core `desktop-v0.1.2-alpha`).
- **Kubuno Presentations for Windows: images as assets, the Backstage home page, print, title, favourite,
  View tab.** An image inserted, replaced or set as a slide background in a server presentation is now
  uploaded beside it (as the web does) instead of being written into the slide, so photos no longer count
  against the server's 2 MiB limit per slide; images already stored inside slides still show. « Fichier »
  opens on « Accueil » (recent presentations, every presentation, « Nouvelle présentation », open, duplicate,
  move to the trash) and gains « Imprimer » (Ctrl+P, a preview with one slide per sheet). The title bar holds
  the presentation's title (renamed as you type), the slide navigator and the « Diaporama » button; the star
  marks it as a favourite; « Affichage › Plein écran » (F11) enlarges the window.
- **Kubuno Presentations for Windows: sharing, notifications and the header buttons; old images moved out
  of the slides.** The title bar now carries, as on the web, the people editing with you, « Partager » (search
  people by name or e-mail, give them the editor, commenter or reader role, change it or withdraw it), the
  notifications bell with its counter (a slide too large, a conflict, an image that could not be uploaded;
  « Tout marquer comme lu »), the settings menu (settings page, light or dark appearance, print, add-on
  modules) and the help menu (help, about). Opening a server presentation whose images are still stored
  inside its slides moves them beside it automatically, as the web does, so those slides shrink back
  under the server's limit.

- **Kubuno Spreadsheets (desktop): the data dialogs of the web editor.** Conditional formatting (cell value,
  text, empty, custom formula, top / bottom, above / below average, duplicates / unique, colour scales, data bars,
  icon sets; style presets, fill, text colour, bold, italic; delete), data validation (list of items or from a
  range, checkbox, number, text length; dropdown, reject or warn, help text) with the in-cell list and the
  checkboxes, the multi-level custom sort, the column filter under the header funnels (search, select all,
  clear, blanks), « Nouveau » and « Dupliquer » for a server workbook. Each dialog also opens from the cell
  context menu where the web has it.
- **Kubuno Spreadsheets (desktop): Name Manager, Goal Seek, pivot tables, sheet protection and workbook
  encryption**, as on the web: defined names are added, edited and deleted (shared live with collaborators);
  Goal Seek finds the input that gives a formula the wanted value; pivot tables (rows, column, several values
  with their function, report filters) are created, edited, refreshed, deleted and recalculate when their source
  changes; a sheet can be protected by password; a server workbook can be encrypted with a password (AES-256,
  the same scheme and format as the web editor, so either client opens what the other encrypted), unlocked on
  opening and decrypted. An encrypted workbook is never sent, journaled nor shared in clear, and real-time
  collaboration stays off while it is encrypted.
- **Kubuno Spreadsheets (desktop): charts, shapes and pictures**, as on the web editor: the sheet's charts
  (columns, bars, lines, areas, scatter, pie and donut, radar, column-and-line with a secondary axis) are drawn
  exactly like the web's and follow the cells; Insertion › Graphique inserts one from the gallery on the
  selection's data block and Assistant de diagramme walks through type, data range, series and elements;
  Insertion › Formes draws any of the office shapes, Insertion › Images embeds a picture. Every object can be
  selected (Ctrl/Shift to add), moved, resized, rotated, reshaped by its yellow knobs, cut, copied, pasted,
  duplicated, reordered, aligned and distributed, and formatted (size, position, fill, outline, alternative
  text) from its right-click menu.
- **Kubuno Projects for Windows (`kubuno-projects.exe`).** The project editor as a native desktop app: the
  web's ribbon, the Gantt (task table, timeline band, bars, links, drag to move/resize/link, baseline), the board,
  calendar and workload views, the task inspector and the project backstage. A server project opens with
  `--doc <id>` through the Kubuno Desktop account: every edit is sent as the web sends it, undo/redo included,
  and unsent edits are kept in a local journal and replayed after an offline spell. When the first read fails
  (session expired, server unreachable) the status bar says why and the app retries instead of waiting forever.
- **Kubuno Projects for Windows: the network, roadmap and resources views**, as on the web. Réseau: the plan as a
  precedence network (phase frames, critical links, type and lag labels, drag a card or a whole phase with snap,
  draw a link from a card's port or cut one, timescale mode with a month ruler, zoom pill, fit / reset /
  auto-arrange, layout remembered per project). Roadmap: the release versions with their progress and tasks;
  create, rename, re-date, change the status of and delete a version. Ressources: the registry edited in place
  (role, skills, capacity, rate; add a unit member or any resource kind; group; search; delete), the workload
  heatmap by day, week or month with rows that unfold into their tasks, each resource's time off, and the cost
  per resource with its totals.
- **Spreadsheets (desktop): equations.** Insertion › Équation inserts one of the web's nine predefined
  equations, or a new one edited in the equation dialog (LaTeX source with a live preview). Equations are drawn
  exactly as the web draws them with KaTeX - the same layout and the same fonts, through a native Rust port of
  KaTeX shared by every client (no JavaScript) - and can be moved, resized, rotated, deleted, and edited with a
  double click. They are stored in the sheet's `equations` like on the web.
- **Kubuno Spreadsheets (desktop): real-time collaboration**, compatible with the web editor: a server workbook
  joins its collaboration room, collaborators' edits appear live (without undo entries), this user's edits and
  defined names are shared (names typed in the Name Box name the selection), and the collaborators' active
  cells, pointers and avatars show as on the web.
- **Kubuno Presentations for Windows (`kubuno-presentations.exe`).** The presentation editor as a
  native desktop app: the web's ribbon (Fichier, Accueil, Insertion with the shape gallery,
  Disposition, Animations, Transitions and the contextual « Forme » tab), the toolbar row (tools,
  lines, image, chart, table, SmartArt, emoji / symbols / fields, the text, image, chart and table
  bars), the slide list, the slide canvas drawn by the shared renderer with the editor's handles,
  guides and zoom pill, the slide panel, the presenter notes, the status bar, the slide, element and
  ground menus, and the slideshow (transitions, animations, notes, black screen, autoplay, loop).
  It opens a local `.kbsld` file or a server presentation (`--doc <id>`), which it saves slide by
  slide without overwriting a change made elsewhere: a slide changed on the server is never
  replaced silently (you choose which version to keep), work not yet saved survives a crash or a
  lost connection, and a slide too large for the server is reported instead of retried forever.
  Exports to PDF, PNG and JPG like the web.
- **Kubuno Projects' shared engine (`common/projects-core`, `kubuno-office-projects-core`).** The
  project as the API serves it, held losslessly; the server's working calendar, critical-path
  scheduler (every link type, lags, the eight constraints, deadlines, free float, summary roll-up)
  and outline numbering, ported statement for statement and checked against schedules computed by
  the office server; the web editor's roll-ups, filters, Gantt geometry and drag rules, board,
  month calendar, resource load and timeline band; and its editing commands as REST changes with
  their exact inverses (undo/redo with the web's remapping and 900 ms coalescing), an outbox that
  shows changes at once and sends them in order, a journal for offline work and conflict
  detection. Builds for Windows, Linux, macOS and WebAssembly.

- **Kubuno Documents (desktop): track changes.** Révision › « Suivi des modifications » records
  what you type, paste or delete as revisions signed with your account, exactly as the web does:
  inserted text is underlined and deleted text struck through in the author's colour, with a change
  bar in the margin; erasing your own pending insertion really removes it; consecutive keystrokes
  form one revision. « Volet Vérifications » walks the revisions (author, age, text) to accept or
  reject them one by one or all at once, and « Afficher le document final » shows the document
  with every change accepted. The setting is kept in the document, and revisions made on the web
  and on the desktop are the same marks.

- **Kubuno Documents (desktop): heading numbering, paragraph shading and borders, outline levels,
  text boundaries.** « Numérotation des titres » numbers the headings like the web (1., 1.1, 1.2,
  2., hanging before the text) and is kept in the document; « Trame et bordure » shades or frames
  the selected paragraphs (`shading`, `paraBorder`), painted like the web's; Références › Ajouter le
  texte sets the outline level the table of contents reads; Affichage › Limites du texte draws the
  dotted frame of each page's text area.

- **Kubuno Documents (desktop): the text tools and small insertions of the web.** Outils de texte
  (delete empty lines, collapse spaces, tabs to spaces, typographic quotes, number, reverse or
  de-duplicate the paragraphs, insert the title, clear all formatting), sort A→Z / Z→A, text ↔
  table, the two cover pages, a caption (« Figure N : »), a signature line, « Page X sur Y », the
  date and the time (static text, as on the web), an e-mail link and a bookmark. Each is one undo
  step.

- **Kubuno Documents (desktop): the table of contents.** Références › Table des matières (the
  automatic tables, the manual one, « Supprimer la table ») and Insertion › Table des matières build
  it from the outline like the web (the explicit outline level wins over the heading level, three
  levels, a bold first level, the page numbers right-aligned after dots); « Mettre à jour la
  table » rebuilds the table the document has with its own settings, and the page numbers are
  those of the pages after the table is inserted. The entries' numbers and leaders (dots, dashes or
  a line) are painted like the web's.

- **Kubuno Documents (desktop): footnotes and endnotes.** Insertion and Références insert them (an
  empty note, then its editor, like the web), a click on a note's reference opens the editor (text,
  « Supprimer la note »), Note suivante / précédente and Afficher les notes move between them, and
  the endnotes are typeset once after the last content of the document, on extra pages when they
  do not fit - the web's `appendEndnotePages`.

- **Kubuno Spreadsheets for the desktop** (`kubuno-spreadsheets.exe`, Windows): the spreadsheet editor
  as a native app, on the same engine as the web (formulas, number formats, conditional formats, data
  validation, merges, frozen panes, outline groups). It opens a local workbook file or a workbook of
  the server (`--doc <id>`, saved in the background with the digest guard and the crash journal of
  Kubuno Documents), with the web's ribbon (clipboard and paste special, fonts, colours, borders,
  alignment, number formats, insert/delete rows, columns and cells, AutoSum, sort, filters,
  duplicates, groups, comments, find and replace, gridlines, freeze panes), the formula bar with the
  Name Box, coloured references and function suggestions, the sheet tabs (add, rename, delete) and
  the status bar's aggregates and zoom.

- **Kubuno Documents (desktop) draws what the web draws around the text**: the header and the
  footer (rich, faded like on the web, with their `{page}`, `{pages}`, `{date}` and `{titre}`
  fields, « première page différente » and the per-section headers of « lier au précédent »), the
  page numbers (position, format, first number), the footnotes at the foot of the page, the line
  numbers, the page colour, the page border and the watermark. The ribbon sets the page numbers
  (position and format), the page colour of the caret's section, the watermark (the web's six
  presets, or none), the page border (four styles, or none) and the line numbers (continuous or
  per page, or none), where the web keeps them.

- **Kubuno Documents (desktop): the page setup of the Mise en page tab works**, written where the
  web editor reads it: portrait or landscape for the section of the caret (the base section in
  `sections[0]`, a later one in its section break, undoable like on the web), the paper size (A4,
  A5, A3, Letter, Legal, for the whole document), one to three columns, and Insertion › Saut de
  section, which starts a new section carrying the current orientation. The margins presets and the
  rulers now change the margins of the caret's section, as on the web.

- **Mobile app**: the Kubuno Documents Android app now lives in this repository under `mobile/` (moved from the `kubuno/mobile` repository with its history). It builds on its own against the shared Kubuno mobile libraries published from the core (`com.kubuno.mobile:*`), and a `mobile-v<version>` tag releases its APK (workflow `mobile.yml`).

- **Kubuno Documents, the desktop word processor, now lives in this repository** (`desktop/`), with
  its history, together with the document engine it is built on (`common/core`,
  `kubuno-office-docs-core`); both were in the core repository until now. The program keeps its
  name (`kubuno-documents.exe`) and its behaviour. The app is organised like the other desktop
  apps: `desktop/common` is the complete portable app (launch options, the open document's view
  state, the server session with its save rules and crash journal), `desktop/windows` only the
  Windows window and its entry point, and `desktop/linux` and `desktop/macos` run the portable app
  with a text interface that lays the document out with the same engine. A `mobile/` folder is
  reserved for the mobile apps, and the Visual Studio solution shows Common, Server, Web, Desktop
  and Mobile.
- **The office shape engine is shared with the desktop apps** (`common/shapes-core`,
  `kubuno-office-shapes-core`): the 144 preset shapes of the web gallery, the native shapes with
  their yellow adjustment knobs and the shape catalogue, ported from the web editor and tested
  against it shape by shape, so a shape drawn in a desktop app is the same as on the web.
- **The diagram engine is shared with the desktop apps** (`common/diagrams-core`,
  `kubuno-office-diagrams-core`), the first step of Kubuno Diagrams on the desktop: the diagram
  pages as the web stores them (nothing the web writes is lost on a round trip), every stencil of
  the web palette drawn the same way (the house shapes, the business templates, the hardware icons
  and the office shapes), connectors with their straight, orthogonal and curved routing, rounded
  elbows and line hops, the editing gestures and commands of the web editor with undo, auto-layout,
  draw.io and CSV import, draw.io export, the template gallery and the PDF export.
- **Kubuno Diagrams on the desktop** (`kubuno-diagrams.exe`, `desktop/common/kubuno-office-diagrams-common`
  and `desktop/windows/kubuno-office-diagrams`): the web Diagrams editor as a native Windows app, with the
  ribbon in the Diagrams colours (Fichier, Accueil, Insertion, Disposition, Affichage and the Connecteur
  and Forme tabs), the Formes, Propriétés and Calques panels docked around the canvas, the page bar, the
  status bar, the minimap and the rulers. It opens a local `.kbdia` file or a diagram of your Kubuno
  server, and saves to the server the way the word processor does: your changes are kept on the PC
  first, and a diagram changed elsewhere in the meantime is never overwritten without asking you.
  The Fichier menu lists your diagrams and prints, PNG and JPEG exports and copy-paste between windows
  are included, and closing a modified local file asks whether to save it.
- **The presentation engine is shared with the desktop apps** (`common/slides-core`,
  `kubuno-office-slides-core`), the first step of Kubuno Presentations on the desktop: the
  presentation as the web stores it (an element the user did not touch is written back byte for
  byte), every element type drawn like the web editor draws it (rich text with lists and
  shrink-to-fit, the shapes, images with crop, filters and tint, lines and arrows, charts, tables),
  the editing gestures (move with smart guides, marquee, resize, rotate, adjustment knobs, crop,
  drawing shapes and lines) and every element command of the web editor, text editing in place,
  undo grouped like the web, the slide layouts and SmartArt, and the slideshow with its animations
  and transitions.
- **The spreadsheet engine is shared with the desktop apps** (`common/sheets-core`,
  `kubuno-office-sheets-core`), the first step of Kubuno Spreadsheets on the desktop: the workbook
  as the server stores it (written back byte for byte), the formula language with every function of
  the web editor (about 500), dynamic arrays, LET/LAMBDA and defined names, number and date formats,
  conditional formatting, data validation, the fill-handle series, pivot tables, the function
  catalogue, and the editing commands with undo. Each function was checked against the web
  editor's own engine on several thousand formulas, so a workbook shows the same values on the web
  and on the desktop.

### Changed
- **Office desktop apps: built on Kubuno Desktop framework `desktop-v0.1.2-alpha`** (was `desktop-v0.1.1-alpha`):
  dialogs opened from a ribbon command paint whole, clicks posted by assistive tools are no longer lost, the
  ribbon's drop-downs are light-dismiss (a pick in a gallery no longer reaches the page under it), and the header
  and Backstage fixes of that release; it also brings the single-instance primitive behind one window per document.

- **Kubuno Documents (desktop) types faster in long documents.** A keystroke no longer serialises
  the whole document for the server session (it is handed over at most once a second), the
  document engine remembers the size of each unchanged block instead of re-reading it, and the
  laid-out lines share their text instead of copying it. On a 50-page document the engine's work
  per keystroke drops from about 18 ms to about 7 ms; on a 640-page one from over 200 ms to
  about 120 ms (`common/core/examples/typing_bench.rs`).

- **The repository is organised by platform.** The server (its sources, migrations,
  tests and configuration example) moves to `server/` and the web frontend to `web/`,
  with their history. The `.kbpkg` is unchanged (same files, same contents); the
  build script, the CI workflows, the Makefile and the solution follow.

### Fixed
- **Kubuno Presentations for Windows: the slideshow showed a black screen and ignored Escape.** It now
  shows the slides from the first frame and closes on Escape. A background image picked in the slide
  panel is now saved where it is drawn from.
- **Kubuno Presentations for Windows: « Nouvelle diapositive » showed through « Fichier ».** The slide
  list's button no longer stays drawn over the Backstage.


- **Documents (web): the watermark and paragraph shading show on screen.** Both were slipped under the text
  after it was drawn, which never shows on the screen's opaque pages: the page colour already covered them.
  They are now painted between the page colour and the text, watermark first, as in Word. Export and print are
  unchanged.

- **A document, spreadsheet or presentation open on the web is no longer overwritten after a save
  from another app.** The web editors work in a real-time collaboration room that only reloaded the
  stored file when nobody had it open; a save made meanwhile from the desktop apps, Android or a
  version restore was silently reverted by the next autosave of an open browser tab. Such a save
  now starts a new collaboration session for the file, in the same transaction as the content
  write: open tabs are told at once, reload the saved version and say so (« la version enregistrée
  a été rechargée »); edits that could not be merged are not dropped silently - Documents offers to
  keep them in a copy, Spreadsheets and Presentations say they could not be saved. A tab still
  holding the previous version can no longer write it back: its saves are refused (409
  `COLLAB_EPOCH_STALE`) and its old session can no longer be rejoined. Saves of the same file are
  also serialized now, so two sheet or slide saves no longer lose each other's changes. Desktop and
  Android saves keep working unchanged (`If-Match`/etags, editing sessions, 413); the responses
  carry a new `collab_epoch` field, and `GET /collab/:type/:id/epoch` reports the current one.
  Requires migration 000065 and a core that provides `POST /internal/collab/rooms/close`.

- **Kubuno Documents (desktop): a document opened offline joins its editing session once the
  server is back**, instead of staying in the reduced « document partagé » protection until it is
  reopened.
- **Kubuno Documents (desktop) no longer shows « enregistré » over unsaved typing**: a save that
  finished while you kept typing used to clear the « modifié » mark and disable Ctrl+S for the
  newer changes.

- **Kubuno Documents (desktop) could not open a document of the server.** `--doc <id>` asked the
  account's server as if the account were a file-sync folder and failed with « configuration
  absente pour l'instance … » before any request left the PC. It now speaks for the account the
  Kubuno Desktop shell lends it, with that account's token.
- **Kubuno Documents (desktop): closing a question no longer throws work away.** Closing the
  « Le document a changé sur le serveur » dialog (its close box) used to mean « prendre celle du
  serveur », which discards the local changes; it now decides nothing (nothing is saved, the local
  copy is kept, Ctrl+S asks again). Closing the crash-recovery question restores the local copy
  instead of deleting it. Both dialogs show their real second answer (« Prendre celle du serveur »,
  « Ouvrir la version du serveur ») instead of « Annuler ».
- **Kubuno Documents (desktop): a restored crash copy is shown as unsaved** (« modifié » in the
  title, Ctrl+S enabled) until it reaches the server.
- **Kubuno Documents (desktop) no longer lists you among « Aussi dans ce document ».**

- **New installs failed at migration 63.** The migration that replaces the retired
  default typeface also rewrote the fonts inside slide elements, in a column that
  earlier migrations had already removed, so on a fresh database the module never
  finished migrating and did not start. That step now only runs where the column
  still exists. Instances that had already applied migration 63 keep working: at
  startup, office recognises the checksum recorded by the previous revision of the
  file and updates it once (logged), instead of refusing to start.

- **Office could not open or save documents on a default install.** The file
  store was reached on its own address (by default `127.0.0.1:3101`) instead of
  through the platform core, which is the only place that relays such requests,
  so the call failed with a "not found" error. Office now always goes through the
  core, and the separate `core.files_url` setting is gone: only `core.url` is
  needed.

## [0.1.8] - 2026-10-05

### Changed

- **Visual Studio solution versioned with the repository** (`Kubuno.Office.slnx`, generated by vskubuno, the naming of
  every Kubuno repository): the server is the project `Kubuno.Office.Server`, the frontend `Kubuno.Office.Web`, in
  the solution folders Server, Libraries and Frontend, with the shared launch profile "Office (Kubuno Core + browser)".
  The crate and npm names do not change.

### Fixed

- **Database migrations keep the same checksum on every OS.** The repository now
  pins line endings to LF (`.gitattributes`), so a checkout on Windows no longer
  turns SQL migrations, scripts, manifests or sources into CRLF. A database
  migrated by a Linux build is therefore no longer refused by a Windows or macOS
  build of the same version because its migration checksums differ.

- **Syncing documents works again.** The endpoint a syncing client asks for the
  list of changes since its last pull (`GET /documents/delta`) answered with a
  server error every single time, so nothing could ever be synced: the query had
  not been updated when documents gained an origin-format field, and the missing
  column broke the whole response. Listing documents was unaffected, which is
  why the failure looked like it came from the sync client.
- **Documents now hand out their version marker on opening.** Reading a document
  (`GET /documents/:id`) and starting an editing session
  (`POST /documents/:id/editing/join`) returned the document without its `etag`
  and `content_etag`, which a client needs to send `If-Match` on its first save.
  Until it had made one write it had no marker to quote, so two people - or one
  person on two devices - could silently overwrite each other on that first
  save; the conflict check only protected later writes. Both endpoints now
  return the markers, and joining an editing session returns the document
  itself alongside the editor list.
- **A retried write is no longer replayed for ever.** The store that lets a
  client safely retry a create or an edit (the `Idempotency-Key` header) kept
  every entry for the life of the instance. A client reusing a key weeks or
  months later - after reinstalling, or because it recycles its key space - got
  the old answer back and its new edit was silently dropped, and the table grew
  without limit. Replays are now honoured for 24 hours, the usual window for
  this, after which the key is treated as new and the entry is cleaned up in the
  background.
- **A new document no longer claims to come from a Word file.** Every document
  and every workbook created in Office was stamped with the instance's default
  *save* format, so it reported itself as imported from a `.docx` (or an `.xlsx`
  for a workbook) although nothing had been imported. The format badge was
  wrong, and "save back to the source" was offered where there was no source
  file to write to. Only documents and workbooks actually opened from a foreign
  file now carry an origin format; existing ones that never had a source file
  are corrected on upgrade. Document listings also report the origin format now,
  so a client no longer has to open each document to know whether it has one.

### Security

- **Real-time collaboration (documents, whiteboard), script run logs, imported fonts and images inserted
  from Drive or Photos no longer rely on the access-token cookie the web client used to keep readable by
  page scripts, nor put the access token in WebSocket URLs.** Sockets and event streams present a
  one-minute (respectively stream) signed ticket; stored image and font addresses stay plain and are
  signed when they are loaded. Fonts imported from Drive now load as fonts instead of being injected as a
  stylesheet. Requires a Kubuno core that issues signed tickets (`POST /api/v1/auth/tickets`) and `@kubuno/sdk` with the signed-URL helpers.
- **XML reader updated to a patched release.** A crafted document could drive
  it into quadratic time or unbounded memory (RUSTSEC-2026-0194,
  RUSTSEC-2026-0195). Every document this module converts goes through it.
- **The Data module no longer runs SQL written by whoever calls it.** Two
  endpoints - the dataset SQL check, and widget execution - took text from the
  request body and executed it on the module's own database connection, which
  owns every office schema. Any signed-in account could therefore read or
  destroy every other account's documents, projects and collaboration state. No
  administrator role was needed. **Instances running 0.1.7 are affected and
  should upgrade.** Both endpoints now refuse, with an explanation; they will
  return once queries run under a role restricted to what the Data module may
  read, and a validator that parses a statement instead of asking the database
  to plan it.
- **Database driver updated past an unfixable advisory.** The previous line
  pulled in an RSA implementation vulnerable to a timing side-channel
  (RUSTSEC-2023-0071) for which no fix will ever exist. The new line does not
  depend on it at all, and it refuses any SQL string built at run time unless it
  has been audited - every query here was traced back to its source and
  rewritten so the compiler itself proves the statement is a fixed literal.
- **Input validation library updated.** The version in use carried
  RUSTSEC-2024-0421 through its domain-name parser, which accepted Punycode
  labels that decode to plain ASCII - a mismatch an attacker can use to make two
  different names look like one.

## [0.1.7] - 2026-09-18

### Security

- **HTTP/2 layer updated to a patched release.** `h2` moves from 0.4.15 to
  0.4.19, closing a denial of service through unbounded empty DATA frames
  (RUSTSEC-2026-0258).
- **Error library updated to a patched release.** `anyhow` moves from 1.0.102
  to 1.0.104, closing an unsoundness in `Error::downcast_mut()`
  (RUSTSEC-2026-0190).
- **TLS library updated to a patched release.** The pinned `rustls` carried
  RUSTSEC-2026-0285 (medium). Every outbound HTTPS connection goes through it.

## [0.1.6] - 2026-09-18


### Fixed

- **Office no longer calls the server from the sign-in screen.** The host loads
  every module before anyone signs in, so Office asked for its document folders
  while there was no session - a request that could only be rejected. It now
  waits until someone is actually signed in.

### Changed

- **This module now installs as a Kubuno package (`.kbpkg`) only.** Its system
  packages (Debian/RPM and the Windows and macOS installers) are no longer
  built: the module is distributed as one `.kbpkg` per platform (Linux, Windows,
  macOS) that the Kubuno server installs itself - from the admin console, or
  offline with `kubuno modules:install <file>.kbpkg`.
- **Dates throughout Office now read in each viewer's own language.** Every date
  shown in the editors - recent-file lists, backstage details, project
  timelines, calendars and resource views - is now written by the platform's
  built-in localization rather than a bundled date library, so day, month and
  weekday names come out correctly in every supported language. The `date-fns`
  dependency has been removed as a result.



- **The app table in the README now shows each editor's real logo.** The nine
  editors - Documents, Spreadsheets, Presentations, Projects, Diagrams, Data,
  Script, Maths and Whiteboard - are listed with the same artwork the
  applications menu and the browser tab use, instead of stand-in emoji. The
  images ship in-repo under `.github/`.

- **The README now opens with the Office logo.** The public README on
  GitHub now shows the Office crest (`.github/logo.svg`) at the top of the
  page - the repository landing now matches the icon a signed-in user sees
  inside the platform.

- **New Documents logo.** The sub-application now carries the designer's
  artwork instead of the previous drawing. It is loaded as an image rather than
  inlined in the bundle, so the bytes are fetched once and cached, and only by
  people who actually open the suite.
### Added

- **The open project view is now in the URL (Projects).** Switching between
  Gantt, Table, Calendar, Network, Roadmap and the management views updates the
  address (`?view=…`), so a refresh (F5) or a shared link reopens the same view
  instead of falling back to the Gantt. The default Gantt view keeps a clean URL.

- **The Network view is now a live workspace (Projects).** The precedence
  diagram - one card per task, one arrow per dependency, the activity-on-node
  network of the PMBOK - is drawn on a pannable, zoomable canvas in the manner
  of the Flow editor: drag the background (or middle-click) to pan, Ctrl+wheel
  to zoom around the cursor, fit-to-screen and zoom controls in the corner.
  Cards can be moved by hand and keep their place (remembered per project, per
  user); *Rearrange* puts the automatic layered layout back. Links are handled
  in place: drag from a card's right-hand port onto another card to create a
  dependency (the network refuses a link that would close a loop and says so),
  hover a link to cut it, right-click it to change its type (FS/SS/FF/SF) or
  its lag. Links that are not plain finish-to-start carry a small label, the
  critical path is drawn in red, and each card shows its total float. Every
  change is undoable. Phases are shown as translucent frames around their
  tasks - nested phases as frames within frames - each headed by the phase's
  name and rolled-up progress; the automatic layout keeps every phase in its
  own block of rows so frames never interleave, and dragging a frame's header
  moves the whole phase at once. A magnet button in the zoom bar (and the
  right-click menu) turns snap-to-grid on or off while you arrange cards; the
  choice is remembered per project. A second button switches the diagram to a
  **time scale** (the time-scaled logic diagram of Primavera P6): a month ruler
  runs across the top, each card is placed at its start date and its width is
  proportional to its duration, so the schedule reads left-to-right while the
  dependency arrows and the critical path stay visible. In time-scale mode the
  cards are positioned by the schedule (they are not hand-moved); turn it off to
  return to the free workspace. The mode is remembered per project.

- **The timeline band above the Gantt no longer draws items over each other
  (Projects).** Phases that overlap in time - and milestones - are now stacked
  on separate lanes (the band grows to fit, up to six lanes) instead of being
  painted on top of one another. The band shows the top-level phases only,
  since a nested sub-phase always sits inside its parent and only cluttered the
  overview; milestones at any depth are still shown. Labels that do not fit
  their bar are shortened with an ellipsis rather than cut mid-letter, bars
  follow the same calendar span as the Gantt bars (weekends included), and the
  start/end dates have their own gutter so a phase that begins on day one never
  covers them.

- **A leaner task table next to the Gantt (Projects).** The grid now opens on
  the six columns every planner shows - number, task, duration, %, start, end -
  instead of eleven, so the chart gets the room. What was folded away is still
  in view where it matters: a task with an unusual priority carries a coloured
  dot next to its name (hover for the level), and its assignees appear as small
  avatars in the same cell. The remaining columns (mode, priority, variance,
  predecessors, resources) are one right-click on the header away; *Variance*
  only lights up while a baseline is being compared, since it is meaningless
  without one. A chevron on the divider (or the header menu) collapses the grid
  to a name-only list and back, the way timeline tools do. Existing projects
  pick up the leaner default once; column widths you had set are kept. Numeric
  and date cells (duration, %, start, end) are right-aligned, headers included,
  so the figures line up down the column.

- **The task table of the Gantt view can be resized as a whole (Projects).** A
  splitter now sits between the task table and the chart: drag it to give the
  table more or less room - the columns keep their own widths and scroll
  horizontally inside the table when it is narrower than they are (the header
  follows), exactly like a desktop planner. Double-click the splitter to make the
  table hug its columns again (the default). The chosen width is remembered per
  project with the column layout, and the chart always keeps a minimum of room.

- **Text effects and typography (Documents).** A new button in the Font group
  (next to the highlight colour) brings Word's "Text Effects and Typography"
  menu: a gallery of fifteen ready-made styles, plus Outline, Shadow (outer,
  inner and perspective), Reflection and Glow sub-menus, and the OpenType
  options (number styles, ligatures, stylistic sets). Effects are painted in
  the document itself and survive a round trip through `.docx` (Word's `w14`
  extensions). Picking a gallery style replaces any previous effect rather than
  piling on top of it, as in Word; the sub-menus adjust one aspect at a time.
  OpenType options are kept and exported but not yet visible on the page.
- **Format Painter (Documents).** The Clipboard group gains Word's brush: one
  click copies the formatting of the selection and applies it to the next
  selection; a double click keeps the brush armed until Escape or a second
  click. Alt+Ctrl+C and Alt+Ctrl+V do the same from the keyboard.

### Changed

- **Square corners on the macro editor window.** The floating macro editor
  and its minimized bar now have square corners, matching the platform's flat
  floating-window look.

- **Classic window-caption glyph on the macro editor's minimized bar.** The
  restore button shows the overlapping-squares glyph instead of diagonal
  double arrows.

- **New logos for every Office sub-module** - Documents, Spreadsheets,
  Presentations, Projects, Diagrams, Data, Script, Maths and Whiteboard each
  get a coloured hexagon carrying their symbol and initial - used as the browser-tab
  icons and in the applications menu (all but Documents
  previously had generic line icons and no tab icon of their own). The Office
  home page shows these logos on its cards, and the Office logo in its header.
- **All Office sub-module logos are now raster (PNG) artwork** provided by
  the designer, replacing the vector versions; the Projects icon changes from
  a Kanban board to a document with a "P".
- **Whiteboard is listed on the Office home page**, which previously only
  showed eight of the nine tools.
- **Sub-module names are no longer translated** on the Office home page:
  Spreadsheets, Presentations, Projects and Diagrams keep their product names
  in every language, like the other modules.
- **Coloured ribbon icons (Documents).** The Insert tab and the Clipboard
  group now use coloured icons in the spirit of Word, instead of monochrome
  line icons.
- **Larger ribbon buttons** in every Office editor: the icon of a large button
  is now 32 px, making the main actions easier to spot.

### Fixed

- **A spurious console warning** ("TextSelection endpoint not pointing into a
  node with inline content") no longer appears when a table is selected in
  Documents.




### Fixed


- **A withdrawn dependency is no longer used.** A crate deep in the tree
  (`spin` 0.9.8, pulled in through the HTTP stack) was yanked by its authors.
  No vulnerability was announced, but a withdrawn crate has no business in a
  release; the lockfile now takes the version that replaced it.
- **The package could not be built where `zip` is absent.** The Windows job of
  the continuous integration has no `zip`, so the Windows package was simply lost
  the first time it was attempted - a script failure, not a build failure. The
  builder now falls back to 7-Zip, then to PowerShell.
### Added

- **This module now ships a `.kbpkg`** - the single package format a Kubuno
  server installs by itself, the same file on Linux, Windows and macOS. It
  carries the same binary, interface and manifest as the system packages,
  arranged the way the server expects to find a module on disk, plus a
  `SHA256SUMS` so a copy carried offline can be checked without the catalogue.
  Nothing changes for existing installations: the `.deb`, `.rpm`, `.exe` and
  `.pkg` are still published, and a catalogue that sees both simply prefers the
  new one. It is also the only format the server can unpack without an external
  tool, which is what makes one-click installation possible away from
  Debian-like systems.
### Fixed

- **A built package could be thrown away instead of published.** The job that
  attaches a package to the release waited ten minutes for another workflow to
  create that release, then gave up with "release never appeared - build.yml
  likely failed". The diagnosis was wrong: on a repository whose `.deb` takes
  longer than ten minutes to build, the release simply did not exist yet, and a
  package that had built perfectly was discarded. Four modules reached v0.1.6
  with packages missing for some systems because of it. The job now creates the
  release itself when it is missing, so it no longer depends on another workflow
  finishing first.
### Added

- **Security policy and CI quality gate.** A `SECURITY.md` documents how to
  report vulnerabilities, and a CI workflow enforces `clippy -D warnings`, a
  dependency-vulnerability audit (`cargo audit`) and the frontend typecheck/tests.

### Fixed

- **Dragging a phase towards an earlier date no longer stalls after a day or two.** A summary band whose first sub-task is already finished (and therefore pinned) could only be dragged left in tiny hops: the gesture was limited by the band's own left edge, which that locked sub-task holds in place. The limit now follows the sub-tasks that may actually move, so the phase slides the full distance in a single gesture and simply stops when the earliest movable sub-task reaches the start of the plan.

- **Gantt bars now show their true calendar span, and drag/resize works in working days.** Bars (and the baseline ghosts, grips, link handles and the workload view) are drawn from the schedule's real start→finish span instead of the raw duration, so a 5-working-day task crossing a weekend correctly spans 7 days on screen and its handles sit where the bar actually ends. Dropping or resizing a bar now converts through the project's working calendar: a start dropped on a closed day settles on the next worked day immediately (no more post-drop hop), and stretching an edge across a weekend only adds the worked days.

### Changed

- **Pill-shaped buttons are gone from the interface.** Filter chips, view
  segments, tab selectors and action buttons that were drawn as pills now use the
  same 4 px corner radius as every other button - the shape set them apart for no
  reason other than habit. Round buttons that hold a lone icon, avatars, status
  dots and non-clickable badges keep their shape: a circle around a single glyph
  is not a pill.

- **Plus Jakarta Sans is offered in the font pickers**, alongside Outfit.

- **Outfit replaces Google Sans** in the presentation themes, the font pickers,
  the Gantt and diagram canvases and the spreadsheet print stylesheet. A new
  migration also rewrites the presentations, reports and slide elements already
  stored, so existing documents follow instead of silently falling back to Arial.
- **Fonts can no longer be added from a third-party font CDN.** That source fetched a
  stylesheet from a public font CDN, which hands the IP address of every
  reader of a document to a third party. Fonts are added from the instance's own
  library (Drive › System › Fonts) or from a URL the operator controls. A font
  imported through the old source is now labelled as pointing at an external CDN
  so it can be re-imported.

- **Dragging on the Gantt is more forgiving and more capable.** The pointer is captured for the whole gesture, so leaving the chart area no longer commits a half-finished move - only releasing the button does; a small movement threshold means a sloppy click can never nudge a task (it just selects it); **Escape** cancels the gesture in flight; dragging against the chart's edge auto-scrolls the plan continuously - even with the cursor held still - so a task can travel far beyond the visible window; and **milestones can now be dragged** to a new date like any task. A phase whose every sub-task has already started refuses the drag up front (⊘ cursor) instead of springing back on release.

- **A summary task's completion is now rolled up from its sub-tasks, and its manual completion is retired.** The moment a task gets children it becomes a summary: its own manually entered percentage stops being editable (the slider, the ribbon shortcuts and the context-menu setter disappear, and marking it "done" no longer forces 100 %) and is replaced everywhere it is shown - task table, inspector, Gantt bar, board, network view, CSV export and mobile - by the completion rolled up from its direct children, duration-weighted so a long sub-task counts for more than a short one. The value you typed before is kept in the database, just hidden while the task has children; delete the children and it reappears. Duration is likewise shown read-only on a summary, since it too is derived from the sub-tasks.

### Added

- **The project's start and end dates now have draggable boundary markers on the Gantt.** The chart shows two dated markers - the planned **start** and the target **end** - each a dashed rule with a dated flag in the header; the plan is drawn with a week of lead-in room before the start so the start marker is never glued to the edge. **Drag either marker to change that project date**: the marker is easy to grab (its whole header column), a tooltip drawn right at it names what it is, holding the marker against the chart's edge auto-scrolls the plan so it can travel beyond the visible window - Escape cancels, and undo/redo is supported. At rest the chart stays tight (about a week of margin on each side); the extra scrolling room only opens up while a marker is being dragged, then collapses again - so there is no large empty margin to scroll through when you are not moving a boundary. The area outside the project window (before the start, after the end) is shaded a light violet so the window the plan must fit into reads at a glance. Moving the start earlier keeps the floor behaviour - it makes room without dragging tasks back.

### Added

- **Weekends and public holidays in scheduling are now an explicit choice - administrators set the default, each project can override it.** Two instance settings under Applications ▸ Office ▸ Projects ▸ Scheduling decide, for new projects, whether Saturday/Sunday count as working days ("Count weekends", off by default) and whether public holidays are removed from the plan ("Exclude public holidays", off by default). A new project's working calendar is seeded from those defaults, and any project can still adjust its own working week and holidays in its Settings. Previously the plan silently assumed Monday–Friday with holidays kept, with no way to state the intent.

### Changed

- **Dragging a Gantt bar now glides, and everything that depends on it follows.** Moving or resizing a task follows the cursor smoothly instead of hopping day by day (it snaps to a whole day only on release), and the elements that must move with it - a parent summary bracket re-spanning around a dragged child, or the children sliding under a dragged phase - glide in step rather than jumping into place afterwards.

### Added

- **A project's own properties are now editable, and the schedule reacts to them.**
  A File ▸ Properties panel sets the project's **planned start and target end dates**
  (plus status, colour, description). The **start anchors the whole Gantt** (day 0)
  and re-runs the plan; the **target end shows as a marker on the Gantt** (a dated
  goal line, red when the schedule overruns it), the timeline extends to reach it,
  and the status bar reads the **computed finish vs the target** (with the overrun in
  days). The start behaves as a **floor**: moving it earlier only makes room before
  the plan - it no longer drags "as soon as possible" tasks back to it. Until now
  these could only be set at creation - or not at all - and nothing reflected them.

- **A full resource-management view.** The project's plan gains a **Resources** tab
  with four sub-views: a professional **team registry** (typed resources - person,
  equipment, material, cost - with skills, capacity, rates, task count and a
  utilisation bar; filter, search and group by type/role/skill), a **workload
  heatmap** (resources × time, utilisation shaded green → amber → red with
  over-allocation warnings, switchable day/week/month), an **availability** panel
  (time off / leave per resource) and a **cost** view (planned cost per resource with
  KPI cards and a by-type breakdown). The old dock "Resources" panel is retired in its
  favour.
- **Resource management foundations, with the full PMI resource taxonomy.** A
  project resource is typed across the PMI categories - human (team member,
  contractor), physical (equipment, facility, material/consumable), technological
  (software licence, cloud/network infrastructure, data/IP) and financial (budget/
  reserve, flat cost) - grouped by category in the add menu. Each type maps to a
  cost behaviour (time-based work with a capacity, unit-based material, or a fixed
  cost), which drives the workload heatmap and cost view. Resources also carry
  skills/tags, a richer cost model (standard/overtime rate, cost-per-use, material
  unit) and their own availability (time off).

- **The project's Resources panel was made readable.** It now opens with a one-line
  explanation, a prominent "Add a member of my unit" action and a separate field for
  an external resource; each entry shows the person with a Member/External badge, how
  many tasks they are assigned, their capacity, and a clearly-labelled hourly rate -
  instead of a cryptic "/h" box and a bare "100%".
- **Assignees now show as avatars.** Who's on a task is shown as avatar chips in the
  task table (their photo, or coloured initials, with a dashed circle when no one is
  assigned) and as a small initialled dot on the Gantt bar - so it reads at a glance
  that a task has a responsible person, instead of a line of names.
- **Assign a task to a member of your organizational unit.** The project's Resources
  panel gains an "Add from my unit" picker that lists the people in your org unit
  (with their avatar and email); adding one creates a resource linked to their real
  account, which you then assign to tasks as usual. Someone already added drops out
  of the list.

- **Started and completed tasks are locked on the Gantt.** Once a task has any
  progress, its start can no longer be moved - a padlock appears at the head of its
  bar and the cursor refuses a left-edge or whole-bar drag. Once it reaches 100%, its
  finish locks too (a second padlock at the tail, the right edge refuses to resize)
  and a check mark on the bar shows it is done. A phase move leaves started sub-tasks
  in place. Actual start and finish are facts, not plans.
- **Any task with sub-tasks is now a summary.** As in MS Project, the moment a task
  gains sub-tasks it becomes a summary bracket: its dates and duration are derived
  from its children (start = earliest child, finish = latest child), it is drawn as a
  bracket that spans them, and it is moved as a phase rather than resized. So a parent
  always encompasses its children and none can appear to start before it. Give a task
  its own dates again by removing its sub-tasks.
- **Dragging a summary bar moves the whole phase.** Grab a summary bracket and slide
  it: every sub-task shifts by the same amount and keeps its relative arrangement -
  the only meaningful way to set a summary's start, since a summary owns no date of
  its own.
- **Gantt bars can be resized from either edge.** Drag the left edge to change a
  task's start date (its end stays put) or the right edge to change its end date;
  dragging the middle moves the whole task. Dropping shows a live preview and is
  undoable.
- **Task rows in the schedule can be reordered by drag & drop.** Grab a row by the
  handle that appears on its left on hover and drop it before, after, or inside
  another task (its sub-tasks travel with it). A crisp blue line shows exactly
  where it will land - no translucent drag ghost - and the move is undoable.

### Fixed

- **Summary brackets no longer vanish when scrolling the timeline right.** A summary
  bar is drawn across the span of its children, but the off-screen culling test used
  its tiny stored bar, so once you scrolled past that point the whole bracket was
  dropped. The test now uses the bracket's real extent.
- **No more flicker when a Gantt drag ends.** Resizing or moving a bar briefly
  snapped it back to its old position for a frame before the new schedule loaded
  (a "zig-zag"); the preview now stays until the recomputed schedule has arrived,
  so the bar settles in one clean move.
- **Dragging a task on the Gantt now actually reschedules it.** Moving a bar wrote
  a planned-start field the scheduler ignores, so the bar snapped back; a drag now
  anchors the start with a "Start no earlier than" constraint at the dropped date,
  so the move sticks while the task keeps its real slack - so it is not painted
  critical (red) just for having been dragged.

### Changed

- **The plan's views are now a centred tab strip.** Gantt, Table, Calendar, Workload,
  Network and Roadmap moved out of the ribbon into a row of tabs at the top of the
  plan area, so switching view is one click in an obvious place instead of a ribbon
  button.
- **The overview timeline band is now drawn on a canvas** and stands twice as tall,
  so the phases and milestones across the project span are crisp on any display and
  easier to read; phases use the same charcoal as the Gantt summary brackets.
- **The Gantt chart was redesigned to read like a professional planner** (in the
  vein of Instagantt/MS-Project). Task bars are now solid coloured pills with the
  task name set to their right so short bars are never anonymous, dependency links
  are drawn as clean right-angle connectors with an arrowhead into the successor,
  and summary tasks appear as a charcoal bracket spanning their children. The whole
  timeline follows the active theme (it was hard-coded to a light palette before),
  and weekends, the current day (now a tinted column rather than a dashed rule) and the planned-baseline ghost bar are clearer.
- **The task table now mirrors that language:** a completion pill (green when done,
  blue in progress, muted when not started) replaces the bare percentage, and summary
  rows are set off with a subtle band.
- **The circle beside each task is now a one-click completion toggle** (as in
  Instagantt): click it to mark the task done - the ring fills with a green check and
  the task jumps to 100% / completed - and click again to reopen it. A started task's
  ring is tinted with the accent; hovering an open one previews the check.

- The whiteboard's dockable panels now follow the active theme (light, dark or an
  admin skin) instead of being fixed to a light palette, matching the reworked
  dock chrome shared by the editors.

### Security

- **A deliverable can no longer be accepted behind the owner's back.** Acceptance
  and rejection are the owner's decision and are recorded with who decided and
  when - but an ordinary field update could set the status to "accepted"
  directly, skipping both the permission check and the record. Those two states
  are now reachable only through acceptance or rejection.
- **Whiteboard sessions now check who is connecting.** A whiteboard accepted any
  signed-in visitor into any board without asking whether they had access to it:
  the connection handed over the whole board and let the visitor write to it.
  Access is now verified before the connection is accepted.
- **Sharing levels are now enforced.** "Reader" and "Commenter" were recorded but
  never applied: anyone a project was shared with could edit it, log time on it and
  change its plan. Each action now requires the matching level, deleting a project
  is reserved to its owner, and capturing a baseline stays owner-only.
- **A project can no longer be used as a passkey to another one.** Assigning or
  unassigning a resource, creating a dependency or nesting a task checked the
  project named in the address but acted on identifiers that were never verified
  to belong to it - naming a project of your own alongside someone else's task
  reached straight into their plan. Every identifier is now checked against the
  project it is used with.

### Removed

- **Five unused collaboration endpoints.** Documents, spreadsheets, presentations,
  diagrams and projects each exposed a direct real-time endpoint that nothing has
  called since collaboration moved to the platform's shared service - and each let
  any signed-in visitor into any item's session. They have been removed rather than
  patched. Real-time collaboration is unaffected.

### Added

- **A register of what the project actually spent.** A project could plan its work
  but never record its money. Each work package now carries a **budget** - the
  yardstick its progress is measured against - and the project keeps a register of
  its **direct expenses**: licences, hardware, subcontracting, travel, each dated,
  described and, when it makes sense, charged to a work package. The register opens
  on the total and on how it splits by category, which is the figure people come
  for. A budget left empty means *nobody costed this package* - deliberately not the
  same thing as a package costed at zero, and the two are never conflated. Labour is
  **not** typed in here: it is valued from the hours logged on the tasks times the
  resource's rate, and entering salaries again would count them twice - the screen
  says so where it can be misread, and warns when an expense is filed as labour
  anyway.

- **The currency is now an instance setting.** Budgets, expenses and contracts
  were kept in euros because that is what the code said. The administration
  console now carries a default currency for the module (Modules → Office →
  Projects → Costs), offered as a list of the usual codes - the CFA francs and
  the Maghreb currencies included, not only the ones a European default assumes.
  A new project takes it; **existing projects keep theirs**, because a change of
  policy must not silently restate amounts already entered.
- **A portfolio view across projects.** Every project the user can see, judged by
  the same measures and put side by side: progress, work already late, high risks
  still open, overdue issues, changes waiting for a decision, deliverables
  accepted, and what is committed on contracts where the project - not the
  supplier - absorbs an overrun. What needs attention is named rather than scored,
  because a single health figure hides which of the six things is wrong. Nothing
  is stored: it reads the registers the projects already keep, in queries grouped
  across the whole set, so the view does not slow down as the portfolio grows. It
  sits beside the existing portfolio tree, under a "Santé" tab: the tree says how
  the projects are arranged, the board says which of them needs you.
- **The schedule table's columns can be resized and hidden.** They had fixed
  widths, which suited no particular content: "Priorité" was eighty pixels wide
  and showed "M…" where it meant "Moyenne". Every column can now be dragged wider
  or narrower, double-clicking a border restores its default, and a right-click on
  the header offers the list of columns with a tick against each - except the task
  name, which is the identity of the row and cannot be hidden. The arrangement is
  remembered **per project**, since a construction programme and a three-task list
  do not want the same columns.
- **A project can now produce documents.** Everything a set of PMI documents
  should say was recorded across the registers, and none of it could be handed to
  someone without Kubuno. From the File tab, a project now produces its charter,
  a status report, a closure report, the risk register, the lessons register, the
  traceability matrix, the WBS dictionary and the integrated management plan -
  each assembled from the live registers and dropped in Drive as a **real,
  editable Kubuno document**, not a frozen PDF: it opens in the Word editor, can
  be reworked, and exports to .docx, .odt or PDF like any other. A document is
  offered only when the data behind it exists, and says why when it does not
  ("Aucun risque enregistré"). Producing never changes the project - it reads the
  registers - and each run creates a fresh, dated document rather than overwriting
  the last.
- **Subsidiary management plans.** The registers said *what* - which risks, which
  changes, which costs. None of them said *how*: above what score a risk must be
  escalated, beyond what variance a cost is a problem rather than noise, below
  what impact the project manager may decide alone. Those thresholds existed
  nowhere, so every artefact judged against a rule hard-coded in the module and
  identical for a three-task plan and a construction programme. A project can now
  plan each of the twelve areas - how it is run, by whom, with what procedures -
  and the few figures beside the prose are read back by the artefacts themselves.
  A threshold offered on a plan that does not read it is refused rather than
  quietly stored, and a plan switched on but never written is reported: it claims
  the area is governed while nothing says how.
- **The thresholds are read back where they matter.** The risk register now names
  the risks above the project's stated appetite as ones to **escalate**, not merely
  to own. The earned-value view says whether a deviation has passed what the
  project said it would tolerate, instead of leaving everyone to judge by eye. And
  a change request is marked as the board's or the project manager's according to
  the delegation the project wrote down - either limit is enough to send it to the
  board, and a request nobody has assessed yet is left undecided rather than
  presumed within authority. Where no threshold was set, nothing is presumed: each
  artefact keeps the judgement it had. A threshold is only read from an **active**
  plan, and the plans view says so where it applies: a figure saved on a plan that
  was switched off is stored but governs nothing, which is worth seeing rather
  than discovering.
- **A contract register that says who carries the risk.** A project can now record
  what it buys rather than builds: the statement of work, the supplier, the terms,
  the payment schedule - and, above all, the **contract type**, which is the field
  almost no register keeps and the one that decides who pays when the estimate
  turns out to be wrong. A fixed price puts an overrun on the supplier; a
  cost-reimbursable contract puts it straight back on the project. The committed
  total is therefore never shown as a single figure: it is split by who absorbs
  the overrun, because ninety-nine thousand committed of which forty-eight sit
  with the supplier is not the same exposure as ninety-nine thousand in day rates.
  Time-and-material contracts with no ceiling are called out on their own - that
  is not an amount, it is the absence of one, and nothing bounds what such a
  contract can cost.
- **Contracts left open now block the closure.** A contract outlives the project
  that signed it, so the closure checklist counts the ones still awarded or
  running among the things left undone. The register also refuses to award a
  contract with no committed value - it would commit something nobody can add up -
  and refuses to delete one that was awarded: the register keeps what was
  committed, and a contract that came to nothing is cancelled, not erased.
- **A project can now be closed, and closing it means confronting it.** Almost
  everything a closure report should say was already recorded - which deliverables
  were accepted, which changes were decided, which issues are still open, which
  requirements were never verified. What was missing was the act of putting the
  project in front of all of it before declaring it over. A closure checklist now
  runs against every register the project keeps and separates what is left
  **undone** from what is left **unwritten**. A project can still be closed with
  points open; it cannot be closed *quietly* - the reason is asked for, named
  against what remains, and kept with the closure. And it cannot be closed at all
  until someone answers the one question the charter asked: were the objectives
  met?
- **Lessons learned, with the part that travels.** Each lesson records the
  situation, what happened, and the **recommendation** - the only part any use to
  the next project. A lesson cannot be validated without one: without it, it is an
  anecdote that leaves the next project to work things out for itself. Lessons are
  recorded as positive, negative or mixed, because a register that holds only
  failures teaches people to hide them, and each can be traced back to the task,
  risk, issue or change that produced it.
- **Change control, with the rule that makes it worth having.** Anything asked for
  after the plan was agreed is now recorded as a change request: what is wanted,
  why, and how urgently. It is then **assessed** - how many days, how much money,
  and what it does to the scope, the risks and the quality - and only then decided
  on, by the project's owner. **A change nobody has assessed cannot be approved.**
  That refusal is the whole point: approving something whose cost nobody worked
  out is exactly what change control exists to prevent. A rejection has to say
  why, and a partial approval has to say what was kept. Once decided, a request
  can no longer be edited or deleted - the register keeps what the board actually
  read; a request that no longer applies is withdrawn, not erased.
- **What the approved changes have already done to the plan.** The register adds
  up the assessed impact of everything that was said yes to and reports it as one
  figure - so many days and so much money added since the baseline. It is the
  number that explains why a project no longer matches the plan it is being judged
  against, and nobody usually keeps it. It also points out approved changes for
  which no baseline was ever named: the change is in the plan, but nothing records
  what the plan became.
- **A communication plan that can be audited.** A project can now state who is
  told what, through which channel, in what form and how often - and, because the
  plan is crossed with the stakeholder register, it answers the question actually
  worth asking: **who receives nothing**. A regulator with power over the project
  and no line in the plan is the same defect as a requirement nothing realises,
  and the uncovered are listed weightiest first. Recording that something went out
  moves the next date forward by the communication's own frequency, so a report
  sent stops being counted as late; for a milestone or on-demand note, which has
  no next date to compute, the view says so rather than leaving a stale one.
- **A decision log that keeps the reasoning, not just the conclusion.** A project
  makes choices that outlive the reason for them. Each decision now records the
  question that had to be settled, what was chosen, why, **what was ruled out** -
  the half everyone forgets and the one worth the most six months later - and what
  it commits the project to. A decision can replace an earlier one, which is then
  marked superseded and reads as history rather than as a mistake, with each end
  of the chain naming the other. The log leads with its own defect: decisions
  recorded as taken with no reasoning behind them, which nobody will be able to
  revisit.
- **Quality, in numbers rather than in opinions.** A project could state what
  "good" meant in prose and never check it. It now keeps quality metrics - each
  with the way the number is obtained, a target, and the band that still counts as
  conforming - measured again and again rather than once. Three answers are kept
  apart on purpose: conforming, out of tolerance, and **not assessable** - a metric
  with no target is a number being collected, not a standard being held to, and
  calling it conforming would be an invention. A fourth case is called out
  separately: still inside tolerance, but close to the edge and heading that way.
  That one is invisible in a single reading and is usually the one worth acting on.
- **Checks that leave evidence.** A deliverable could be declared accepted with
  nothing to show for it. Quality checks now record, against a deliverable or a
  work package, what was verified and what it found; a check must qualify
  something, and one cannot be marked failed without saying what it turned up.
- **Cost of quality.** Expenses can be classified as prevention, appraisal,
  internal failure or external failure, and the view puts the two sides face to
  face: what the project spends to avoid failure against what it pays when that
  did not work. Nothing is entered twice - the classification hangs on the
  expenses already recorded - and what nobody classified is reported as such
  rather than folded into one of the four.
- **A stakeholder register, and a RACI beside it.** A project knew its tasks but
  not the people who could help or block it. The register records, for each one,
  how much power they hold and how much interest they take - the two axes of the
  usual grid, which sorts them into those to manage closely, keep satisfied, keep
  informed or merely watch. It also records how engaged they are *today* against
  how engaged the project *needs* them to be, on the five standard levels from
  unaware to leading. The gap between the two is the only actionable part: a
  register that notes only the present state describes a situation instead of
  asking for anything, so the view leads with who is furthest from where they need
  to be, weighted by how much they matter.
- **Who answers for each task.** A RACI matrix says, task by task, who does the
  work, who answers for it, who is consulted beforehand and who is told afterwards.
  One rule is enforced rather than suggested: **exactly one person answers for a
  task** - two accountable people is nobody accountable. Naming a second is refused
  by name, and the database itself forbids it. The matrix leads with what it is
  missing, which is why it is worth drawing: the tasks nobody answers for, and the
  tasks nobody is doing. Summary tasks are left out - their children already carry
  the roles.
- **Earned value: where the project will land, not just what it has spent.**
  From the budgets, the rates and the expenses above, the module computes **earned value**: what was planned to be done by a
  chosen status date, what has actually been done *valued at its budget*, and what it
  cost. The distinction matters because spend against budget says nothing on its own -
  a project that has burnt half its money may have done a tenth of the work. It reports
  the cost and schedule variances, the two performance indices, and a forecast of the
  final cost under whichever of the four standard assumptions the project stands behind,
  along with what performance the remaining work would have to achieve to still land on
  budget. A curve draws the three lines against time.
- **The measurement says when it cannot be trusted.** Indices computed over a plan
  that is half unbudgeted, or against hours nobody logged, read far better than the
  project is doing - a project with no timesheets shows a magnificent cost index
  because its labour never appears. The view now states, before any figure, how many
  packages are budgeted, how many hours are recorded, and how much of the cost is
  labour versus direct spend.
- **A risk register, and an issue log beside it.** A project had nowhere to write
  down what might still go wrong. It now keeps a register: each risk with its
  category, the early signs that would announce it, who watches it, and the
  response chosen - and the response offered depends on what kind of risk it is,
  because you do not mitigate an opportunity, you enhance it. **Opportunities are
  managed alongside threats**: a register that only records bad news teaches
  people to look one way. Risks are ranked by probability × impact on the usual
  five-by-five scale, and the register draws the probability/impact matrix, so
  exposure can be read as a shape rather than a list. Where a chance and an
  amount are known, the expected monetary value is computed - negative for a
  threat, positive for an opportunity - and summed into the provision the project
  ought to be holding.
- **A risk that comes true becomes an issue in one action.** The register is
  about the future; the issue log is about now, and keeping them apart is what
  stops a forecast from silently turning into a list of things that have already
  happened. Marking a risk as occurred opens the matching issue, carries over its
  description and severity, and keeps the link between the two - pressed twice, it
  does not open a second one. An issue cannot be closed without saying how it was
  resolved, and the log leads with the count that actually demands something: how
  many are open and past their date.
- **The plan is now numbered.** Every task has carried an empty "WBS" code since
  the beginning - the column existed, nothing ever filled it. Each element of the
  breakdown now has its outline number (1, 1.2, 1.2.3), derived from the tree
  itself and recomputed whenever the plan is reshaped, so a task moved under
  another takes its new address and its whole sub-branch with it. A **WBS
  dictionary** goes with it: for each work package, its statement of work,
  acceptance criteria, assumptions, quality requirements, risks, who is
  accountable - and, deliberately given its own place, **what the package
  excludes**. The line a work package is measured against when someone asks for
  one more thing.
- **Deliverables are followed through to acceptance.** A project could show every
  task green while nothing had actually been handed over and agreed. It now keeps
  the list of what it delivers - with a code, the work package that produces it,
  a due date and acceptance criteria - and each one is accepted or rejected by
  the project's owner, a rejection stating why. The count of accepted deliverables
  is the one measure of progress that cannot be talked up.
- **Requirements and their traceability matrix.** Requirements are recorded with
  their type, their MoSCoW priority, where they come from and how they will be
  verified - then traced to the deliverable that satisfies them and the work
  package that builds it. The matrix answers the two questions it exists for:
  which requirements nothing realises, and which deliverables no requirement
  justifies. A promise nobody is keeping, and work nobody asked for.
- **Projects now begin with a charter.** A project went straight to a task list,
  with nothing recording why it exists, who authorised it or what success would
  mean - the questions a plan is supposed to answer before its first task. Each
  management project now has a charter: its purpose and business case, objectives
  and success criteria, high-level requirements, assumptions and constraints,
  major risks, budget summary, sponsor, project manager and the authority granted
  to them. It can be **approved** by the project's owner, after which it becomes
  read-only: changing an approved charter means reopening it with a stated reason,
  which files the approved version as a dated revision rather than overwriting it.
  The charter also carries the high-level milestones the project commits to, and
  one action turns them into real milestones in the schedule - run it again after
  a change and it updates what it created instead of duplicating it. Like every
  other artifact, a project that does not want a charter can switch it off.
- **A project can keep several baselines and say which one counts.** Baselines were
  a flat list you picked from each time; one of them is now *the* reference the
  project is judged against - the first you capture, and any other you promote -
  and they can be renamed. A new comparison reports, task by task, how far the plan
  has drifted from what it promised, including the tasks that have since been
  removed rather than quietly dropping them.
- **Public holidays can be imported into a project's calendar.** One action fills
  the working calendar with the holidays of the country the instance serves, as
  non-working days you can still reopen one by one - a plan that works through a
  holiday says so explicitly.
- **The schedule now knows which days are worked.** A five-day task simply spanned
  five calendar days, weekend included, so every date past the first week was wrong
  for anyone working Monday to Friday. A project now has a working calendar - the
  days of the week it works, plus the days that depart from it: a public holiday
  that closes an open day, a catch-up Saturday that opens a closed one. Durations
  are counted in worked days, and changing the calendar marks the plan for
  recalculation.
- **Tasks can now be pinned to dates.** A task could only be pushed by the ones
  before it; a plan also has fixed points - work that cannot start before a permit,
  a milestone owed on a contractual date. A task can now be told not to start
  before, not to finish after, or to fall exactly on a given date, using the eight
  standard constraint types. When a fixed date cannot be met the task shows
  negative float rather than a schedule quietly pretending to fit.
- **Tasks can carry a deadline.** Separate from a constraint: a deadline never
  moves the schedule, it only reports that the task is finishing late.
- **A project now shows only what it uses.** Every project offered every view -
  schedule, board, calendar, workload, network, roadmap - plus baselines and the
  time log, burying a three-task plan under an interface built for a construction
  programme. A new settings panel lets a project state how it is run (predictive,
  agile or hybrid), which decides the view it opens on, and switch off the
  artifacts it does not need. Each change is saved as you make it, and the last
  remaining view cannot be switched off.
- **Projects shared with you are now listed.** A project someone shared could not
  be found anywhere - you had to be given a direct link. The projects list can now
  show them, and opening a shared project's file from Drive works too.
- **"Shared with me" view.** A new sidebar entry (and mobile tab) between Favourites
  and Trash opens the list of projects other people shared with you. It only lists
  what was shared - creating a project from there is not offered - and says so
  plainly when nothing has been shared with you yet.
- **Time log on tasks.** Each task in a management project gains a time log: dated
  entries with an activity (development, design, coordination, testing,
  documentation, other) and an optional comment, added and listed from the task
  inspector. The sum of a task's entries is rolled up into its "spent hours" (kept
  separate from the estimate), so the spent field now reflects logged time rather
  than a manual number.
- **Roadmap and release versions.** Management projects gain a "Roadmap" view (in the
  Affichage ribbon tab) that groups tasks into named release versions. Each version
  shows a progress bar and completed/open task counts, an editable name, an
  open/locked/closed status, and an optional due date; its related tasks are listed
  with completed ones struck through. Versions can be created, renamed and deleted,
  and a task can be assigned to a version from the task inspector. Finished versions
  are hidden behind a toggle.
- **Work tracking on tasks.** Each task now carries an estimated effort and time
  spent (hours), editable in the task inspector; the project's backstage shows the
  estimated and spent totals across all tasks.
- **Portfolio tree.** The Projects home gains a "Portefeuille" tab listing every
  project as an expandable tree - subprojects nested under their parent, with type,
  status and last-modified columns and a search. Click a row to open the project.
- **Project hierarchy.** A project can now be a subproject of another (a project is
  the "folder" of its children - one optional parent, any depth). The cloud project
  dashboard gains a Hierarchy card to set the parent and list subprojects; cycles and
  self-parenting are refused. Deleting a parent detaches its children to the root
  rather than deleting them.
- **Baselines for management projects.** Save a named snapshot of the planned
  schedule ("Définir" in the ribbon), then compare it to the current plan: the
  Gantt draws a thin ghost bar under each task at its planned position (red when
  the task has slipped later, green when earlier), a new **Écart** column shows the
  start variance in days, and a legend names the baseline being compared. Baselines
  can be listed, switched and deleted; the comparison is exact because it stores the
  computed schedule offsets, not a replayed history.
- **Projects now start from a type.** Creating a project opens a picker instead of
  dropping straight into an empty plan: **Management project** (the existing
  Gantt/critical-path planner) or **Cloud project** - a container of resources with
  an immutable, instance-unique identifier derived from its name (editable before
  creation, fixed after), and key/value labels.
- **Cloud projects use the same editor shell as management projects** - the ribbon
  (File / Home / View tabs), an editable title and the backstage - with their own
  pages switched from the View tab: a **dashboard** (project info, access, labels,
  resources cards), an **Access** page to grant people a role (viewer / commenter /
  editor) with a person search, and a **Labels** editor.
- **A cloud project's Resources are the Kubuno modules it uses.** The Resources page
  lists every installed module and lets the owner attach or detach any of them, so a
  project groups the modules it relies on - the sovereign counterpart of a cloud
  console's enabled services. The Consumption page explains that usage is tracked
  per module and account today, not yet per project.

### Changed

- **Documents has its own logo** - a blue shield carrying a page - instead of the
  generic document glyph it shared with everything else. It appears in the apps
  grid and on the browser tab while in Documents.
- Theme tokens: two colours for navigation labels (`--color-text-nav`,
  `--color-text-nav-active`). Every module carries the same token sheet, so the
  values must match across them - whichever bundle loads last would otherwise
  win. No visible change inside this module.
- Default application background token aligned with the core (`--body-bg` `#f8fafd`). Only
  visible when the module runs standalone: inside the shell the active theme sets it.

[Unreleased]: https://github.com/kubuno/office/compare/v0.1.10...HEAD
[0.1.10]: https://github.com/kubuno/office/releases/tag/v0.1.10
[0.1.9]: https://github.com/kubuno/office/releases/tag/v0.1.9
[0.1.8]: https://github.com/kubuno/office/releases/tag/v0.1.8
[0.1.7]: https://github.com/kubuno/office/releases/tag/v0.1.7
[0.1.6]: https://github.com/kubuno/office/releases/tag/v0.1.6
- **Listings now say which Drive file each item is backed by.** Documents, reports
  and whiteboards report their file (and, for a document, the file it was imported
  from) alongside the rest of their attributes, so maintenance can tell which files
  still belong to something instead of guessing.
- **Consistent form fields across the projects module.** Every field now uses the
  core UI primitives with matching height and font size on a given row - search
  boxes, date fields, the role and version selectors, and the task inspector - so
  neighbouring fields line up instead of mixing sizes.

### Fixed

- **Dates no longer show the day before.** A date without a time was read as UTC
  midnight, so anywhere west of Greenwich a due date displayed one day early.
- **Cards no longer stay white in the dark theme.** The project views painted
  their cards with a hard-coded white instead of the theme's surface colour, so
  they ignored the theme entirely.
- **Dictionary fields now grow to their text.** The last line of a long entry -
  typically what a work package *excludes*, the one read under pressure - was cut
  off behind a scrollbar.

- **A link that would create a loop is now refused.** Nothing stopped a chain of
  tasks from pointing back at itself, and the schedule then quietly gave up on the
  tasks caught in the loop, leaving them with default dates as if all were well.
  Such a link is now rejected as you draw it, naming why - and if a plan already
  contains one, the schedule says so instead of publishing dates it could not work out.
- **Switched-off artifacts no longer linger in the task inspector.** Turning off the
  time log or the roadmap removed them from the ribbon but left the time entries and
  the version selector sitting in the inspector.
- **Task links now mean what they say.** A link between two tasks could be set to
  start-to-start, finish-to-finish or start-to-finish, and given a lead or a lag in
  days - but the schedule ignored all of it and treated every link as a plain
  finish-to-start with no delay. Planned dates were therefore wrong wherever a plan
  used anything else. All four relationship types and signed lags are now honoured
  in both directions, so the critical path reflects the plan actually drawn.
- **Tasks now show their free float.** Alongside the existing float - how long a
  task can slip before the project finishes late - the inspector shows how long it
  can slip before it pushes the task that follows it. The two answer different
  questions, and a task can have plenty of one and none of the other.
- **Duplicating a project now copies the project.** It used to create an empty
  shell: only the project's own details were copied, and its tasks, subtasks,
  links, resources, assignments and versions were left behind. The copy now
  carries all of them, with every internal reference rebuilt so nothing points
  back at the original. Time entries, baselines and the people it was shared with
  are deliberately left out - hours record work someone actually did, a baseline
  is a commitment made on the original, and a copy starts private.
- **Deleting a task that does not exist no longer reports success.** The request
  answered "done" whether or not it had removed anything; it now says so.
- **Requests that changed nothing no longer report success.** Trashing, restoring
  or permanently deleting a project answered "done" even when it did nothing; they
  now say what went wrong - and permanent deletion states that the project must be
  in the trash first.
- **Deleting a document, spreadsheet, presentation, diagram or project now removes
  its file from Drive.** Permanent deletion used to drop only the database record
  and leave the file behind, so Drive kept listing files that could no longer be
  opened - clicking one answered "not found". Files you imported yourself
  (the original .docx/.xlsx of a converted document) are still kept.
- **Two projects with the same name no longer share (or destroy) one file.**
  Creating a project overwrote any Drive file that happened to carry the same
  name, so an earlier project silently lost its file and vanished from Drive.
  Each project now gets its own numbered file, and projects left without one -
  or sharing one - repair themselves on the next save.
- **Recent documents no longer list documents that were deleted.** The Documents
  start page kept its recent list in the browser, so deleted documents stayed on
  it and led nowhere when clicked; it now reflects what the server actually holds,
  like every other module.
- **Opening a file from the Browse tab now finds the right document.** Documents,
  spreadsheets, presentations, diagrams and projects were opened by following an
  identifier stored on the file, which could name an item that no longer existed -
  the file then opened onto nothing even though it was perfectly valid. The link
  recorded on the item itself is now used instead, with the stored identifier kept
  only as a fallback.
- **A project that cannot be opened now says so.** Opening a project that no longer
  exists - or that you have no access to - used to hang on "Loading…" forever; it
  now shows a clear "Project not found" message with a way back to your projects.
- **Opening a shared project no longer fails with "not found".** A project shared
  with you through the access panel could not be opened (the editor returned a 404);
  a project is now readable by its owner *and* its collaborators.
- The Projects editor no longer claims the generic `.json` extension and
  `application/json` type. It used to open **any** JSON file the user stored as a
  project (and mis-render it); only the Kubuno project format (`.kbprj`) opens in
  it now.
