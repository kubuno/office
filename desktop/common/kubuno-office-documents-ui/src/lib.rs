//! Kubuno Documents' window - the portable user interface of the Office module's desktop word processor, written
//! like a Windows Forms application, over the portable app of `kubuno-office-documents-common` (the launch
//! options, the open document's view state, the server session).
//!
//! It holds no operating-system window code: the Windows, Linux and macOS entry points all run [`WindowUi`], and
//! the framework puts the window on screen (Win32 + Direct2D on Windows, the platform layer and the CPU renderer
//! elsewhere). The library holds everything the Visual Studio designer links to render the views: the main form
//! [`DocumentWindow`] (`views/document_window.kbview` + `views/document_window.rs`) with its declarative ribbon,
//! the Backstage's user control [`BackstageInfo`], and the custom controls [`PageCanvas`] (the paginated
//! document), [`HorizontalRuler`], [`VerticalRuler`] and [`RulerCorner`].
//!
//! The sources are grouped by role (vskubuno `docs/DESKTOP-MIGRATION.md`, "Source layout"), each
//! view next to its code-behind of the same name:
//!
//! - `views/` - the top-level view: the document window (and the tests over the views);
//! - `pages/` - the Backstage's user control (`backstage_info`);
//! - `controls/` - the custom-drawn controls: `page_canvas`, `ruler/`;
//! - `doc/` - the platform half of the document engine: the text measuring (DirectWrite on Windows, the
//!   framework's portable text engine elsewhere) and the painting (through `Canvas`) of the pages the shared
//!   engine (`kubuno-office-docs-core`, common/core) lays out;
//! - `platform/` - what the views ask of the operating system: the clipboard, the IME, image decoding and the
//!   dates (Win32 on Windows, the framework's platform services elsewhere);
//! - `resources/` - the strings and icons (`resources.kbres`, `resources.fr.kbres`).
//!
//! [`api`] and [`model`] are desktop/common's, re-exported at their former place.

pub use kubuno_office_documents_common::{api, model};

pub mod controls;
pub mod doc;
pub mod pages;
pub mod platform;
pub mod views;
mod window_ui;

pub use controls::page_canvas::PageCanvas;
pub use controls::ruler::{HorizontalRuler, RulerCorner, VerticalRuler};
pub use pages::backstage_info::BackstageInfo;
pub use views::document_window::{DocumentWindow, Options};
pub use window_ui::WindowUi;

// `Resources::app_title()`, `Resources::status_page()`… - the strings of `resources/resources.kbres`
// (neutral English) and `resources/resources.fr.kbres`, in the current UI culture; `{Res key}` in the views.
kubuno_desktop::resources!(pub Resources, "resources/resources.kbres");

// The command icons (`{Res paste, Source=icons}` in the views): the icon set of the module, the same drawings as
// the web editor's. `resources/icons.kbres` and `assets/icons/` are generated from `office/common/icons` by
// `npm run icons` in `web/` (which reads the views to know what to embed) - never edited by hand. Each icon has its
// light and its dark drawing, and a 32 px one where a large button shows it: the framework picks the one to paint.
kubuno_desktop::resources!(pub Icons, "resources/icons.kbres");
