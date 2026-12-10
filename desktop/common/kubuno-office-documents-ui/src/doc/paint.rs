//! Painting the page canvas: the backdrop, the sheets, and the core's pages on them - a port of
//! `paintLayout` / `renderDocument` (`canvas-engine.ts:2418-2960`) onto the framework's drawing
//! surface (`Canvas`, its v2 primitives: transforms, layers, paths, images and text layouts).
//!
//! Nothing here names a device: the same code paints through Direct2D on Windows today and through
//! the portable raster canvas once that backend draws the window.
//!
//! Every page is drawn under one transform (`scale(zoom)` then its place in the view), in
//! **document pixels**, its content box at the page's margins: scrolling and zooming move the
//! transform, never the content, so a cached layout stays valid across both. Nothing under the page
//! transform is snapped to the pixel grid (paths, not `fill_rounded`): snapping would quantise
//! document coordinates to the viewport's grid and make the text crawl while scrolling.
//!
//! What is painted, in the web's order: table cell grounds, then each line's spans (highlight
//! ground, glyphs at the baseline - raised or lowered for super/subscript -, underline and strike
//! as 1 px bars at `baseline + 2` and `baseline − 0.35 ascent`), inline and block images, table
//! borders resolved per edge, then the selection over everything (translucent, the union filled
//! once: `rgba(87,133,253,0.5)` focused, `rgba(179,179,179,0.5)` not), then the caret.

use std::cell::RefCell;
use std::collections::HashMap;

use kubuno_drive_desktop_app_controls::geometry::Rect;
use kubuno_drive_desktop_app_controls::gfx::{self, Affine, Brush, Color, FillRule, FontStyle, Path, Pen, Point, TextFormat, TextLayout};
use kubuno_drive_desktop_app_controls::Canvas;
use kubuno_office_docs_core::layout::decor::{Label, PageDecor};
use kubuno_office_docs_core::layout::tables::{self, BorderStyle, CellFill};
use kubuno_office_docs_core::layout::{LayoutLine, LayoutParagraph, LayoutSpan, LayoutTable, PageLayout, SelectionRect, SpanKind};
use kubuno_office_docs_core::marks::{Script, TextMark, PT_PX};
use kubuno_office_docs_core::measure::Measure;

use super::fonts::Fonts;
use crate::model::state::PagePlace;
use crate::platform::images::ImageCache;

/// Word's canvas grey (the light theme's backdrop).
pub const BACKDROP: Color = rgb(0xE6, 0xE6, 0xE6);
const PAPER: Color = rgb(0xFF, 0xFF, 0xFF);
/// The page edge: a flat outline, no shadow (measured off Word).
pub const PAGE_EDGE: Color = rgb(0xD0, 0xD0, 0xD0);
/// `DEFAULT_CLR`: pure black ink.
const INK: Color = rgb(0x00, 0x00, 0x00);
/// The selection over the text (`renderDocument`).
const SEL_FOCUSED: Color = Color { r: 87.0 / 255.0, g: 133.0 / 255.0, b: 253.0 / 255.0, a: 0.5 };
const SEL_BLURRED: Color = Color { r: 179.0 / 255.0, g: 179.0 / 255.0, b: 179.0 / 255.0, a: 0.5 };
/// An image that is not loaded (`#f1f3f4` with a `#dadce0` edge).
const IMG_PLACEHOLDER: Color = rgb(0xF1, 0xF3, 0xF4);
const IMG_PLACEHOLDER_EDGE: Color = rgb(0xDA, 0xDC, 0xE0);

pub const fn rgb(r: u8, g: u8, b: u8) -> Color {
    Color { r: r as f32 / 255.0, g: g as f32 / 255.0, b: b as f32 / 255.0, a: 1.0 }
}

/// A CSS colour: `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()`/`rgba()`, and the named colours documents
/// and pasted HTML actually use. `None` for anything else (the caller keeps its default).
pub fn css_color(s: &str) -> Option<Color> {
    let s = s.trim().to_ascii_lowercase();
    if let Some(hex) = s.strip_prefix('#') {
        let n = |i: usize, len: usize| u8::from_str_radix(&hex[i..i + len], 16).ok();
        return match hex.len() {
            3 => Some(rgb(n(0, 1)? * 17, n(1, 1)? * 17, n(2, 1)? * 17)),
            6 => Some(rgb(n(0, 2)?, n(2, 2)?, n(4, 2)?)),
            8 => {
                let mut c = rgb(n(0, 2)?, n(2, 2)?, n(4, 2)?);
                c.a = n(6, 2)? as f32 / 255.0;
                Some(c)
            }
            _ => None,
        };
    }
    if let Some(inner) = s.strip_prefix("rgba(").or_else(|| s.strip_prefix("rgb(")).and_then(|r| r.strip_suffix(')')) {
        let parts: Vec<f32> = inner.split(',').filter_map(|p| p.trim().trim_end_matches('%').parse::<f32>().ok()).collect();
        if parts.len() >= 3 {
            let a = parts.get(3).copied().unwrap_or(1.0);
            return Some(Color { r: parts[0] / 255.0, g: parts[1] / 255.0, b: parts[2] / 255.0, a });
        }
        return None;
    }
    let named = match s.as_str() {
        "black" => rgb(0, 0, 0),
        "white" => rgb(255, 255, 255),
        "red" => rgb(255, 0, 0),
        "green" => rgb(0, 128, 0),
        "lime" => rgb(0, 255, 0),
        "blue" => rgb(0, 0, 255),
        "yellow" => rgb(255, 255, 0),
        "cyan" | "aqua" => rgb(0, 255, 255),
        "magenta" | "fuchsia" => rgb(255, 0, 255),
        "gray" | "grey" => rgb(128, 128, 128),
        "silver" => rgb(192, 192, 192),
        "orange" => rgb(255, 165, 0),
        "purple" => rgb(128, 0, 128),
        "navy" => rgb(0, 0, 128),
        "maroon" => rgb(128, 0, 0),
        "olive" => rgb(128, 128, 0),
        "teal" => rgb(0, 128, 128),
        "transparent" => Color { r: 0.0, g: 0.0, b: 0.0, a: 0.0 },
        _ => return None,
    };
    Some(named)
}

/// What a frame paints with.
pub struct Frame<'a> {
    /// The surface the page canvas received: every pixel of the document goes through it.
    pub c: &'a dyn Canvas,
    pub fonts: &'a Fonts,
    pub images: &'a mut ImageCache,
    pub zoom: f32,
    /// Device pixels per DIP.
    pub scale: f32,
    pub edge: Color,
    pub focused: bool,
    /// Affichage › Marques ¶.
    pub show_marks: bool,
    /// Affichage › Limites du texte.
    pub show_bounds: bool,
    /// The line gap of each run font (`TextMark::font_key`), from the canvas, for this paint.
    pub line_gaps: RefCell<HashMap<String, f32>>,
}

// ── Drawing helpers over the canvas ──────────────────────────────────────────────────────────────
// All of them work in the CURRENT transform (page or content coordinates) and never snap.

/// The affine matrix `[m11 m12; m21 m22; dx dy]` (Direct2D's row-vector layout, kurbo's
/// coefficients), computed in `f32` and widened exactly so the backend gets the same numbers back.
fn affine(m11: f32, m12: f32, m21: f32, m22: f32, dx: f32, dy: f32) -> Affine {
    Affine::new([m11 as f64, m12 as f64, m21 as f64, m22 as f64, dx as f64, dy as f64])
}

fn matrix(zoom: f32, x: f32, y: f32) -> Affine {
    affine(zoom, 0.0, 0.0, zoom, x, y)
}

fn translate(x: f32, y: f32) -> Affine {
    affine(1.0, 0.0, 0.0, 1.0, x, y)
}

/// Adds `r` to `path` as one closed subpath (clockwise on screen, so a union of several fills
/// non-zero without holes).
fn add_rect(path: &mut Path, r: &Rect) {
    let (l, t, rr, b) = (r.left as f64, r.top as f64, r.right as f64, r.bottom as f64);
    path.move_to((l, t));
    path.line_to((rr, t));
    path.line_to((rr, b));
    path.line_to((l, b));
    path.close_path();
}

fn rect_path(r: &Rect) -> Path {
    let mut path = Path::new();
    add_rect(&mut path, r);
    path
}

fn line_path(x0: f32, y0: f32, x1: f32, y1: f32) -> Path {
    let mut path = Path::new();
    path.move_to((x0 as f64, y0 as f64));
    path.line_to((x1 as f64, y1 as f64));
    path
}

/// A plain filled rectangle.
fn fill_rect(c: &dyn Canvas, r: &Rect, color: &Color) {
    c.fill_path(&rect_path(r), FillRule::NonZero, &Brush::Solid(*color));
}

/// A rectangle outline `width` wide in the current transform's units (document pixels under the
/// page transform: a zoomed-in page gets a proportionally thicker edge, as paper should).
fn stroke_rect(c: &dyn Canvas, r: &Rect, color: &Color, width: f32) {
    c.stroke_path(&rect_path(r), &Pen::solid(width), &Brush::Solid(*color));
}

/// The pen of a web border style (`dashed`, `dotted`) or a solid one. Dashes are in multiples of
/// the width with flat caps: `dashed` is Direct2D's `DASH` preset (`[2, 2]`), `dotted` its `DOT`
/// preset (`[0, 2]`), exactly what this painter always drew.
fn border_pen(width: f32, dash: Option<&str>) -> Pen {
    let dash = match dash {
        Some("dashed") => Some(vec![2.0, 2.0]),
        Some("dotted") => Some(vec![0.0, 2.0]),
        _ => None,
    };
    Pen { dash, ..Pen::solid(width) }
}

/// A straight line; `dash` is the web's border style (`dashed`, `dotted`) or none.
#[allow(clippy::too_many_arguments)]
fn line(c: &dyn Canvas, x0: f32, y0: f32, x1: f32, y1: f32, color: &Color, width: f32, dash: Option<&str>) {
    c.stroke_path(&line_path(x0, y0, x1, y1), &border_pen(width, dash), &Brush::Solid(*color));
}

/// The portable text format of a run's font: what `Fonts` measures it with (family, px size,
/// bold 700 / normal 400, italic, normal stretch, `fr-FR`, no wrapping - the breaker owns every
/// break decision). `pub(crate)` so the off-Windows measurer (`doc::fonts`) measures a run with the
/// very same format the painter resolves it from.
pub(crate) fn text_format(m: &TextMark) -> TextFormat {
    let weight = if m.bold { gfx::weight::BOLD } else { gfx::weight::NORMAL };
    // Off Windows a family the system lacks is replaced by its metric-compatible stand-in (`doc::families`).
    #[cfg(not(windows))]
    let family = crate::doc::families::substitute(m.family());
    #[cfg(windows)]
    let family = std::borrow::Cow::Borrowed(m.family());
    let format = TextFormat::new(&family, m.font_px(), weight);
    if m.italic {
        format.with_style(FontStyle::Italic)
    } else {
        format
    }
}

/// One already-positioned run of text with its first baseline at `(x, baseline)`.
///
/// The document body's door. No alignment, no trimming, no wrapping - the ported breaker has
/// already decided every one of those, and letting the text engine revisit any of them is how
/// the two engines drift apart. The layout box is placed so the first baseline lands on
/// `baseline` (see the line gap below); `max_w`/`max_h` only bound it.
#[allow(clippy::too_many_arguments)]
fn draw_run(f: &Frame<'_>, text: &str, m: &TextMark, x: f32, baseline: f32, max_w: f32, max_h: f32, ink: &Color) {
    let (ascent, _) = f.fonts.ascent_descent(m);
    let format = text_format(m);
    // A layout puts its first baseline one LINE GAP plus one ascent below the box's top (DirectWrite's
    // default line spacing places the font's whole line gap above the line), where the measuring
    // format put it at the ascent alone (uniform spacing). The gap comes from the canvas's own
    // metrics, once per font and paint.
    let gap = *f.line_gaps.borrow_mut().entry(m.font_key()).or_insert_with(|| f.c.measure_text("", &format).line_gap);
    let layout = TextLayout::new(text, format, max_w.max(0.0), max_h.max(0.0));
    f.c.draw_text_layout(&layout, Point::new(x, baseline - ascent - gap), &Brush::Solid(*ink));
}

/// One page: its sheet at `place` (screen DIP), its content at the margins, then the selection
/// rectangles and the caret given in content-box coordinates.
#[allow(clippy::too_many_arguments)]
pub fn draw_page(
    f: &mut Frame<'_>,
    page: &PageLayout,
    place: &PagePlace,
    margins: (f32, f32),
    size: (f32, f32),
    selection: &[SelectionRect],
    caret: Option<(f32, f32, f32, f32)>,
    decor: Option<&PageDecor>,
    right_margin: f32,
    bottom_margin: f32,
) {
    let c = f.c;
    c.push_transform(&matrix(place.w / size.0.max(1.0), place.x, place.y));
    let paper = Rect::new(0.0, 0.0, size.0, size.1);
    let ground = decor.and_then(|d| d.background.as_deref()).and_then(css_color).unwrap_or(PAPER);
    fill_rect(c, &paper, &ground);
    stroke_rect(c, &paper, &f.edge, 1.0 / f.zoom.max(0.01));
    // Everything of the page stays on its sheet: an axis-aligned clip in the page's coordinates
    // (the page transform is a scale and a translation). Not a clip LAYER: a layer composites the
    // whole page through an intermediate surface, which moves anti-aliased edges by a level or two.
    c.push_clip(&paper);
    // The watermark goes under the content (`destination-over` on the web), over the page colour.
    if let Some(d) = decor {
        draw_watermark(f, d);
        // Paragraph shading under the text (`destination-over` on the web).
        for ((x, y, w, h), color) in &d.para_fills {
            if let Some(col) = css_color(color) {
                fill_rect(c, &Rect::new(*x, *y, x + w, y + h), &col);
            }
        }
    }
    c.push_transform(&translate(margins.0, margins.1));
    for para in &page.paragraphs {
        if let Some(t) = &para.table {
            draw_table_grounds(f, t);
        }
    }
    for para in &page.paragraphs {
        draw_paragraph(f, para);
    }
    // Table-of-contents entries: the page number at the right and the leader (`computeTocPaint`).
    let content_w = size.0 - margins.0 - right_margin;
    for para in &page.paragraphs {
        draw_toc(f, para, content_w);
    }
    for para in &page.paragraphs {
        if let Some(t) = &para.table {
            draw_table_borders(f, t);
        }
    }
    if f.show_marks {
        draw_pilcrows(f, page);
    }
    if !selection.is_empty() {
        // The union of the rectangles in one fill: the translucent colour is laid once per pixel
        // even where they overlap (`canvas-engine.ts` fills one combined path for the same reason -
        // no darker joints between lines).
        let mut union = Path::new();
        for r in selection {
            add_rect(&mut union, &Rect::new(r.x, r.y, r.x + r.w, r.y + r.h));
        }
        let color = if f.focused { SEL_FOCUSED } else { SEL_BLURRED };
        c.fill_path(&union, FillRule::NonZero, &Brush::Solid(color));
    }
    if let Some((x, y, h, lean)) = caret {
        // One device pixel wide, whatever the zoom.
        let w = 1.0 / (f.scale * f.zoom).max(0.01);
        draw_caret(c, x, y, h, w, lean, &INK);
    }
    c.pop_transform();
    if let Some(d) = decor {
        draw_decorations(f, d, size);
    }
    // « Limites du texte »: a 0.5 px dotted frame around the text area (`#9aa0a6`, dash 2/2).
    if f.show_bounds {
        let (x0, y0, x1, y1) = (margins.0, margins.1, size.0 - right_margin, size.1 - bottom_margin);
        let col = rgb(0x9A, 0xA0, 0xA6);
        for (a, b, c2, d2) in [(x0, y0, x1, y0), (x1, y0, x1, y1), (x1, y1, x0, y1), (x0, y1, x0, y0)] {
            line(c, a, b, c2, d2, &col, 0.5, Some("dotted"));
        }
    }
    c.pop_clip();
    c.pop_transform();
}

/// The caret: a bar `width` wide from `(x, top)` down `height`, leaning by `lean` (tan of the
/// italic angle, bottom fixed).
fn draw_caret(c: &dyn Canvas, x: f32, top: f32, height: f32, width: f32, lean: f32, color: &Color) {
    if lean == 0.0 {
        fill_rect(c, &Rect::new(x, top, x + width, top + height), color);
        return;
    }
    let bottom = top + height;
    let path = line_path(x + width / 2.0 + lean * height, top, x + width / 2.0, bottom);
    c.stroke_path(&path, &Pen::solid(width), &Brush::Solid(*color));
}

/// The header and footer bands (faded), the page number, the footnotes, the line numbers and the
/// page border, in page coordinates (`drawPageDecorations`).
fn draw_decorations(f: &mut Frame<'_>, d: &PageDecor, size: (f32, f32)) {
    let c = f.c;
    for band in [&d.header, &d.footer].into_iter().flatten() {
        c.push_transform(&translate(band.x, band.y));
        // One group at the band's alpha (the web's `globalAlpha`): overlapping glyphs do not
        // darken each other.
        c.push_layer(band.alpha, None);
        for para in &band.paragraphs {
            if let Some(t) = &para.table {
                draw_table_grounds(f, t);
            }
            draw_paragraph(f, para);
            if let Some(t) = &para.table {
                draw_table_borders(f, t);
            }
        }
        c.pop_layer();
        c.pop_transform();
    }
    for label in d.page_number.iter().chain(&d.footnotes).chain(&d.line_numbers) {
        draw_label(f, label);
    }
    if let Some((x0, y, x1)) = d.footnote_rule {
        line(c, x0, y, x1, y, &rgb(0x9A, 0xA0, 0xA6), 1.0, None);
    }
    // Paragraph borders over the text (« Encadré »): `double` adds a second frame 2 × width inside.
    for ((x, y, w, h), b) in &d.para_borders {
        let color = css_color(&b.color).unwrap_or(INK);
        let dash = (b.style == "dashed" || b.style == "dotted").then_some(b.style.as_str());
        let mut frames = vec![(*x, *y, *w, *h)];
        if b.style == "double" {
            let i = b.width * 2.0;
            frames.push((x + i, y + i, w - 2.0 * i, h - 2.0 * i));
        }
        for (x, y, w, h) in frames {
            line(c, x, y, x + w, y, &color, b.width, dash);
            line(c, x + w, y, x + w, y + h, &color, b.width, dash);
            line(c, x + w, y + h, x, y + h, &color, b.width, dash);
            line(c, x, y + h, x, y, &color, b.width, dash);
        }
    }
    if let Some(b) = &d.border {
        let color = css_color(&b.color).unwrap_or(INK);
        let dash = (b.style == "dashed" || b.style == "dotted").then_some(b.style.as_str());
        for (x, y, w, h) in b.rects(size.0, size.1) {
            line(c, x, y, x + w, y, &color, b.width, dash);
            line(c, x + w, y, x + w, y + h, &color, b.width, dash);
            line(c, x + w, y + h, x, y + h, &color, b.width, dash);
            line(c, x, y + h, x, y, &color, b.width, dash);
        }
    }
}

/// A table-of-contents entry's number and leader.
fn draw_toc(f: &mut Frame<'_>, para: &LayoutParagraph, content_w: f32) {
    let Some(t) = kubuno_office_docs_core::layout::toc::toc_paint(para, content_w, f.fonts) else { return };
    let dot = css_color(kubuno_office_docs_core::layout::toc::TOC_DOT_CLR).unwrap_or(INK);
    for &x in &t.dots_x {
        fill_rect(f.c, &Rect::new(x, t.dots_y - t.dot_h, x + t.dot_w, t.dots_y), &dot);
    }
    if let Some((x0, x1)) = t.bar {
        fill_rect(f.c, &Rect::new(x0, t.baseline, x1, t.baseline + 1.0), &dot);
    }
    if !t.number.is_empty() {
        draw_label(f, &Label { text: t.number, x: t.number_x, baseline: t.baseline, marks: TextMark::default(), color: "#000000".into() });
    }
}

/// One run of decoration text at its baseline.
fn draw_label(f: &mut Frame<'_>, l: &Label) {
    let (ascent, descent) = f.fonts.ascent_descent(&l.marks);
    let w = f.fonts.width(&l.text, &l.marks);
    let ink = css_color(&l.color).unwrap_or(INK);
    draw_run(f, &l.text, &l.marks, l.x, l.baseline, w + 4.0, ascent + descent, &ink);
}

/// `paintWatermark`: centred on the page, along the diagonal, at its opacity.
fn draw_watermark(f: &mut Frame<'_>, d: &PageDecor) {
    let Some(wm) = &d.watermark else { return };
    let (ascent, descent) = f.fonts.ascent_descent(&wm.marks);
    let w = f.fonts.width(&wm.text, &wm.marks);
    let mut ink = css_color(&wm.color).unwrap_or(INK);
    ink.a *= wm.opacity;
    let (s, c) = wm.angle.sin_cos();
    f.c.push_transform(&affine(c, s, -s, c, wm.cx, wm.cy));
    // `textBaseline = 'middle'`: the em box centred on the point.
    let top = -(ascent + descent) / 2.0;
    draw_run(f, &wm.text, &wm.marks, -w / 2.0, top + ascent, w + 4.0, ascent + descent, &ink);
    f.c.pop_transform();
}

fn draw_paragraph(f: &mut Frame<'_>, para: &LayoutParagraph) {
    for line in &para.lines {
        if let Some(img) = &line.image {
            let top = line.y + if img.wrap != "inline" { img.wrap_y } else { 0.0 };
            draw_image(f, &img.src, &Rect::new(img.x, top, img.x + img.w, top + img.h), img.rotation);
            continue;
        }
        for span in &line.spans {
            draw_span(f, line, span);
        }
        // Change bar (Word « lignes modifiées »): a line holding a revision gets a 1 px bar in the left
        // margin, neutral ink, at least one device pixel (`CHANGE_BAR_DX`/`_W`/`_CLR`).
        if line.spans.iter().any(|s| s.marks.insertion || s.marks.deletion) {
            let w = CHANGE_BAR_W.max(1.0 / (f.scale * f.zoom).max(0.01));
            fill_rect(f.c, &Rect::new(-CHANGE_BAR_DX, line.y, -CHANGE_BAR_DX + w, line.y + line.height), &CHANGE_BAR_CLR);
        }
    }
}

/// The paragraph marks (« Marques ¶ »): a ¶ after the last line of every paragraph fragment of the
/// page, Arial 12 pt in `rgba(26,115,232,0.55)` (`DocumentEditorPage.tsx`, `marksRef`).
fn draw_pilcrows(f: &mut Frame<'_>, page: &PageLayout) {
    const MARK: Color = Color { r: 26.0 / 255.0, g: 115.0 / 255.0, b: 232.0 / 255.0, a: 0.55 };
    let m = TextMark { font_size: Some(12.0), ..Default::default() };
    let (ascent, _) = f.fonts.ascent_descent(&m);
    for para in &page.paragraphs {
        if para.table.is_some() || para.lines.iter().any(|l| l.phantom) {
            continue;
        }
        let Some(last) = para.lines.last() else { continue };
        if last.no_caret {
            continue;
        }
        let end_x = last.spans.last().map(|s| s.x + s.width).or(last.caret_x).unwrap_or(0.0);
        draw_run(f, "¶", &m, end_x + 1.0, last.baseline, 29.0, 2.0 * ascent, &MARK);
    }
}

/// An image stretched into `rect` (current transform), rotated about its centre by `rotation`
/// degrees; a grey box when it is not loaded.
fn draw_image(f: &mut Frame<'_>, src: &str, rect: &Rect, rotation: f32) {
    match f.images.image(src) {
        Some(image) => {
            let turn = (rotation != 0.0).then(|| {
                let (cx, cy) = ((rect.left + rect.right) / 2.0, (rect.top + rect.bottom) / 2.0);
                let (s, c) = rotation.to_radians().sin_cos();
                // Rotation about (cx, cy): translate(-c) · rotate · translate(c).
                affine(c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy)
            });
            f.c.draw_image(&image, rect, None, 1.0, turn.as_ref());
        }
        None => {
            fill_rect(f.c, rect, &IMG_PLACEHOLDER);
            stroke_rect(f.c, rect, &IMG_PLACEHOLDER_EDGE, 1.0);
        }
    }
}

/// `CHANGE_BAR_DX` / `CHANGE_BAR_W` / `CHANGE_BAR_CLR` (`canvas-engine.ts`): left of the content box, px.
const CHANGE_BAR_DX: f32 = 16.0;
const CHANGE_BAR_W: f32 = 1.0;
const CHANGE_BAR_CLR: Color = rgb(0x3c, 0x40, 0x43);

/// A revised run is painted in its author's ink (`revisionInk`), else in its own colour.
fn ink_of(m: &TextMark) -> Color {
    if m.insertion || m.deletion {
        if let Some(c) = css_color(kubuno_office_docs_core::edit::track::author_color(m.revision_author.as_deref().unwrap_or(""))) {
            return c;
        }
    }
    m.color.as_deref().and_then(css_color).unwrap_or(INK)
}

fn draw_span(f: &mut Frame<'_>, line: &LayoutLine, span: &LayoutSpan) {
    if let SpanKind::Image(img) = &span.kind {
        let rect = Rect::new(span.x, line.baseline - img.h, span.x + img.w, line.baseline);
        draw_image(f, &img.src, &rect, img.rot);
        return;
    }
    let m: &TextMark = &span.marks;
    // The highlight ground covers the whole line box under the span (`fillRect(x, line.y, w, h)`).
    if let Some(bg) = m.background.as_deref().and_then(css_color) {
        fill_rect(f.c, &Rect::new(span.x, line.y, span.x + span.width, line.y + line.height), &bg);
    }
    let base_px = m.size_pt() * PT_PX;
    let script_dy = match m.script {
        Some(Script::Super) => -base_px * 0.36,
        Some(Script::Sub) => base_px * 0.18,
        None => 0.0,
    };
    let baseline = line.baseline + script_dy;
    let ink = ink_of(m);
    if !span.text.trim().is_empty() && &*span.text != "\t" {
        let (ascent, _) = f.fonts.ascent_descent(m);
        if m.letter_spacing != 0.0 {
            // Canvas letter spacing: every character advanced by its width plus the spacing.
            let mut x = span.x;
            let plain = TextMark { letter_spacing: 0.0, ..m.clone() };
            for ch in span.text.chars() {
                let s = ch.to_string();
                let w = f.fonts.width(&s, &plain);
                draw_run(f, &s, m, x, baseline, w + 4.0, 2.0 * ascent, &ink);
                x += w + m.letter_spacing;
            }
        } else {
            draw_run(f, &span.text, m, span.x, baseline, span.width.max(1.0) + 4.0, ascent + line.height, &ink);
        }
    }
    if span.is_marker() {
        return;
    }
    if m.underline || m.insertion {
        fill_rect(f.c, &Rect::new(span.x, baseline + 2.0, span.x + span.width, baseline + 3.0), &ink);
    }
    if m.strike || m.deletion {
        let y = baseline - line.ascent * 0.35;
        fill_rect(f.c, &Rect::new(span.x, y, span.x + span.width, y + 1.0), &ink);
    }
}

fn accent_tint(accent: &str, alpha: f32) -> Color {
    let mut c = css_color(accent).unwrap_or(rgb(0x1a, 0x73, 0xe8));
    // `tint(hex, alpha)`: the accent at that alpha over white.
    c.r = 1.0 - (1.0 - c.r) * alpha;
    c.g = 1.0 - (1.0 - c.g) * alpha;
    c.b = 1.0 - (1.0 - c.b) * alpha;
    c.a = 1.0;
    c
}

fn draw_table_grounds(f: &mut Frame<'_>, t: &LayoutTable) {
    for c in &t.cells {
        let fill = match &c.background {
            CellFill::None => None,
            CellFill::Explicit(css) => css_color(css),
            CellFill::Tint(a) => Some(accent_tint(&t.grid.accent, *a)),
        };
        if let Some(col) = fill {
            let r = Rect::new(c.x + t.dx, c.y + t.dy, c.x + t.dx + c.width, c.y + t.dy + c.height);
            fill_rect(f.c, &r, &col);
        }
    }
}

fn draw_table_borders(f: &mut Frame<'_>, t: &LayoutTable) {
    let min_w = 1.0 / (f.scale * f.zoom).max(0.01);
    for e in tables::edges(&t.grid, &t.cells) {
        if e.spec.width <= 0.0 {
            continue;
        }
        let Some(col) = css_color(&e.spec.color) else { continue };
        let dash = match e.spec.style {
            BorderStyle::Solid => None,
            BorderStyle::Dashed => Some("dashed"),
            BorderStyle::Dotted => Some("dotted"),
        };
        line(f.c, e.x0 + t.dx, e.y0 + t.dy, e.x1 + t.dx, e.y1 + t.dy, &col, e.spec.width.max(min_w), dash);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn css_colours_parse_as_the_documents_write_them() {
        let c = css_color("#ff0000").expect("hex");
        assert_eq!((c.r, c.g, c.b), (1.0, 0.0, 0.0));
        let c = css_color("#0f0").expect("short hex");
        assert_eq!(c.g, 1.0);
        let c = css_color("rgba(87, 133, 253, 0.5)").expect("rgba");
        assert!((c.a - 0.5).abs() < 1e-6);
        assert!(css_color("yellow").is_some());
        assert!(css_color("var(--x)").is_none());
    }

    #[test]
    fn a_tint_is_the_accent_over_white() {
        let t = accent_tint("#1a73e8", 0.16);
        assert!(t.r > 0.8 && t.b > 0.9);
    }

    #[test]
    fn border_pens_reproduce_the_direct2d_presets() {
        assert_eq!(border_pen(2.0, Some("dashed")).dash.as_deref(), Some(&[2.0, 2.0][..]));
        assert_eq!(border_pen(2.0, Some("dotted")).dash.as_deref(), Some(&[0.0, 2.0][..]));
        assert_eq!(border_pen(2.0, None), Pen::solid(2.0));
    }

    #[test]
    fn an_affine_keeps_the_f32_coefficients_exactly() {
        let m = affine(0.1, 0.2, -0.3, 0.4, 12.345, -6.789);
        let back: Vec<f32> = m.as_coeffs().iter().map(|v| *v as f32).collect();
        assert_eq!(back, vec![0.1, 0.2, -0.3, 0.4, 12.345, -6.789]);
    }
}
