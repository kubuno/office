//! The layout engine's measurer - the core's `Measure`, the one door to the platform's text system.
//!
//! On Windows it is DirectWrite ([`windows_impl`]), or the portable engine with `KUBUNO_DOC_MEASURE=portable`;
//! off Windows it is the framework's portable text engine ([`portable_impl`]) - the very shaper the raster renderer paints the glyphs with, so a line
//! laid out here is a line drawn there. Document families resolve against the system fonts of each OS
//! (decision D2 of core/desktop/docs/PORTABLE-DESKTOP.md), so a font Windows has and Linux does not
//! falls back and the pagination may differ by a few words; the layout, the chrome and every other
//! pixel do not.
//!
//! Everything is cached, because the breaker measures **per token** and a page of prose is a few
//! hundred of them. The web caches the same things for the same reason (`canvas-engine.ts:599-642`),
//! keyed by its CSS font string (`TextMark::font_key`), so "the same font" means the same thing on
//! both sides.

#[cfg(windows)]
pub use windows_impl::Fonts;

#[cfg(not(windows))]
pub use portable_impl::PortableFonts as Fonts;

/// The portable measurer, on every OS: what Linux and macOS measure with, and what Windows measures with when
/// `KUBUNO_DOC_MEASURE=portable` asks for it (to compare the layout with the other systems' byte for byte).
pub use portable_impl::PortableFonts;

// ── Windows: DirectWrite ─────────────────────────────────────────────────────────────────────────
#[cfg(windows)]
mod windows_impl {
    use std::cell::RefCell;
    use std::collections::HashMap;

    use kubuno_office_docs_core::marks::TextMark;
    use kubuno_office_docs_core::measure::{Measure, WIDTH_CACHE_MAX};
    use windows::core::HSTRING;
    use windows::Win32::Graphics::DirectWrite::*;

    /// The widest layout box used for measurement. Never `f32::MAX`: DirectWrite's intermediate
    /// arithmetic overflows there and returns NaN metrics for some fonts.
    const UNBOUNDED: f32 = 65536.0;

    pub struct Fonts {
        dwrite: IDWriteFactory,
        /// `KUBUNO_DOC_MEASURE=portable`: measure with the framework's portable text engine, like Linux and macOS.
        portable: Option<super::PortableFonts>,
        formats: RefCell<HashMap<String, IDWriteTextFormat>>,
        widths: RefCell<HashMap<(String, String), f32>>,
        metrics: RefCell<HashMap<String, (f32, f32)>>,
    }

    fn weight(m: &TextMark) -> DWRITE_FONT_WEIGHT {
        if m.bold { DWRITE_FONT_WEIGHT_BOLD } else { DWRITE_FONT_WEIGHT_NORMAL }
    }

    fn style(m: &TextMark) -> DWRITE_FONT_STYLE {
        if m.italic { DWRITE_FONT_STYLE_ITALIC } else { DWRITE_FONT_STYLE_NORMAL }
    }

    impl Fonts {
        /// The measurer, on a DirectWrite factory of its own: measuring is needed outside painting
        /// (layout, hit testing, the designer) and must not depend on the paint device - which may not
        /// be a Direct2D one at all. `None` when DirectWrite is unavailable.
        pub fn new() -> Option<Self> {
            let dwrite: IDWriteFactory = unsafe { DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED).ok()? };
            let mut fonts = Self::with_factory(dwrite);
            if std::env::var("KUBUNO_DOC_MEASURE").is_ok_and(|v| v.trim().eq_ignore_ascii_case("portable")) {
                fonts.portable = super::PortableFonts::new();
            }
            Some(fonts)
        }

        fn with_factory(dwrite: IDWriteFactory) -> Self {
            Self { dwrite, portable: None, formats: RefCell::new(HashMap::new()), widths: RefCell::new(HashMap::new()), metrics: RefCell::new(HashMap::new()) }
        }

        /// The measuring format for a run's font (created once and reused). Painting does not use it:
        /// the canvas resolves the same font from a portable `TextFormat` (`doc::paint`).
        fn format(&self, m: &TextMark) -> Option<IDWriteTextFormat> {
            let key = m.font_key();
            if let Some(found) = self.formats.borrow().get(&key) {
                return Some(found.clone());
            }
            let format = unsafe {
                self.dwrite
                    .CreateTextFormat(&HSTRING::from(m.family()), None, weight(m), style(m), DWRITE_FONT_STRETCH_NORMAL, m.font_px(), &HSTRING::from("fr-FR"))
                    .ok()?
            };
            unsafe {
                // The breaker owns every break decision; DirectWrite must not make one of its own.
                let _ = format.SetWordWrapping(DWRITE_WORD_WRAPPING_NO_WRAP);
                // The baseline exactly at the font's ascent (what the canvas draws at `fillText(x, baseline)`),
                // whatever line gap DirectWrite's default spacing would add.
                let (asc, desc) = self.font_metrics(m);
                let _ = format.SetLineSpacing(DWRITE_LINE_SPACING_METHOD_UNIFORM, asc + desc, asc);
            }
            self.formats.borrow_mut().insert(key, format.clone());
            Some(format)
        }

        /// Which engine measures: `directwrite`, or `portable` (`KUBUNO_DOC_MEASURE=portable`).
        pub fn kind(&self) -> &'static str {
            if self.portable.is_some() { "portable" } else { "directwrite" }
        }

        /// Drops every cached format, width and metric (the fonts changed).
        pub fn clear(&self) {
            if let Some(p) = &self.portable {
                p.clear();
            }
            self.formats.borrow_mut().clear();
            self.widths.borrow_mut().clear();
            self.metrics.borrow_mut().clear();
        }

        /// The font's own ascent and descent, in document pixels - the browser's
        /// `fontBoundingBoxAscent/Descent` (line gap excluded).
        fn font_metrics(&self, m: &TextMark) -> (f32, f32) {
            let fs = m.font_px();
            let fallback = (fs * 0.92, fs * 0.28);
            let Some(face) = self.font_face(m) else { return fallback };
            let mut fm = DWRITE_FONT_METRICS::default();
            unsafe { face.GetMetrics(&mut fm) };
            if fm.designUnitsPerEm == 0 {
                return fallback;
            }
            let per_em = fm.designUnitsPerEm as f32;
            (fm.ascent as f32 / per_em * fs, fm.descent as f32 / per_em * fs)
        }

        fn font_face(&self, m: &TextMark) -> Option<IDWriteFontFace> {
            unsafe {
                let mut collection: Option<IDWriteFontCollection> = None;
                self.dwrite.GetSystemFontCollection(&mut collection, false).ok()?;
                let collection = collection?;
                let mut index = 0u32;
                let mut exists = windows::core::BOOL::default();
                collection.FindFamilyName(&HSTRING::from(m.family()), &mut index, &mut exists).ok()?;
                if !exists.as_bool() {
                    return None;
                }
                let family = collection.GetFontFamily(index).ok()?;
                let font = family.GetFirstMatchingFont(weight(m), DWRITE_FONT_STRETCH_NORMAL, style(m)).ok()?;
                font.CreateFontFace().ok()
            }
        }
    }

    impl Measure for Fonts {
        fn width(&self, text: &str, m: &TextMark) -> f32 {
            if let Some(p) = &self.portable {
                return p.width(text, m);
            }
            if text.is_empty() {
                return 0.0;
            }
            let key = (m.font_key(), text.to_string());
            if let Some(&w) = self.widths.borrow().get(&key) {
                return w;
            }
            let Some(format) = self.format(m) else { return 0.0 };
            let wide: Vec<u16> = text.encode_utf16().collect();
            let mut width = unsafe {
                match self.dwrite.CreateTextLayout(&wide, &format, UNBOUNDED, UNBOUNDED) {
                    Ok(layout) => {
                        let mut tm = DWRITE_TEXT_METRICS::default();
                        if layout.GetMetrics(&mut tm).is_ok() {
                            // Trailing whitespace included: a whitespace token is measured whole.
                            tm.widthIncludingTrailingWhitespace
                        } else {
                            0.0
                        }
                    }
                    Err(_) => 0.0,
                }
            };
            // Canvas `letterSpacing` adds after every character (the last one included).
            if m.letter_spacing != 0.0 {
                width += m.letter_spacing * text.chars().count() as f32;
            }
            let mut cache = self.widths.borrow_mut();
            if cache.len() >= WIDTH_CACHE_MAX {
                cache.clear();
            }
            cache.insert(key, width);
            width
        }

        fn ascent_descent(&self, m: &TextMark) -> (f32, f32) {
            if let Some(p) = &self.portable {
                return p.ascent_descent(m);
            }
            let key = m.font_key();
            if let Some(&v) = self.metrics.borrow().get(&key) {
                return v;
            }
            let v = self.font_metrics(m);
            self.metrics.borrow_mut().insert(key, v);
            v
        }
    }
}

// ── The framework's portable text engine (off Windows; on Windows on request) ──────────────────
mod portable_impl {
    use std::cell::RefCell;

    use kubuno_desktop_raster::TextEngine;
    use kubuno_office_docs_core::marks::TextMark;
    use kubuno_office_docs_core::measure::Measure;

    use crate::doc::paint::text_format;

    /// The document measurer off Windows: parley/fontique/skrifa behind the framework's [`TextEngine`],
    /// the same shaper the raster renderer draws the glyphs with. `TextEngine` already caches its
    /// measurements and metrics per `(text, format)`, so no cache is kept here.
    pub struct PortableFonts {
        engine: RefCell<TextEngine>,
    }

    impl PortableFonts {
        /// Always available: the engine ships its UI font and indexes the system fonts on demand.
        pub fn new() -> Option<Self> {
            Some(Self { engine: RefCell::new(TextEngine::new()) })
        }

        /// Which engine measures.
        pub fn kind(&self) -> &'static str {
            "portable"
        }

        /// Drops every cached measurement (the fonts changed) by rebuilding the engine.
        pub fn clear(&self) {
            *self.engine.borrow_mut() = TextEngine::new();
        }
    }

    impl Measure for PortableFonts {
        fn width(&self, text: &str, m: &TextMark) -> f32 {
            if text.is_empty() {
                return 0.0;
            }
            // The advance of the run, trailing whitespace included (`measure` == DirectWrite's
            // `widthIncludingTrailingWhitespace`), in the same format the painter draws it with.
            let format = text_format(m);
            let mut width = self.engine.borrow_mut().measure(text, &format);
            // Canvas `letterSpacing` adds after every character (the last one included).
            if m.letter_spacing != 0.0 {
                width += m.letter_spacing * text.chars().count() as f32;
            }
            width
        }

        fn ascent_descent(&self, m: &TextMark) -> (f32, f32) {
            // The vertical metrics the engine reports are per unit of font size; scale to document px.
            let format = text_format(m);
            let vm = self.engine.borrow_mut().format_metrics(&format);
            let fs = m.font_px();
            (vm.ascent * fs, vm.descent * fs)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use kubuno_office_docs_core::marks::TextMark;
    use kubuno_office_docs_core::measure::Measure;

    fn fonts() -> Option<Fonts> {
        Fonts::new()
    }

    /// The browser's lines are reproduced with the real Windows fonts (the recording is in the core's
    /// fixtures; without DirectWrite or a recording the test says so and skips). It is a DirectWrite
    /// parity check, so it runs on Windows only - off Windows the fonts are the OS's own (decision D2).
    #[cfg(windows)]
    #[test]
    fn the_browsers_lines_are_reproduced() {
        use kubuno_office_docs_core::layout::{paragraph, parity};
        let Some(f) = fonts() else {
            eprintln!("parity: no DirectWrite factory, skipped");
            return;
        };
        let cases = parity::recorded();
        if cases.is_empty() {
            eprintln!("parity: no recording, skipped");
            return;
        }
        let mut failures = Vec::new();
        for case in &cases {
            let para = match parity::paragraph_of(case) {
                Ok(p) => p,
                Err(why) => {
                    failures.push(format!("{}: {why}", case.name));
                    continue;
                }
            };
            let lines = paragraph::layout_paragraph(&para, case.width, &f);
            for d in parity::compare(case, &lines) {
                failures.push(format!("{}: {d}", case.name));
            }
        }
        assert!(failures.is_empty(), "{} disagreements:\n{}", failures.len(), failures.join("\n"));
    }

    #[test]
    fn a_wider_font_measures_wider_and_spacing_adds_per_character() {
        let Some(f) = fonts() else { return };
        let plain = TextMark::default();
        let bold = TextMark { bold: true, ..Default::default() };
        let w = f.width("Kubuno", &plain);
        assert!(w > 20.0);
        assert!(f.width("Kubuno", &bold) >= w);
        let spaced = TextMark { letter_spacing: 2.0, ..Default::default() };
        assert!((f.width("Kubuno", &spaced) - (w + 12.0)).abs() < 0.01);
    }
}
