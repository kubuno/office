//! The portable implementation of the slide renderer's [`Surface`] (`kubuno_office_slides_core::surface`)
//! over the framework's Canvas v2, and the text measurer that goes with it.
//!
//! The default renderer of the desktop framework is the CPU one, which lends no Direct2D device: paths,
//! gradients, text runs, images and clips go through `Canvas` (`fill_path`, `stroke_path`,
//! `draw_text_layout`, `draw_image`, `push_layer`) instead. [`crate::platform::d2d::D2dSurface`] stays for
//! `KUBUNO_RENDERER=d2d`. Like the Direct2D twin, shadows are the silhouette offset (unblurred) and the
//! CSS filters, the `multiply` tint and the text outline are not drawn.

use kubuno_desktop::ui::Canvas;
use kubuno_desktop::ui::Rect as GRect;
use kubuno_drive_desktop_app_controls::gfx::{self, Affine, Brush, Color, FontStyle, GradientStop, Image, Path as GPath, Pen, Point, TextFormat};
use kubuno_office_desktop_surface::{css, svg_arc_to, CanvasPainter, Shadow as PaintShadow, TextMeter};
use kubuno_office_slides_core::color::Rgba;
use kubuno_office_slides_core::model::Rect;
use kubuno_office_slides_core::richtext::{Measure, Style};
use kubuno_office_slides_core::surface::{Baseline, Font, LineCap, LineJoin, Matrix, Paint, Shadow, State, Stroke, Surface};
use kubuno_office_slides_core::{Cmd, Path};

use super::images::{ImageCache, ImageStore};

fn affine(m: &Matrix) -> Affine {
    Affine::new([m.a, m.b, m.c, m.d, m.e, m.f])
}

fn color(c: Rgba, alpha: f64) -> Color {
    Color::new(c.r as f32, c.g as f32, c.b as f32, (c.a * alpha) as f32)
}

fn stops(stops: &[(f64, Rgba)], alpha: f64) -> Vec<GradientStop> {
    stops.iter().map(|(o, c)| GradientStop { offset: *o as f32, color: color(*c, alpha) }).collect()
}

fn brush(paint: &Paint, alpha: f64) -> Brush {
    match paint {
        Paint::Solid(c) => Brush::Solid(color(*c, alpha)),
        Paint::Linear { x0, y0, x1, y1, stops: s } => Brush::Linear { start: Point::new(*x0 as f32, *y0 as f32), end: Point::new(*x1 as f32, *y1 as f32), stops: stops(s, alpha) },
        Paint::Radial { cx, cy, r, stops: s } => Brush::Radial { center: Point::new(*cx as f32, *cy as f32), radius_x: *r as f32, radius_y: *r as f32, stops: stops(s, alpha) },
    }
}

/// The path in the canvas' types (arcs become Bézier curves).
fn gfx_path(path: &Path) -> GPath {
    let mut p = GPath::new();
    let (mut cur, mut start) = ((0.0, 0.0), (0.0, 0.0));
    for c in &path.cmds {
        match *c {
            Cmd::MoveTo(x, y) => {
                p.move_to((x, y));
                cur = (x, y);
                start = cur;
            }
            Cmd::LineTo(x, y) => {
                p.line_to((x, y));
                cur = (x, y);
            }
            Cmd::CubicTo(a, b, c2, d, x, y) => {
                p.curve_to((a, b), (c2, d), (x, y));
                cur = (x, y);
            }
            Cmd::QuadTo(a, b, x, y) => {
                p.quad_to((a, b), (x, y));
                cur = (x, y);
            }
            Cmd::ArcTo { rx, ry, large, sweep, x, y } => {
                svg_arc_to(&mut p, cur, rx.max(0.0), ry.max(0.0), large, sweep, (x, y));
                cur = (x, y);
            }
            Cmd::Close => {
                p.close_path();
                cur = start;
            }
        }
    }
    p
}

fn text_format(font: &Font) -> TextFormat {
    let mut f = TextFormat::new(&css::first_family(&font.family), font.size.max(0.01) as f32, if font.bold { 700 } else { 400 });
    if font.italic {
        f = f.with_style(FontStyle::Italic);
    }
    f
}

fn shadow_of(st: &State) -> Option<(PaintShadow, Brush)> {
    st.shadow.filter(|s| s.color.a > 0.0).map(|s: Shadow| (PaintShadow { color: color(s.color, st.alpha), dx: s.dx, dy: s.dy }, Brush::Solid(color(s.color, st.alpha))))
}

/// The surface over one frame of a [`Canvas`]; the renderer's matrices are in window DIPs.
pub struct CanvasSurface<'a> {
    painter: CanvasPainter<'a>,
    store: &'a ImageStore,
    images: &'a mut ImageCache,
    /// How many layers are open (popped on drop).
    clips: usize,
}

impl<'a> CanvasSurface<'a> {
    pub fn new(canvas: &'a dyn Canvas, store: &'a ImageStore, images: &'a mut ImageCache) -> Self {
        Self { painter: CanvasPainter::new(canvas, 0.0, 0.0), store, images, clips: 0 }
    }

    /// The transform in force before the surface (the identity: the window's DIPs).
    pub fn outer(&self) -> Matrix {
        Matrix::IDENTITY
    }
}

impl Surface for CanvasSurface<'_> {
    fn fill_path(&mut self, path: &Path, paint: &Paint, st: &State) {
        // The `multiply` tint of an image is not drawn (as in the Direct2D twin it is a colour matrix over
        // the bitmap; a flat multiply fill would darken the whole slide).
        if st.multiply {
            return;
        }
        let p = gfx_path(path);
        self.painter.fill(&p, affine(&st.m), &brush(paint, st.alpha), shadow_of(st));
    }

    fn stroke_path(&mut self, path: &Path, paint: &Paint, stroke: &Stroke, st: &State) {
        let w = stroke.width.max(1e-6);
        let cap = match stroke.cap {
            LineCap::Butt => gfx::LineCap::Butt,
            LineCap::Round => gfx::LineCap::Round,
        };
        let mut pen = Pen::solid(w as f32);
        pen.start_cap = cap;
        pen.end_cap = cap;
        pen.join = match stroke.join {
            LineJoin::Miter => gfx::LineJoin::Miter,
            LineJoin::Round => gfx::LineJoin::Round,
        };
        if !stroke.dash.is_empty() {
            // Canvas v2 dashes are in multiples of the stroke width.
            pen.dash = Some(stroke.dash.iter().map(|d| (d / w) as f32).collect());
        }
        let p = gfx_path(path);
        self.painter.stroke(&p, affine(&st.m), &pen, &brush(paint, st.alpha), shadow_of(st));
    }

    fn fill_text(&mut self, text: &str, font: &Font, x: f64, y: f64, baseline: Baseline, paint: &Paint, ls: f64, st: &State) {
        if text.is_empty() {
            return;
        }
        let format = text_format(font);
        let m = self.painter.measure(text, &format);
        let (ascent, descent) = (m.ascent as f64, m.descent as f64);
        let base_y = match baseline {
            Baseline::Alphabetic => y,
            Baseline::Middle => y + (ascent - descent) / 2.0,
        };
        let top = base_y - ascent;
        let b = brush(paint, st.alpha);
        let mx = affine(&st.m);
        if ls == 0.0 {
            self.painter.text(text, &format, (x, top), mx, &b, shadow_of(st));
            return;
        }
        // Letter spacing: one glyph at a time, each advanced by its width and the spacing.
        let mut pen_x = x;
        for ch in text.chars() {
            let s = ch.to_string();
            self.painter.text(&s, &format, (pen_x, top), mx, &b, shadow_of(st));
            pen_x += self.painter.measure(&s, &format).width as f64 + ls;
        }
    }

    fn stroke_text(&mut self, _text: &str, _font: &Font, _x: f64, _y: f64, _color: Rgba, _width: f64, _ls: f64, _st: &State) {
        // The text outline (« Contour ») needs the glyph outlines: not drawn yet, as with Direct2D.
    }

    fn draw_image(&mut self, src: &str, crop: Option<Rect>, dst: Rect, st: &State) -> bool {
        let Some(image) = self.images.image(self.store, src) else { return false };
        let (nw, nh) = (image.width() as f64, image.height() as f64);
        let c = crop.unwrap_or(Rect { x: 0.0, y: 0.0, w: 1.0, h: 1.0 });
        let source = GRect::new((c.x * nw) as f32, (c.y * nh) as f32, ((c.x + c.w) * nw) as f32, ((c.y + c.h) * nh) as f32);
        let dest = GRect::new(dst.x as f32, dst.y as f32, (dst.x + dst.w) as f32, (dst.y + dst.h) as f32);
        let opacity = st.alpha as f32;
        self.painter.transformed(affine(&st.m), |canvas| canvas.draw_image(&image, &dest, Some(&source), opacity, None));
        true
    }

    fn image_size(&mut self, src: &str) -> Option<(f64, f64)> {
        let image: Image = self.images.image(self.store, src)?;
        Some((image.width() as f64, image.height() as f64))
    }

    fn push_clip(&mut self, path: &Path, m: &Matrix) {
        let clip = affine(m) * gfx_path(path);
        self.painter.canvas().push_layer(1.0, Some(&clip));
        self.clips += 1;
    }

    fn pop_clip(&mut self) {
        if self.clips > 0 {
            self.painter.canvas().pop_layer();
            self.clips -= 1;
        }
    }
}

impl Drop for CanvasSurface<'_> {
    fn drop(&mut self) {
        while self.clips > 0 {
            self.pop_clip();
        }
    }
}

/// The text measurer of the portable renderer: the engine the canvas draws with, so a width measured here
/// is the width drawn there. It needs no canvas, so the editing code can measure between frames.
#[derive(Default)]
pub struct CanvasMeasure {
    meter: TextMeter,
}

impl Measure for CanvasMeasure {
    fn width(&self, text: &str, style: &Style, ls: f64) -> f64 {
        if text.is_empty() {
            return 0.0;
        }
        let font = Font { family: style.family.clone(), size: style.size, bold: style.bold, italic: style.italic };
        self.meter.width(text, &text_format(&font)) as f64 + ls * text.chars().count() as f64
    }
}

/// What a control draws a slide on: Direct2D when the renderer lends a device (`KUBUNO_RENDERER=d2d`), the
/// framework's Canvas v2 otherwise (the default, portable renderer).
pub enum Backend<'a> {
    D2d(Box<super::d2d::D2dSurface<'a>>),
    Canvas(CanvasSurface<'a>),
}

impl<'a> Backend<'a> {
    /// The surface on `c`. `fonts` is the Direct2D font machinery, present whenever the renderer lends a device.
    pub fn open(
        c: &'a dyn kubuno_desktop::controls::ControlCanvas,
        fonts: Option<&'a super::d2d::Fonts>,
        store: &'a ImageStore,
        bitmaps: &'a mut super::images::BitmapCache,
        images: &'a mut ImageCache,
    ) -> Backend<'a> {
        match (c.renderer(), fonts) {
            (Some(renderer), Some(fonts)) => Backend::D2d(Box::new(super::d2d::D2dSurface::new(renderer, fonts, store, bitmaps))),
            _ => Backend::Canvas(CanvasSurface::new(c, store, images)),
        }
    }

    pub fn surface(&mut self) -> &mut dyn Surface {
        match self {
            Backend::D2d(s) => s.as_mut(),
            Backend::Canvas(s) => s,
        }
    }

    /// The transform in force before the surface was made (the caller's base matrix starts from it).
    pub fn outer(&self) -> Matrix {
        match self {
            Backend::D2d(s) => s.outer(),
            Backend::Canvas(s) => s.outer(),
        }
    }
}

/// The measurer a control lays text out with: DirectWrite's when it has made `fonts` (a Direct2D device was
/// lent), the portable engine's otherwise.
pub fn pick_measure(fonts: &Option<(usize, std::rc::Rc<super::d2d::Fonts>)>, canvas: &std::rc::Rc<CanvasMeasure>) -> std::rc::Rc<dyn Measure> {
    match fonts {
        Some((_, f)) => f.clone(),
        None => canvas.clone(),
    }
}
