//! What the Office desktop apps share to paint their custom surfaces through the framework's Canvas v2.
//!
//! The default renderer of the desktop framework is the CPU one (`KUBUNO_RENDERER=raster`): it lends no
//! Direct2D device (`Control::renderer()` is `None`), so a control that only knew how to draw with Direct2D
//! paints nothing. Each app keeps its Direct2D surface for `KUBUNO_RENDERER=d2d` and implements its engine's
//! surface trait a second time over a [`Canvas`]; the pieces that do not depend on an engine live here:
//!
//! * [`css`]: CSS colours and font families as the engines write them;
//! * [`svg_arc_to`]: SVG elliptical arcs as Bézier curves;
//! * [`CanvasPainter`]: filled and stroked paths, text, the unblurred silhouette shadow, under a window offset;
//! * [`TextMeter`]: text widths outside a paint pass, from the same engine the raster canvas draws with.

use std::cell::RefCell;
use std::collections::HashMap;

use kubuno_desktop::ui::Canvas;
pub use kubuno_drive_desktop_app_controls::gfx;
use kubuno_drive_desktop_app_controls::gfx::{Affine, Brush, Color, FillRule, Path, Pen, Point, TextFormat, TextLayout, TextMetrics};

/// CSS values as the engines write them.
pub mod css {
    use super::Color;

    /// The colour of a CSS paint: `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(...)`, `rgba(...)`. `None` for
    /// `none`/`transparent` and for a fully transparent colour (they do not paint). An unknown value is
    /// opaque black, so a shape stays visible.
    pub fn parse_color(css: &str) -> Option<Color> {
        let s = css.trim();
        if s.eq_ignore_ascii_case("none") || s.eq_ignore_ascii_case("transparent") {
            return None;
        }
        let (r, g, b, a) = if let Some(hex) = s.strip_prefix('#') {
            let v = |c: &str| u8::from_str_radix(c, 16).unwrap_or(0) as f32 / 255.0;
            let dup = |c: &str| v(&format!("{c}{c}"));
            match hex.len() {
                3 => (dup(&hex[0..1]), dup(&hex[1..2]), dup(&hex[2..3]), 1.0),
                6 => (v(&hex[0..2]), v(&hex[2..4]), v(&hex[4..6]), 1.0),
                8 => (v(&hex[0..2]), v(&hex[2..4]), v(&hex[4..6]), v(&hex[6..8])),
                _ => (0.0, 0.0, 0.0, 1.0),
            }
        } else if let Some(inner) = s.strip_prefix("rgba(").or_else(|| s.strip_prefix("rgb(")).and_then(|x| x.strip_suffix(')')) {
            let parts: Vec<&str> = inner.split(',').map(str::trim).collect();
            let n = |i: usize| parts.get(i).and_then(|p| p.parse::<f32>().ok());
            (n(0).unwrap_or(0.0) / 255.0, n(1).unwrap_or(0.0) / 255.0, n(2).unwrap_or(0.0) / 255.0, n(3).unwrap_or(1.0))
        } else {
            (0.0, 0.0, 0.0, 1.0)
        };
        (a > 0.0).then(|| Color::new(r, g, b, a))
    }

    /// The first family of a CSS list (`"Inter", Arial, sans-serif`); the generic families map to a face
    /// the portable canvas understands (it draws every family with its bundled font anyway).
    pub fn first_family(css: &str) -> String {
        for part in css.split(',') {
            let f = part.trim().trim_matches('"').trim_matches('\'').trim();
            if f.is_empty() {
                continue;
            }
            return match f.to_ascii_lowercase().as_str() {
                "sans-serif" | "system-ui" => "Arial".into(),
                "serif" => "Times New Roman".into(),
                "monospace" => "Consolas".into(),
                other if other.contains("arial") => "Arial".into(),
                _ => f.to_string(),
            };
        }
        "Arial".into()
    }
}

/// Appends to `path` the SVG elliptical arc (`A rx,ry 0 large sweep x,y`) from `from` to `to` as cubic
/// Béziers; degenerate radii give the straight line SVG specifies.
pub fn svg_arc_to(path: &mut Path, from: (f64, f64), rx: f64, ry: f64, large: bool, sweep: bool, to: (f64, f64)) {
    let arc = kurbo::SvgArc {
        from: kurbo::Point::new(from.0, from.1),
        to: kurbo::Point::new(to.0, to.1),
        radii: kurbo::Vec2::new(rx, ry),
        x_rotation: 0.0,
        large_arc: large,
        sweep,
    };
    match kurbo::Arc::from_svg_arc(&arc) {
        Some(a) => a.to_cubic_beziers(0.1, |p1, p2, p3| path.curve_to(p1, p2, p3)),
        None => path.line_to(to),
    }
}

/// A canvas shadow: the silhouette in `color`, offset by `(dx, dy)`, unblurred.
#[derive(Clone, Copy, Debug)]
pub struct Shadow {
    pub color: Color,
    pub dx: f64,
    pub dy: f64,
}

/// Draws on one frame of a [`Canvas`] under the control's offset in the window.
pub struct CanvasPainter<'a> {
    canvas: &'a dyn Canvas,
    origin: Affine,
}

impl<'a> CanvasPainter<'a> {
    /// A painter whose user space starts at `(left, top)` in window DIPs.
    pub fn new(canvas: &'a dyn Canvas, left: f64, top: f64) -> Self {
        Self { canvas, origin: Affine::translate((left, top)) }
    }

    /// The canvas under this painter.
    pub fn canvas(&self) -> &'a dyn Canvas {
        self.canvas
    }

    /// Runs `draw` under the window offset and then `m`.
    pub fn transformed(&self, m: Affine, draw: impl FnOnce(&dyn Canvas)) {
        self.canvas.push_transform(&(self.origin * m));
        draw(self.canvas);
        self.canvas.pop_transform();
    }

    /// Fills `path` (user space, after `m`) with `brush`, its `shadow` first when there is one.
    pub fn fill(&self, path: &Path, m: Affine, brush: &Brush, shadow: Option<(Shadow, Brush)>) {
        if let Some((sh, sb)) = shadow {
            self.transformed(Affine::translate((sh.dx, sh.dy)) * m, |c| c.fill_path(path, FillRule::NonZero, &sb));
        }
        self.transformed(m, |c| c.fill_path(path, FillRule::NonZero, brush));
    }

    /// Strokes `path` (user space, after `m`) with `pen` and `brush`, its `shadow` first when there is one.
    pub fn stroke(&self, path: &Path, m: Affine, pen: &Pen, brush: &Brush, shadow: Option<(Shadow, Brush)>) {
        if let Some((sh, sb)) = shadow {
            self.transformed(Affine::translate((sh.dx, sh.dy)) * m, |c| c.stroke_path(path, pen, &sb));
        }
        self.transformed(m, |c| c.stroke_path(path, pen, brush));
    }

    /// Draws one line of `text` with its top-left corner at `(x, y)` (user space, after `m`), the shadow
    /// first when there is one.
    pub fn text(&self, text: &str, format: &TextFormat, (x, y): (f64, f64), m: Affine, brush: &Brush, shadow: Option<(Shadow, Brush)>) {
        if text.is_empty() {
            return;
        }
        let metrics = self.canvas.measure_text(text, format);
        let layout = TextLayout::new(text, format.clone(), metrics.width + 4.0, metrics.height + 4.0);
        let at = Point::new(x as f32, y as f32);
        if let Some((sh, sb)) = shadow {
            self.transformed(Affine::translate((sh.dx, sh.dy)) * m, |c| c.draw_text_layout(&layout, at, &sb));
        }
        self.transformed(m, |c| c.draw_text_layout(&layout, at, brush));
    }

    /// The metrics of `text` on one line in `format`.
    pub fn measure(&self, text: &str, format: &TextFormat) -> TextMetrics {
        self.canvas.measure_text(text, format)
    }
}

/// Text widths outside a paint pass (hit tests, caret positions): the engine the raster canvas shapes
/// with, so a width measured here is the width drawn there. Cached per text and format.
pub struct TextMeter {
    engine: RefCell<kubuno_desktop_raster::TextEngine>,
    widths: RefCell<HashMap<(String, TextFormat), f32>>,
}

impl Default for TextMeter {
    fn default() -> Self {
        Self::new()
    }
}

impl TextMeter {
    pub fn new() -> Self {
        Self { engine: RefCell::new(kubuno_desktop_raster::TextEngine::new()), widths: RefCell::default() }
    }

    /// The advance of `text` on one line in `format`, trailing whitespace included.
    pub fn width(&self, text: &str, format: &TextFormat) -> f32 {
        if text.is_empty() {
            return 0.0;
        }
        let key = (text.to_string(), format.clone());
        if let Some(w) = self.widths.borrow().get(&key) {
            return *w;
        }
        let w = self.engine.borrow_mut().measure(text, format);
        let mut widths = self.widths.borrow_mut();
        if widths.len() > 8192 {
            widths.clear();
        }
        widths.insert(key, w);
        w
    }

    /// The font's ascent and descent in DIP at `format`'s size.
    pub fn ascent_descent(&self, format: &TextFormat) -> (f32, f32) {
        let m = self.engine.borrow_mut().format_metrics(format);
        (m.ascent * format.size, m.descent * format.size)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn colours_parse_like_the_web_writes_them() {
        assert_eq!(css::parse_color("#fff"), Some(Color::new(1.0, 1.0, 1.0, 1.0)));
        assert_eq!(css::parse_color("rgba(255, 0, 0, 0.5)"), Some(Color::new(1.0, 0.0, 0.0, 0.5)));
        assert_eq!(css::parse_color("none"), None);
        assert_eq!(css::parse_color("rgba(0,0,0,0)"), None);
        assert_eq!(css::parse_color("whatever"), Some(Color::new(0.0, 0.0, 0.0, 1.0)));
    }

    #[test]
    fn families_resolve_to_the_first_of_the_list() {
        assert_eq!(css::first_family("\"Inter\", Arial"), "Inter");
        assert_eq!(css::first_family("sans-serif"), "Arial");
        assert_eq!(css::first_family(""), "Arial");
    }

    #[test]
    fn a_meter_measures_wider_text_wider() {
        let meter = TextMeter::new();
        let f = TextFormat::new("Arial", 14.0, 400);
        assert!(meter.width("Hello world", &f) > meter.width("Hello", &f));
        assert_eq!(meter.width("", &f), 0.0);
    }
}
