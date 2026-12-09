//! The portable implementation of the diagram [`Surface`] (`kubuno_office_diagrams_core::canvas`) over the
//! framework's Canvas v2.
//!
//! The default renderer of the desktop framework is the CPU one, which lends no Direct2D device: the core's
//! device-space paths, strokes and text runs go through `Canvas` (`fill_path`, `stroke_path`,
//! `draw_text_layout`) instead. [`crate::platform::surface::D2DSurface`] stays for `KUBUNO_RENDERER=d2d`.
//! Shadows are the silhouette offset and unblurred, as in the Direct2D twin.

use kubuno_desktop::ui::Canvas;
use kubuno_drive_desktop_app_controls::gfx::{self, Affine, Brush, Color, FontStyle, Path as GPath, Pen, TextFormat};
use kubuno_office_desktop_surface::{css, CanvasPainter, Shadow as PaintShadow, TextMeter};
use kubuno_office_diagrams_core::canvas::{Font, LineCap, LineJoin, Path, PathEl, Shadow, Stroke, Surface, TextMetrics, TextRun};
use kubuno_office_diagrams_core::color::Rgba;
use kubuno_office_diagrams_core::editor::TextMeasure;

fn color(c: Rgba) -> Color {
    Color::new(c.r, c.g, c.b, c.a)
}

fn gfx_path(path: &Path) -> GPath {
    let mut p = GPath::new();
    for el in &path.els {
        match *el {
            PathEl::MoveTo(a) => p.move_to((a.x, a.y)),
            PathEl::LineTo(a) => p.line_to((a.x, a.y)),
            PathEl::CubicTo(a, b, c) => p.curve_to((a.x, a.y), (b.x, b.y), (c.x, c.y)),
            PathEl::Close => p.close_path(),
        }
    }
    p
}

/// The format the canvas draws `font` with (the portable canvas maps every family to its bundled face).
fn text_format(font: &Font) -> TextFormat {
    let family = css::first_family(&font.families.join(","));
    let mut f = TextFormat::new(&family, font.size as f32, if font.bold { 700 } else { 400 });
    if font.italic {
        f = f.with_style(FontStyle::Italic);
    }
    f
}

fn pen(s: &Stroke) -> Pen {
    let cap = |c: LineCap| match c {
        LineCap::Butt => gfx::LineCap::Butt,
        LineCap::Round => gfx::LineCap::Round,
        LineCap::Square => gfx::LineCap::Square,
    };
    let w = s.width.max(1e-6);
    let mut p = Pen::solid(w as f32);
    p.start_cap = cap(s.cap);
    p.end_cap = cap(s.cap);
    p.join = match s.join {
        LineJoin::Miter => gfx::LineJoin::Miter,
        LineJoin::Round => gfx::LineJoin::Round,
        LineJoin::Bevel => gfx::LineJoin::Bevel,
    };
    p.miter_limit = s.miter_limit as f32;
    if !s.dash.is_empty() {
        // Canvas v2 dashes are in multiples of the stroke width.
        p.dash = Some(s.dash.iter().map(|d| (d / w) as f32).collect());
        p.dash_offset = (s.dash_offset / w) as f32;
    }
    p
}

fn shadow_of(shadow: Option<&Shadow>) -> Option<(PaintShadow, Brush)> {
    shadow.filter(|s| s.color.a > 0.0).map(|s| (PaintShadow { color: color(s.color), dx: s.offset_x, dy: s.offset_y }, Brush::Solid(color(s.color))))
}

/// The surface over one frame of a [`Canvas`]; the core's device space is the window's DIPs.
pub struct CanvasSurface<'a> {
    painter: CanvasPainter<'a>,
}

impl<'a> CanvasSurface<'a> {
    pub fn new(canvas: &'a dyn Canvas) -> Self {
        Self { painter: CanvasPainter::new(canvas, 0.0, 0.0) }
    }
}

impl Surface for CanvasSurface<'_> {
    fn fill_path(&mut self, path: &Path, c: Rgba, shadow: Option<&Shadow>) {
        if c.a <= 0.0 && shadow.is_none() {
            return;
        }
        let p = gfx_path(path);
        self.painter.fill(&p, Affine::IDENTITY, &Brush::Solid(color(c)), shadow_of(shadow));
    }

    fn stroke_path(&mut self, path: &Path, stroke: &Stroke, shadow: Option<&Shadow>) {
        if stroke.width <= 0.0 {
            return;
        }
        let p = gfx_path(path);
        self.painter.stroke(&p, Affine::IDENTITY, &pen(stroke), &Brush::Solid(color(stroke.color)), shadow_of(shadow));
    }

    fn fill_text(&mut self, run: &TextRun<'_>, shadow: Option<&Shadow>) {
        let format = text_format(run.font);
        let m = self.painter.measure(run.text, &format);
        let t = run.transform;
        let transform = Affine::new([t.a, t.b, t.c, t.d, t.e, t.f]);
        // `origin` is the baseline; the layout's top is one ascent above it.
        self.painter.text(run.text, &format, (run.origin.x, run.origin.y - m.ascent as f64), transform, &Brush::Solid(color(run.color)), shadow_of(shadow));
    }

    fn measure_text(&mut self, text: &str, font: &Font) -> TextMetrics {
        let m = self.painter.measure(text, &text_format(font));
        em_metrics(m.width, m.ascent, m.descent, font)
    }
}

fn em_metrics(width: f32, ascent: f32, descent: f32, font: &Font) -> TextMetrics {
    let em = (ascent + descent).max(1e-6);
    TextMetrics { width: width as f64, em_ascent: (ascent / em) as f64 * font.size, em_descent: (descent / em) as f64 * font.size }
}

/// Text widths outside a frame (the connector labels' hit test): the engine the canvas draws with.
pub struct MeterMeasure<'a>(pub &'a TextMeter);

impl TextMeasure for MeterMeasure<'_> {
    fn text_width(&mut self, text: &str, font: &Font) -> f64 {
        self.0.width(text, &text_format(font)) as f64
    }
}

/// Runs `draw` with a surface on `c`: the Direct2D one when the renderer lends a device
/// (`KUBUNO_RENDERER=d2d`), else the Canvas v2 one (the default, portable renderer).
pub fn with_surface(c: &dyn kubuno_desktop::controls::ControlCanvas, cache: &super::surface::SurfaceCache, draw: impl FnOnce(&mut dyn Surface)) {
    match c.renderer() {
        Some(r) => {
            if let Ok(mut surface) = super::surface::D2DSurface::new(&r.d2d_context, &r.d2d_factory, &r.dwrite, cache) {
                draw(&mut surface);
            }
        }
        None => draw(&mut CanvasSurface::new(c)),
    }
}
