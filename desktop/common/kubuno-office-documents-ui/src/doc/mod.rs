//! The Windows half of the document engine: DirectWrite measuring ([`fonts`], the core's
//! `Measure`) and the painting of the core's pages through the framework's `Canvas` ([`paint`]).
//!
//! The engine itself - parse, line breaking, tables, pagination, caret geometry, editing - is the
//! platform-neutral `kubuno_office_docs_core`, a port of the web editor's `canvas-engine.ts`.

pub mod fonts;
#[cfg(not(windows))]
pub mod families;
pub mod paint;

/// Document pixels: CSS px at 96 dpi.
pub type DocPx = f32;
