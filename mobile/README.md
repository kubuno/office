# Kubuno Office - mobile apps

The Android and iOS apps of Kubuno Office, written in Rust with Kubuno views (`.kbview`), and laid out like the
desktop apps (`../desktop`): one Cargo workspace (`Cargo.toml`), one folder per role, and - Office being one module
with several apps - three crates per app, named after it (`kubuno-office-<app>-mobile-...`). Today: **Documents**;
the other Office apps (spreadsheets, presentations, ...) join the same way.

```
mobile/
├── Cargo.toml                                          the mobile Cargo workspace
├── common/kubuno-office-documents-mobile-common/       Documents, complete and portable
│   ├── src/views/*.kbview                              its screens, edited in Visual Studio
│   ├── src/pm.rs                                       the document body (ProseMirror JSON) to blocks, and the edits
│   ├── src/net.rs, cache.rs, reader.rs, sharing.rs     server calls, offline cache, reader / editor, export / share
│   └── examples/                                       render the screens to PNG, no device needed
├── android/kubuno-office-documents-mobile-android/     its APK's entry point (com.kubuno.documents, launcher icon)
├── android/build-apk.sh                                builds the APK with the Java glue (file picker)
└── ios/kubuno-office-documents-mobile-ios/             its iOS app's entry point
```

The screens are rendered by the **shared Kubuno mobile renderer** and run by the **shared Android / iOS shells** -
both in the core repository (`core/mobile`), common to every module's mobile apps. This repository holds the Office
apps only.

In Visual Studio the projects are in the module's solution, under `Mobile/Common`, `Mobile/Android` and
`Mobile/iOS`.

## Kubuno Documents

This app is the Rust port of the module's Kotlin / Jetpack Compose app, which stays in the git history as the
functional reference. It talks to the Office module through the core (`/api/v1/office/documents/...`) with the
session of the shared sign-in.

Ported from the Kotlin app:

- Sign-in (server, login, two-factor) and sign-out through the core's shared screens and session.
- The home list: Recents, Browse (All, Starred, Shared with me, Trash) and Templates tabs, search, three sort orders,
  create (blank or from a template), import of a Word / OpenDocument file (system file picker), rename, star,
  duplicate, trash, restore, delete for good (after a confirmation).
- The reader: headings, paragraphs with their inline formatting (bold, italic, underline, strikethrough, text colour,
  highlight and links drawn as runs inside the paragraph, in lists and quotes too), lists with nesting and numbering, task lists, quotes,
  code, tables (one text line per row), images (server images and embedded `data:` images), page breaks. Long bodies
  are shown in slices.
- The editor: the editing session (join, keep-alive, leave), a block editor (the text in a multiline field written into the
  paragraph as you type, with line breaks and a "Rétablir" button; bold, italic, underline, heading
  level, bullet / numbered list, insert a paragraph, delete a block, add a paragraph at the end), saving with
  `If-Match` and `Idempotency-Key`, promotion of the draft, and the choice between your version and the server's
  when someone else saved in between.
- Export as Word (DOCX) or OpenDocument (ODT), saved on the phone or sent through the system share sheet, and
  "save to the original file" for imported documents.
- Sharing: public links (create with a permission, copy, send, revoke) and people (search, add with a permission,
  remove).
- Offline: the lists and the last 30 opened documents are kept in the app's private cache and shown when the server
  cannot be reached (read-only, flagged "Hors connexion"); signing out clears them.

Not ported yet (see the changelog for the reasons):

- Tables are shown as text rows (the renderer has no grid). Inline formatting is drawn for paragraphs, list items and
  quotes (not headings) with up to 10 runs per block (the text of any further run is appended to the tenth, in its
  look), and a paragraph with a forced line break keeps a single look. Editing a paragraph rewrites it with the marks
  of its first run (the formatting of the other runs is lost, as before), and the bold / italic / underline toggles
  apply to the whole block.
- Editing a paragraph that holds an image, a note or a field (it is shown, with a lock, and kept intact
  when the rest is edited); editing cells of a table; inserting images, tables or links.
- Comments and version history, multi-selection, grid view, push notifications, offline editing.
- The other Office apps: Spreadsheets, Presentations and the rest have no mobile app yet (the legacy Kotlin app was
  Documents only).

## Build

The shared mobile crates come from `kubuno/core` by git tag (`mobile-v*`), so this repository builds on its own.

```bash
# Portable app: tests (a fake Office server runs in-process), and the screens rendered to PNG files (any OS).
cargo test -p kubuno-office-documents-mobile-common
cargo run  -p kubuno-office-documents-mobile-common --example render_views -- <font.ttf> <out-dir>
# The same screens filled with sample documents (no server): the screenshots.
cargo run  -p kubuno-office-documents-mobile-common --features preview --example render_scenes -- <font.ttf> <out-dir>

# Android APK (needs the Android SDK + NDK, JDK 17+ and cargo-apk). The file picker needs the Java glue, so use the script.
bash android/build-apk.sh --target aarch64-linux-android          # add --release for a release build

# iOS (on a Mac with the iOS SDK).
cargo build -p kubuno-office-documents-mobile-ios --target aarch64-apple-ios-sim
```
