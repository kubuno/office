//! The portable implementation of the board renderer's [`Surface`]
//! (`kubuno_office_whiteboard_core::render::Surface`) over the framework's Canvas v2.
//!
//! The default renderer of the desktop framework is the CPU one (`KUBUNO_RENDERER=raster`), which lends no
//! Direct2D device: a control can only draw through `Canvas` (paths with brushes and pens, transformed
//! text layouts). This surface keeps the Canvas 2D state the board painters rely on (current fill, stroke,
//! width, dash, alpha, font, transform), accumulates the current path and hands it to `fill_path` /
//! `stroke_path` / `draw_text_layout` on `fill` / `stroke` / `fill_text`. The Direct2D twin
//! (`crate::platform::surface`) is kept for `KUBUNO_RENDERER=d2d`.

use kubuno_desktop::ui::Canvas;
use kubuno_office_desktop_surface::{css, svg_arc_to, CanvasPainter, Shadow as PaintShadow};
use kubuno_drive_desktop_app_controls::gfx::{Affine, Brush, Color, LineCap, LineJoin, Path, Pen, TextFormat};
use kubuno_office_whiteboard_core::render::{Surface, TextAlign, TextBaseline};


/// The graphics state saved by `save` / `restore` (the current path is not part of it, as in canvas).
#[derive(Clone)]
struct GState {
    transform: Affine,
    fill: Option<Color>,
    stroke: Option<Color>,
    line_width: f64,
    dash: Vec<f64>,
    alpha: f64,
    shadow: Option<(Color, f64)>,
    font_px: f64,
    font_bold: bool,
    font_family: String,
    baseline: TextBaseline,
    align: TextAlign,
}

/// The surface over one frame of a [`Canvas`].
pub struct CanvasSurface<'a> {
    /// The control's offset in the window: every user transform is applied after it.
    painter: CanvasPainter<'a>,
    state: GState,
    stack: Vec<GState>,
    path: Path,
    /// The current point and the start of the current sub-path (for SVG arcs and `close_path`).
    current: (f64, f64),
}

fn color_of(s: &str) -> Option<Color> {
    css::parse_color(s)
}

impl<'a> CanvasSurface<'a> {
    /// A surface drawing on `canvas`; `(left, top)` is the control's offset in window DIPs.
    pub fn new(canvas: &'a dyn Canvas, left: f64, top: f64) -> Self {
        let state = GState {
            transform: Affine::IDENTITY,
            fill: Some(Color::BLACK),
            stroke: Some(Color::BLACK),
            line_width: 1.0,
            dash: Vec::new(),
            alpha: 1.0,
            shadow: None,
            font_px: 14.0,
            font_bold: false,
            font_family: "Arial".into(),
            baseline: TextBaseline::Top,
            align: TextAlign::Left,
        };
        Self { painter: CanvasPainter::new(canvas, left, top), state, stack: Vec::new(), path: Path::new(), current: (0.0, 0.0) }
    }

    fn with_alpha(&self, c: Color) -> Brush {
        Brush::Solid(Color::new(c.r, c.g, c.b, c.a * self.state.alpha as f32))
    }

    fn pen(&self) -> Pen {
        let w = self.state.line_width.max(1e-6) as f32;
        let mut pen = Pen::solid(w);
        pen.start_cap = LineCap::Round;
        pen.end_cap = LineCap::Round;
        pen.join = LineJoin::Round;
        if !self.state.dash.is_empty() {
            pen.dash = Some(self.state.dash.iter().map(|d| *d as f32 / w).collect());
        }
        pen
    }

    /// The shadow of the current state, with its (alpha-scaled) brush.
    fn shadow(&self) -> Option<(PaintShadow, Brush)> {
        self.state.shadow.map(|(color, oy)| (PaintShadow { color, dx: 0.0, dy: oy }, self.with_alpha(color)))
    }

    fn paint_path(&self, path: &Path, fill: bool) {
        // The canvas blurs the shadow; here it is the silhouette offset, unblurred.
        let color = if fill { self.state.fill } else { self.state.stroke };
        let shadow = self.shadow();
        let m = self.state.transform;
        match (fill, color) {
            (true, Some(c)) => self.painter.fill(path, m, &self.with_alpha(c), shadow),
            (true, None) => self.painter.fill(path, m, &Brush::Solid(Color::new(0.0, 0.0, 0.0, 0.0)), shadow),
            (false, Some(c)) => self.painter.stroke(path, m, &self.pen(), &self.with_alpha(c), shadow),
            (false, None) => self.painter.stroke(path, m, &self.pen(), &Brush::Solid(Color::new(0.0, 0.0, 0.0, 0.0)), shadow),
        }
    }

    fn text_format(&self) -> TextFormat {
        let weight = if self.state.font_bold { 700 } else { 400 };
        TextFormat::new(&css::first_family(&self.state.font_family), self.state.font_px as f32, weight)
    }
}

impl Surface for CanvasSurface<'_> {
    fn save(&mut self) {
        self.stack.push(self.state.clone());
    }
    fn restore(&mut self) {
        if let Some(s) = self.stack.pop() {
            self.state = s;
        }
    }

    fn set_transform(&mut self, a: f64, b: f64, c: f64, d: f64, e: f64, f: f64) {
        self.state.transform = Affine::new([a, b, c, d, e, f]);
    }
    fn translate(&mut self, x: f64, y: f64) {
        self.state.transform *= Affine::translate((x, y));
    }
    fn rotate(&mut self, radians: f64) {
        self.state.transform *= Affine::rotate(radians);
    }

    fn set_fill(&mut self, css: &str) {
        self.state.fill = color_of(css);
    }
    fn set_stroke(&mut self, css: &str) {
        self.state.stroke = color_of(css);
    }
    fn set_line_width(&mut self, w: f64) {
        self.state.line_width = w;
    }
    fn set_line_dash(&mut self, segments: &[f64]) {
        self.state.dash = segments.to_vec();
    }
    fn set_global_alpha(&mut self, a: f64) {
        self.state.alpha = a.clamp(0.0, 1.0);
    }
    fn set_shadow(&mut self, css: &str, _blur: f64, offset_y: f64) {
        self.state.shadow = color_of(css).map(|c| (c, offset_y));
    }
    fn clear_shadow(&mut self) {
        self.state.shadow = None;
    }

    fn set_font(&mut self, px: f64, bold: bool, family: &str) {
        self.state.font_px = px;
        self.state.font_bold = bold;
        self.state.font_family = family.to_string();
    }
    fn set_text_baseline(&mut self, b: TextBaseline) {
        self.state.baseline = b;
    }
    fn set_text_align(&mut self, a: TextAlign) {
        self.state.align = a;
    }

    fn begin_path(&mut self) {
        self.path = Path::new();
    }
    fn move_to(&mut self, x: f64, y: f64) {
        self.path.move_to((x, y));
        self.current = (x, y);
    }
    fn line_to(&mut self, x: f64, y: f64) {
        self.path.line_to((x, y));
        self.current = (x, y);
    }
    fn bezier_curve_to(&mut self, c1x: f64, c1y: f64, c2x: f64, c2y: f64, x: f64, y: f64) {
        self.path.curve_to((c1x, c1y), (c2x, c2y), (x, y));
        self.current = (x, y);
    }
    fn quadratic_curve_to(&mut self, cx: f64, cy: f64, x: f64, y: f64) {
        self.path.quad_to((cx, cy), (x, y));
        self.current = (x, y);
    }
    fn arc_svg(&mut self, rx: f64, ry: f64, large: bool, sweep: bool, x: f64, y: f64) {
        svg_arc_to(&mut self.path, self.current, rx, ry, large, sweep, (x, y));
    }
    fn arc(&mut self, cx: f64, cy: f64, r: f64, _start: f64, _end: f64) {
        // A full circle as two half-arcs (the board only draws full circles here: dots, knobs).
        self.move_to(cx + r, cy);
        self.arc_svg(r, r, false, true, cx - r, cy);
        self.arc_svg(r, r, false, true, cx + r, cy);
        self.close_path();
    }
    fn round_rect(&mut self, x: f64, y: f64, w: f64, h: f64, radius: f64) {
        let r = radius.min(w / 2.0).min(h / 2.0).max(0.0);
        self.move_to(x + r, y);
        self.line_to(x + w - r, y);
        self.arc_svg(r, r, false, true, x + w, y + r);
        self.line_to(x + w, y + h - r);
        self.arc_svg(r, r, false, true, x + w - r, y + h);
        self.line_to(x + r, y + h);
        self.arc_svg(r, r, false, true, x, y + h - r);
        self.line_to(x, y + r);
        self.arc_svg(r, r, false, true, x + r, y);
        self.close_path();
    }
    fn close_path(&mut self) {
        self.path.close_path();
    }
    fn fill(&mut self) {
        if self.state.fill.is_none() && self.state.shadow.is_none() {
            return;
        }
        let path = self.path.clone();
        self.paint_path(&path, true);
    }
    fn stroke(&mut self) {
        if self.state.stroke.is_none() || self.state.line_width <= 0.0 {
            return;
        }
        let path = self.path.clone();
        self.paint_path(&path, false);
    }

    fn fill_rect(&mut self, x: f64, y: f64, w: f64, h: f64) {
        if self.state.fill.is_none() {
            return;
        }
        let mut p = Path::new();
        p.move_to((x, y));
        p.line_to((x + w, y));
        p.line_to((x + w, y + h));
        p.line_to((x, y + h));
        p.close_path();
        self.paint_path(&p, true);
    }
    fn stroke_rect(&mut self, x: f64, y: f64, w: f64, h: f64) {
        if self.state.stroke.is_none() || self.state.line_width <= 0.0 {
            return;
        }
        let mut p = Path::new();
        p.move_to((x, y));
        p.line_to((x + w, y));
        p.line_to((x + w, y + h));
        p.line_to((x, y + h));
        p.close_path();
        self.paint_path(&p, false);
    }

    fn fill_text(&mut self, text: &str, x: f64, y: f64) {
        let Some(color) = self.state.fill else { return };
        if text.is_empty() {
            return;
        }
        let format = self.text_format();
        let m = self.painter.measure(text, &format);
        let (w, h) = (m.width as f64, m.height as f64);
        let ox = match self.state.align {
            TextAlign::Left => x,
            TextAlign::Center => x - w / 2.0,
            TextAlign::Right => x - w,
        };
        let oy = match self.state.baseline {
            TextBaseline::Top => y,
            TextBaseline::Bottom => y - h,
        };
        let brush = self.with_alpha(color);
        self.painter.text(text, &format, (ox, oy), self.state.transform, &brush, None);
    }

    fn measure_text(&mut self, text: &str) -> f64 {
        self.painter.measure(text, &self.text_format()).width as f64
    }
}
