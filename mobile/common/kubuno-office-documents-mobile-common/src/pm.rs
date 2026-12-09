//! The document body, as the Office server stores it: ProseMirror JSON, possibly wrapped in the web editor's
//! multi-page envelope (`{_type:"multi-page", pages:[{content:<doc>}], ...}`) or in the on-disk file envelope
//! (`{version:1, content:<either>}`).
//!
//! Two jobs, both pure and total (no input panics: a missing field, a wrong type or an unknown node degrades to a
//! placeholder, it never fails):
//!
//! - [`render`] flattens the body into a list of [`Block`]s the reader and the editor show (headings, paragraphs,
//!   list items, quotes, code, tables as text grids, images by source, a placeholder for what mobile cannot draw);
//! - the `edit_*` functions rewrite one block of the JSON by its JSON pointer (set its text, toggle bold / italic /
//!   underline, make it a heading or a list, insert or delete a block), leaving everything they do not understand
//!   untouched, so a document edited on a phone keeps its images, notes and fields.
//!
//! Node and mark names are the web editor's schema (the same the legacy Kotlin app read).

use serde_json::{json, Map, Value};

/// How deep the walker goes before it gives up on a pathological nesting (a corrupt body must not overflow the stack).
const MAX_DEPTH: usize = 24;

/// What a [`Block`] is.
#[derive(Clone, Debug, PartialEq)]
pub enum Kind {
    /// A heading of this level (1 to 6).
    Heading(u8),
    Paragraph,
    /// A list item: its marker (`•`, `3.`, a checkbox) is in [`Block::marker`].
    ListItem,
    Quote,
    Code,
    Rule,
    PageBreak,
    /// A table, as rows of cell texts.
    Table(Vec<Vec<String>>),
    /// An image: its source and alternative text.
    Image { src: String, alt: String },
    /// Something mobile cannot draw (named in [`Block::text`]).
    Note,
}

/// A stretch of text of one block with the same look: what the reader draws as one inline run.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Span {
    pub text: String,
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    pub strike: bool,
    /// Text colour as `#rrggbb` / `#rrggbbaa` (the `textStyle` mark's `color`), when the run has one.
    pub color: Option<String>,
    /// Background colour as `#rrggbb` / `#rrggbbaa` (the `highlight` mark; the web editor's default yellow when it has none).
    pub background: Option<String>,
    pub link: bool,
}

impl Span {
    /// Whether `other` has the same look (their texts can then be joined).
    fn same_look(&self, other: &Span) -> bool {
        Span { text: String::new(), ..self.clone() } == Span { text: String::new(), ..other.clone() }
    }
}

/// One displayed block of the body.
#[derive(Clone, Debug, PartialEq)]
pub struct Block {
    pub kind: Kind,
    /// The text (plain, marks dropped), the code, the placeholder of a [`Kind::Note`].
    pub text: String,
    /// The list marker of a [`Kind::ListItem`] (empty otherwise).
    pub marker: String,
    /// Nesting depth of a list item (0 = outermost).
    pub depth: usize,
    /// Every text run is bold.
    pub bold: bool,
    /// Every text run is a link.
    pub link: bool,
    /// The text as styled runs (adjacent runs with the same look joined). Empty for blocks that have no text runs.
    pub spans: Vec<Span>,
    /// The JSON pointer of the node (paragraph or heading) the text belongs to, when the block can be rewritten
    /// here: it holds text runs and line breaks and nothing else (no image, note or field).
    pub editable: Option<String>,
    /// The JSON pointer of the node when it is a top-level block of the body (the structure edits - heading, list,
    /// insert, delete - work on those).
    pub top: Option<String>,
}

impl Block {
    fn new(kind: Kind, text: String) -> Self {
        Block { kind, text, marker: String::new(), depth: 0, bold: false, link: false, spans: Vec::new(), editable: None, top: None }
    }

    /// Whether the reader needs inline runs for this block: some run looks different from the block as a whole (the
    /// block's own bold / link look is already drawn by the plain path). A forced line break keeps the plain path (the
    /// inline layout has no bound line break).
    pub fn is_rich(&self) -> bool {
        if self.spans.is_empty() || self.text.contains('\n') {
            return false;
        }
        let first = &self.spans[0];
        self.spans.iter().any(|s| s.italic || s.underline || s.strike || s.color.is_some() || s.background.is_some())
            || self.spans.iter().any(|s| s.bold != first.bold || s.link != first.link)
    }
}

// ── Reading ──────────────────────────────────────────────────────────────────────────────────────────────────────

/// The JSON pointers of the arrays holding the top-level blocks of the body: one per page of a multi-page envelope,
/// else the one of the document. Empty when the body has a shape this version does not know.
pub fn page_arrays(content: &Value) -> Vec<String> {
    let mut prefix = String::new();
    let mut node = content;
    // The file envelope `{version, content}` (no `_type`, no `type`): unwrap, bounded.
    for _ in 0..4 {
        if node.get("_type").is_none() && node.get("type").is_none() {
            if let Some(inner) = node.get("content").filter(|c| c.is_object()) {
                prefix.push_str("/content");
                node = inner;
                continue;
            }
        }
        break;
    }
    if node.get("_type").and_then(Value::as_str) == Some("multi-page") {
        let Some(pages) = node.get("pages").and_then(Value::as_array) else { return Vec::new() };
        return pages
            .iter()
            .enumerate()
            .filter(|(_, p)| p.get("content").and_then(|c| c.get("content")).is_some_and(Value::is_array))
            .map(|(i, _)| format!("{prefix}/pages/{i}/content/content"))
            .collect();
    }
    if node.get("content").is_some_and(Value::is_array) {
        return vec![format!("{prefix}/content")];
    }
    Vec::new()
}

/// Whether the body has a shape this version can show (an empty document is readable; a body with no known root is not).
pub fn is_readable(content: &Value) -> bool {
    !page_arrays(content).is_empty()
}

/// Flatten the body into blocks. An unreadable body gives one [`Kind::Note`] saying so.
pub fn render(content: &Value) -> Vec<Block> {
    let arrays = page_arrays(content);
    if arrays.is_empty() {
        return vec![Block::new(Kind::Note, "Ce document ne peut pas être affiché dans cette version.".into())];
    }
    let mut out = Vec::new();
    for (n, ptr) in arrays.iter().enumerate() {
        if n > 0 {
            out.push(Block::new(Kind::PageBreak, String::new()));
        }
        if let Some(nodes) = content.pointer(ptr).and_then(Value::as_array) {
            walk(nodes, ptr, true, 0, false, &mut out);
        }
    }
    out
}

fn type_of(node: &Value) -> &str {
    node.get("type").and_then(Value::as_str).unwrap_or("")
}

fn attr<'a>(node: &'a Value, key: &str) -> Option<&'a Value> {
    node.get("attrs").and_then(|a| a.get(key))
}

/// Walk the blocks of one array (`ptr` is the array's pointer, `top` whether it is a body array).
fn walk(nodes: &[Value], ptr: &str, top: bool, depth: usize, quote: bool, out: &mut Vec<Block>) {
    if depth > MAX_DEPTH {
        out.push(Block::new(Kind::Note, "Contenu trop profond pour être affiché.".into()));
        return;
    }
    for (i, node) in nodes.iter().enumerate() {
        let here = format!("{ptr}/{i}");
        let before = out.len();
        walk_node(node, &here, depth, quote, out);
        // The first block a top-level node produced is the one the structure edits (heading, list, insert, delete)
        // address; a list's items are edited one by one, not as a whole.
        if top {
            if let Some(first) = out.get_mut(before) {
                if !matches!(first.kind, Kind::ListItem) {
                    first.top = Some(here);
                }
            }
        }
    }
}

fn walk_node(node: &Value, ptr: &str, depth: usize, quote: bool, out: &mut Vec<Block>) {
    match type_of(node) {
        "paragraph" | "heading" => {
            let level = if type_of(node) == "heading" {
                let l = attr(node, "level").and_then(Value::as_u64).unwrap_or(1).clamp(1, 6);
                u8::try_from(l).unwrap_or(1)
            } else {
                0
            };
            let mut b = text_block(node, ptr);
            b.kind = if level > 0 {
                Kind::Heading(level)
            } else if quote {
                Kind::Quote
            } else {
                Kind::Paragraph
            };
            b.depth = 0;
            out.push(b);
        }
        t @ ("bulletList" | "orderedList" | "taskList") => {
            let items = node.get("content").and_then(Value::as_array).map_or(&[][..], Vec::as_slice);
            let start = attr(node, "start").and_then(Value::as_u64).unwrap_or(1);
            for (n, item) in items.iter().enumerate() {
                let marker = match t {
                    "orderedList" => format!("{}.", start + n as u64),
                    "taskList" => if attr(item, "checked").and_then(Value::as_bool).unwrap_or(false) { "☑" } else { "☐" }.to_string(),
                    _ => "•".to_string(),
                };
                list_item(item, &format!("{ptr}/content/{n}"), &marker, depth, out);
            }
        }
        "blockquote" => {
            if let Some(nodes) = node.get("content").and_then(Value::as_array) {
                walk(nodes, &format!("{ptr}/content"), false, depth + 1, true, out);
            }
        }
        "codeBlock" => out.push(Block::new(Kind::Code, raw_text(node))),
        "horizontalRule" => out.push(Block::new(Kind::Rule, String::new())),
        "pageBreak" => out.push(Block::new(Kind::PageBreak, String::new())),
        "sectionBreak" => out.push(Block::new(Kind::PageBreak, String::new())),
        "table" => out.push(Block::new(Kind::Table(table_rows(node)), String::new())),
        "image" => out.push(Block::new(
            Kind::Image {
                src: attr(node, "src").and_then(Value::as_str).unwrap_or("").to_string(),
                alt: attr(node, "alt").and_then(Value::as_str).unwrap_or("").to_string(),
            },
            String::new(),
        )),
        "" => {}
        other => {
            let text = flatten(node);
            if text.trim().is_empty() {
                out.push(Block::new(Kind::Note, format!("[{other} : élément non pris en charge]")));
            } else {
                out.push(Block::new(Kind::Paragraph, text));
            }
        }
    }
}

/// One list item: its first paragraph carries the marker, the other children follow indented, nested lists deeper.
fn list_item(item: &Value, ptr: &str, marker: &str, depth: usize, out: &mut Vec<Block>) {
    let children = item.get("content").and_then(Value::as_array).map_or(&[][..], Vec::as_slice);
    let mut first = true;
    for (i, child) in children.iter().enumerate() {
        let cptr = format!("{ptr}/content/{i}");
        let mut produced = Vec::new();
        match type_of(child) {
            "bulletList" | "orderedList" | "taskList" => walk_node(child, &cptr, depth + 1, false, &mut produced),
            _ => walk_node(child, &cptr, depth, false, &mut produced),
        }
        for mut b in produced {
            if matches!(b.kind, Kind::ListItem) {
                // A nested list item keeps its own marker and depth.
            } else {
                if matches!(b.kind, Kind::Paragraph | Kind::Heading(_) | Kind::Quote) {
                    b.kind = Kind::ListItem;
                }
                b.depth = depth;
                if first {
                    b.marker = marker.to_string();
                    first = false;
                }
            }
            out.push(b);
        }
    }
    if first {
        // An empty item still shows its marker.
        let mut b = Block::new(Kind::ListItem, String::new());
        b.marker = marker.to_string();
        b.depth = depth;
        out.push(b);
    }
}

/// A paragraph or heading as a block: its text, whether it is all bold / all link, and whether it can be rewritten.
fn text_block(node: &Value, ptr: &str) -> Block {
    let children = node.get("content").and_then(Value::as_array).map_or(&[][..], Vec::as_slice);
    let mut text = String::new();
    let mut spans: Vec<Span> = Vec::new();
    let mut plain_runs_only = true;
    let (mut all_bold, mut all_link, mut runs) = (true, true, 0usize);
    for c in children {
        match type_of(c) {
            "text" => {
                let t = c.get("text").and_then(Value::as_str).unwrap_or("");
                text.push_str(t);
                runs += 1;
                all_bold &= has_mark(c, "bold");
                all_link &= has_mark(c, "link");
                push_span(&mut spans, span_of(c, t));
            }
            "hardBreak" => {
                // The block editor rewrites a line break as `\n`, so it does not lock the block.
                text.push('\n');
                push_span(&mut spans, Span { text: "\n".into(), ..Span::default() });
            }
            "footnote" | "endnote" => {
                text.push_str("[note]");
                plain_runs_only = false;
            }
            "image" | "inlineImage" => {
                text.push_str("[image]");
                plain_runs_only = false;
            }
            "field" => {
                let shown = attr(c, "result").or_else(|| attr(c, "text")).and_then(Value::as_str).unwrap_or("…");
                text.push_str(shown);
                plain_runs_only = false;
            }
            _ => {
                text.push_str(&flatten(c));
                plain_runs_only = false;
            }
        }
    }
    let mut b = Block::new(Kind::Paragraph, text);
    b.bold = runs > 0 && all_bold;
    b.link = runs > 0 && all_link;
    b.spans = spans;
    if plain_runs_only {
        b.editable = Some(ptr.to_string());
    }
    b
}

/// Append a run, joining it to the previous one when they look the same.
fn push_span(spans: &mut Vec<Span>, span: Span) {
    if span.text.is_empty() {
        return;
    }
    match spans.last_mut() {
        Some(last) if last.same_look(&span) => last.text.push_str(&span.text),
        _ => spans.push(span),
    }
}

/// The look of one text run, from its marks (the web editor's schema: `bold`, `italic`, `underline`, `strike`,
/// `highlight`, `textStyle.color`, `link`).
fn span_of(run: &Value, text: &str) -> Span {
    let mut span = Span { text: text.to_string(), ..Span::default() };
    for mark in run.get("marks").and_then(Value::as_array).map_or(&[][..], Vec::as_slice) {
        match type_of(mark) {
            "bold" => span.bold = true,
            "italic" => span.italic = true,
            "underline" => span.underline = true,
            "strike" => span.strike = true,
            "link" => span.link = true,
            "highlight" => span.background = Some(attr(mark, "color").and_then(Value::as_str).and_then(hex_color).unwrap_or_else(|| "#FFF176".into())),
            "textStyle" => {
                if let Some(c) = attr(mark, "color").and_then(Value::as_str).and_then(hex_color) {
                    span.color = Some(c);
                }
            }
            _ => {}
        }
    }
    span
}

/// A CSS hex colour (`#rgb`, `#rrggbb`, `#rrggbbaa`) as `#rrggbb[aa]`; anything else (names, `rgb()`) is not drawn.
fn hex_color(raw: &str) -> Option<String> {
    let hex = raw.trim().strip_prefix('#')?;
    if !hex.chars().all(|c| c.is_ascii_hexdigit()) {
        return None;
    }
    match hex.len() {
        3 => Some(format!("#{}", hex.chars().flat_map(|c| [c, c]).collect::<String>())),
        6 | 8 => Some(format!("#{hex}")),
        _ => None,
    }
}

fn has_mark(run: &Value, mark: &str) -> bool {
    run.get("marks").and_then(Value::as_array).is_some_and(|m| m.iter().any(|x| type_of(x) == mark))
}

/// The text of a code block (its text children joined as they are).
fn raw_text(node: &Value) -> String {
    node.get("content")
        .and_then(Value::as_array)
        .map(|c| c.iter().filter_map(|n| n.get("text").and_then(Value::as_str)).collect::<String>())
        .unwrap_or_default()
}

/// Every text under `node`, depth-first, blocks separated by a space.
fn flatten(node: &Value) -> String {
    fn go(node: &Value, out: &mut String, depth: usize) {
        if depth > MAX_DEPTH {
            return;
        }
        if let Some(t) = node.get("text").and_then(Value::as_str) {
            out.push_str(t);
        }
        if let Some(children) = node.get("content").and_then(Value::as_array) {
            for c in children {
                go(c, out, depth + 1);
            }
            if !out.is_empty() && !out.ends_with(' ') {
                out.push(' ');
            }
        }
    }
    let mut s = String::new();
    go(node, &mut s, 0);
    s.trim().to_string()
}

fn table_rows(table: &Value) -> Vec<Vec<String>> {
    table
        .get("content")
        .and_then(Value::as_array)
        .map(|rows| {
            rows.iter()
                .map(|row| {
                    row.get("content")
                        .and_then(Value::as_array)
                        .map(|cells| cells.iter().map(flatten).collect())
                        .unwrap_or_default()
                })
                .collect()
        })
        .unwrap_or_default()
}

// ── Editing ──────────────────────────────────────────────────────────────────────────────────────────────────────

/// The text runs of the block at `ptr`, if it is a paragraph / heading made of text runs only.
fn runs_of<'a>(content: &'a Value, ptr: &str) -> Option<&'a Vec<Value>> {
    let node = content.pointer(ptr)?;
    if !matches!(type_of(node), "paragraph" | "heading") {
        return None;
    }
    match node.get("content") {
        None => None,
        Some(c) => c.as_array(),
    }
}

/// The text of the block at `ptr` (its text runs joined), `None` if it is not a rewritable block.
pub fn block_text(content: &Value, ptr: &str) -> Option<String> {
    let node = content.pointer(ptr)?;
    if !matches!(type_of(node), "paragraph" | "heading") {
        return None;
    }
    match node.get("content") {
        None => Some(String::new()),
        Some(Value::Array(runs)) if runs.iter().all(|r| matches!(type_of(r), "text" | "hardBreak")) => Some(
            runs.iter()
                .map(|r| if type_of(r) == "hardBreak" { "\n" } else { r.get("text").and_then(Value::as_str).unwrap_or("") })
                .collect(),
        ),
        _ => None,
    }
}

/// Replace the text of the block at `ptr`, keeping the marks of its first run. Returns whether it changed.
pub fn edit_text(content: &mut Value, ptr: &str, text: &str) -> bool {
    if block_text(content, ptr).is_none() {
        return false;
    }
    let marks = runs_of(content, ptr).and_then(|r| r.iter().find(|r| type_of(r) == "text")).and_then(|r| r.get("marks")).cloned();
    let Some(node) = content.pointer_mut(ptr).and_then(Value::as_object_mut) else { return false };
    if text.is_empty() {
        node.remove("content");
    } else {
        // One run per line with a `hardBreak` between them; every run takes the marks of the first one.
        let mut nodes = Vec::new();
        for (n, line) in text.split('\n').enumerate() {
            if n > 0 {
                nodes.push(json!({ "type": "hardBreak" }));
            }
            if line.is_empty() {
                continue;
            }
            let mut run = Map::new();
            run.insert("type".into(), json!("text"));
            run.insert("text".into(), json!(line));
            if let Some(m) = &marks {
                run.insert("marks".into(), m.clone());
            }
            nodes.push(Value::Object(run));
        }
        node.insert("content".into(), Value::Array(nodes));
    }
    true
}

/// Whether every text run of the block carries `mark` (`bold`, `italic`, `underline`).
pub fn has_mark_everywhere(content: &Value, ptr: &str, mark: &str) -> bool {
    runs_of(content, ptr).is_some_and(|runs| {
        let texts: Vec<&Value> = runs.iter().filter(|r| type_of(r) == "text").collect();
        !texts.is_empty() && texts.iter().all(|r| has_mark(r, mark))
    })
}

/// Toggle `mark` on every text run of the block: it goes on unless the whole block already has it. Returns whether the
/// block had any text to mark.
pub fn toggle_mark(content: &mut Value, ptr: &str, mark: &str) -> bool {
    let enable = !has_mark_everywhere(content, ptr, mark);
    let Some(runs) = content.pointer_mut(ptr).and_then(|n| n.get_mut("content")).and_then(Value::as_array_mut) else { return false };
    let mut touched = false;
    for run in runs.iter_mut().filter(|r| type_of(r) == "text") {
        touched = true;
        let Some(obj) = run.as_object_mut() else { continue };
        let mut marks: Vec<Value> = obj.get("marks").and_then(Value::as_array).cloned().unwrap_or_default();
        marks.retain(|m| type_of(m) != mark);
        if enable {
            marks.push(json!({ "type": mark }));
        }
        if marks.is_empty() {
            obj.remove("marks");
        } else {
            obj.insert("marks".into(), Value::Array(marks));
        }
    }
    touched
}

/// Make the paragraph / heading at `ptr` a heading of `level` (1 to 6), or a paragraph for `None`.
pub fn set_heading(content: &mut Value, ptr: &str, level: Option<u8>) -> bool {
    let Some(node) = content.pointer_mut(ptr).and_then(Value::as_object_mut) else { return false };
    if !matches!(node.get("type").and_then(Value::as_str), Some("paragraph" | "heading")) {
        return false;
    }
    let mut attrs = node.get("attrs").and_then(Value::as_object).cloned().unwrap_or_default();
    // A named style ("Heading 1") would keep describing the previous role and fight the new node type.
    attrs.remove("styleName");
    match level {
        Some(l) => {
            attrs.insert("level".into(), json!(l.clamp(1, 6)));
            node.insert("type".into(), json!("heading"));
        }
        None => {
            attrs.remove("level");
            node.insert("type".into(), json!("paragraph"));
        }
    }
    if attrs.is_empty() {
        node.remove("attrs");
    } else {
        node.insert("attrs".into(), Value::Object(attrs));
    }
    true
}

/// The parent array pointer and the index of the node at `ptr`.
fn split_ptr(ptr: &str) -> Option<(&str, usize)> {
    let (parent, last) = ptr.rsplit_once('/')?;
    Some((parent, last.parse().ok()?))
}

/// Wrap the top-level paragraph / heading at `ptr` in a one-item list of `kind` (`bulletList`, `orderedList`), or
/// unwrap it back when it already is such a list.
pub fn toggle_list(content: &mut Value, ptr: &str, kind: &str) -> bool {
    let Some((parent, idx)) = split_ptr(ptr) else { return false };
    let Some(node) = content.pointer(ptr).cloned() else { return false };
    let Some(arr) = content.pointer_mut(parent).and_then(Value::as_array_mut) else { return false };
    if idx >= arr.len() {
        return false;
    }
    let replacement: Vec<Value> = match type_of(&node) {
        t if t == kind => {
            let mut out = Vec::new();
            for item in node.get("content").and_then(Value::as_array).into_iter().flatten() {
                out.extend(item.get("content").and_then(Value::as_array).cloned().unwrap_or_default());
            }
            if out.is_empty() {
                out.push(json!({ "type": "paragraph" }));
            }
            out
        }
        "bulletList" | "orderedList" | "taskList" => {
            let mut list = node.clone();
            if let Some(o) = list.as_object_mut() {
                o.insert("type".into(), json!(kind));
                if let Some(items) = o.get_mut("content").and_then(Value::as_array_mut) {
                    for item in items {
                        if let Some(io) = item.as_object_mut() {
                            io.insert("type".into(), json!("listItem"));
                            io.remove("attrs");
                        }
                    }
                }
            }
            vec![list]
        }
        "paragraph" | "heading" => {
            // A list item holds a paragraph in the editor's schema: a heading becomes one on the way in.
            let mut para = node.clone();
            if let Some(o) = para.as_object_mut() {
                o.insert("type".into(), json!("paragraph"));
                if let Some(a) = o.get_mut("attrs").and_then(Value::as_object_mut) {
                    a.remove("level");
                    a.remove("styleName");
                }
            }
            vec![json!({ "type": kind, "content": [ { "type": "listItem", "content": [para] } ] })]
        }
        _ => return false,
    };
    arr.splice(idx..=idx, replacement);
    true
}

/// Insert an empty paragraph after the top-level block at `ptr`; returns its pointer.
pub fn insert_paragraph_after(content: &mut Value, ptr: &str) -> Option<String> {
    let (parent, idx) = split_ptr(ptr)?;
    let arr = content.pointer_mut(parent)?.as_array_mut()?;
    if idx >= arr.len() {
        return None;
    }
    arr.insert(idx + 1, json!({ "type": "paragraph" }));
    Some(format!("{parent}/{}", idx + 1))
}

/// Append an empty paragraph at the end of the body; returns its pointer.
pub fn append_paragraph(content: &mut Value) -> Option<String> {
    let last = page_arrays(content).pop()?;
    let arr = content.pointer_mut(&last)?.as_array_mut()?;
    arr.push(json!({ "type": "paragraph" }));
    Some(format!("{last}/{}", arr.len() - 1))
}

/// Delete the top-level block at `ptr`.
pub fn delete_block(content: &mut Value, ptr: &str) -> bool {
    let Some((parent, idx)) = split_ptr(ptr) else { return false };
    let Some(arr) = content.pointer_mut(parent).and_then(Value::as_array_mut) else { return false };
    if idx >= arr.len() {
        return false;
    }
    arr.remove(idx);
    true
}

// ── Images ───────────────────────────────────────────────────────────────────────────────────────────────────────

/// The bytes of a `data:` URI (`data:image/png;base64,...`), `None` for anything else or a malformed payload.
pub fn data_uri_bytes(src: &str) -> Option<Vec<u8>> {
    let rest = src.trim().strip_prefix("data:")?;
    let (meta, payload) = rest.split_once(',')?;
    if !meta.ends_with(";base64") {
        return None;
    }
    base64_decode(payload)
}

fn base64_decode(input: &str) -> Option<Vec<u8>> {
    let mut out = Vec::with_capacity(input.len() * 3 / 4);
    let (mut acc, mut bits) = (0u32, 0u32);
    for c in input.bytes() {
        let v = match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            b'=' | b'\r' | b'\n' | b' ' => continue,
            _ => return None,
        };
        acc = (acc << 6) | u32::from(v);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(u8::try_from((acc >> bits) & 0xFF).ok()?);
        }
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample() -> Value {
        json!({ "type": "doc", "content": [
            { "type": "heading", "attrs": { "level": 2 }, "content": [ { "type": "text", "text": "Titre" } ] },
            { "type": "paragraph", "content": [
                { "type": "text", "text": "Bonjour ", "marks": [ { "type": "bold" } ] },
                { "type": "text", "text": "monde", "marks": [ { "type": "bold" } ] } ] },
            { "type": "bulletList", "content": [
                { "type": "listItem", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "un" } ] } ] },
                { "type": "listItem", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "deux" } ] },
                    { "type": "orderedList", "content": [ { "type": "listItem", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "sous" } ] } ] } ] } ] } ] },
            { "type": "paragraph", "content": [ { "type": "text", "text": "a" }, { "type": "hardBreak" }, { "type": "text", "text": "b" } ] },
            { "type": "table", "content": [ { "type": "tableRow", "content": [
                { "type": "tableCell", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "A1" } ] } ] },
                { "type": "tableCell", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "B1" } ] } ] } ] } ] },
            { "type": "image", "attrs": { "src": "/api/v1/x.png", "alt": "logo" } },
            { "type": "mystery" }
        ] })
    }

    #[test]
    fn a_body_flattens_into_blocks() {
        let blocks = render(&sample());
        assert_eq!(blocks[0].kind, Kind::Heading(2));
        assert_eq!(blocks[0].text, "Titre");
        assert_eq!(blocks[0].editable.as_deref(), Some("/content/0"));
        assert!(blocks[1].bold && blocks[1].text == "Bonjour monde");
        assert_eq!((blocks[2].kind.clone(), blocks[2].marker.as_str(), blocks[2].depth), (Kind::ListItem, "•", 0));
        assert_eq!((blocks[3].text.as_str(), blocks[3].marker.as_str()), ("deux", "•"));
        assert_eq!((blocks[4].text.as_str(), blocks[4].marker.as_str(), blocks[4].depth), ("sous", "1.", 1));
        assert_eq!(blocks[5].text, "a
b");
        assert_eq!(blocks[5].editable.as_deref(), Some("/content/3"), "a line break is edited as \n");
        assert_eq!(blocks[6].kind, Kind::Table(vec![vec!["A1".into(), "B1".into()]]));
        assert!(matches!(&blocks[7].kind, Kind::Image { alt, .. } if alt == "logo"));
        assert_eq!(blocks[8].kind, Kind::Note);
    }

    #[test]
    fn the_three_envelopes_are_read() {
        let bare = json!({ "type": "doc", "content": [ { "type": "paragraph" } ] });
        assert_eq!(page_arrays(&bare), vec!["/content"]);
        let file = json!({ "version": 1, "content": bare.clone() });
        assert_eq!(page_arrays(&file), vec!["/content/content"]);
        let multi = json!({ "_type": "multi-page", "pages": [
            { "content": { "type": "doc", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "p1" } ] } ] } },
            { "content": { "type": "doc", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "p2" } ] } ] } } ] });
        assert_eq!(page_arrays(&multi), vec!["/pages/0/content/content", "/pages/1/content/content"]);
        let blocks = render(&multi);
        assert_eq!((blocks[0].text.as_str(), blocks[1].kind.clone(), blocks[2].text.as_str()), ("p1", Kind::PageBreak, "p2"));
        assert!(!is_readable(&json!({ "hello": 1 })));
        assert_eq!(render(&json!(42))[0].kind, Kind::Note);
    }

    #[test]
    fn editing_a_block_keeps_its_marks_and_the_rest_of_the_body() {
        let mut doc = sample();
        assert!(edit_text(&mut doc, "/content/1", "Salut"));
        assert_eq!(block_text(&doc, "/content/1").as_deref(), Some("Salut"));
        assert!(has_mark_everywhere(&doc, "/content/1", "bold"));
        assert!(toggle_mark(&mut doc, "/content/1", "bold"));
        assert!(!has_mark_everywhere(&doc, "/content/1", "bold"));
        assert!(toggle_mark(&mut doc, "/content/1", "italic"));
        assert!(has_mark_everywhere(&doc, "/content/1", "italic"));
        assert!(!edit_text(&mut doc, "/content/5", "x"), "an image is not rewritten");
        assert!(edit_text(&mut doc, "/content/1", ""));
        assert!(doc.pointer("/content/1/content").is_none());
        assert_eq!(doc.pointer("/content/5/attrs/alt").and_then(Value::as_str), Some("logo"));
    }

    #[test]
    fn structure_edits_work_on_top_level_blocks() {
        let mut doc = sample();
        assert!(set_heading(&mut doc, "/content/1", Some(1)));
        assert_eq!(type_of(&doc["content"][1]), "heading");
        assert!(set_heading(&mut doc, "/content/1", None));
        assert_eq!(type_of(&doc["content"][1]), "paragraph");
        assert!(doc["content"][1].get("attrs").is_none());

        assert!(toggle_list(&mut doc, "/content/1", "orderedList"));
        assert_eq!(type_of(&doc["content"][1]), "orderedList");
        assert!(toggle_list(&mut doc, "/content/1", "orderedList"));
        assert_eq!(type_of(&doc["content"][1]), "paragraph");
        assert!(toggle_list(&mut doc, "/content/2", "orderedList"), "a bullet list becomes numbered");
        assert_eq!(type_of(&doc["content"][2]), "orderedList");

        let n = doc["content"].as_array().map_or(0, Vec::len);
        assert_eq!(insert_paragraph_after(&mut doc, "/content/0").as_deref(), Some("/content/1"));
        assert_eq!(doc["content"].as_array().map_or(0, Vec::len), n + 1);
        assert!(delete_block(&mut doc, "/content/1"));
        assert_eq!(doc["content"].as_array().map_or(0, Vec::len), n);
        assert!(append_paragraph(&mut doc).is_some());
        assert!(!delete_block(&mut doc, "/content/99"));
    }

    fn rich() -> Value {
        json!({ "type": "doc", "content": [ { "type": "paragraph", "content": [
            { "type": "text", "text": "Plain " },
            { "type": "text", "text": "bold", "marks": [ { "type": "bold" } ] },
            { "type": "text", "text": " and ", "marks": [] },
            { "type": "text", "text": "red", "marks": [ { "type": "italic" }, { "type": "underline" }, { "type": "strike" },
                { "type": "textStyle", "attrs": { "color": "#d93" } } ] },
            { "type": "text", "text": "marked", "marks": [ { "type": "highlight", "attrs": {} } ] },
            { "type": "text", "text": "named", "marks": [ { "type": "textStyle", "attrs": { "color": "red" } } ] }
        ] } ] })
    }

    #[test]
    fn runs_carry_the_formatting_of_the_marks() {
        let b = &render(&rich())[0];
        assert!(b.is_rich());
        assert_eq!(b.spans.len(), 6, "runs with the same look join, the others stay apart");
        assert_eq!((b.spans[0].text.as_str(), b.spans[0].bold), ("Plain ", false));
        assert!(b.spans[1].bold && b.spans[1].text == "bold");
        let red = &b.spans[3];
        assert!(red.italic && red.underline && red.strike && !red.bold);
        assert_eq!(red.color.as_deref(), Some("#dd9933"), "a short hex colour is expanded");
        assert_eq!(b.spans[3].background, None);
        assert_eq!((b.spans[4].text.as_str(), b.spans[5].text.as_str(), b.spans[5].color.clone()), ("marked", "named", None));
        assert_eq!(b.spans[4].background.as_deref(), Some("#FFF176"), "a highlight without colour is yellow");
    }

    #[test]
    fn colour_names_and_functions_are_not_drawn() {
        let doc = json!({ "type": "doc", "content": [ { "type": "paragraph", "content": [
            { "type": "text", "text": "x", "marks": [ { "type": "textStyle", "attrs": { "color": "red" } } ] } ] } ] });
        assert_eq!(render(&doc)[0].spans[0].color, None);
        assert!(!render(&doc)[0].is_rich(), "nothing visible differs");
        assert_eq!(hex_color("#12345"), None);
        assert_eq!(hex_color("rgb(1,2,3)"), None);
        assert_eq!(hex_color("#11223344").as_deref(), Some("#11223344"));
    }

    #[test]
    fn a_uniform_block_is_not_rich() {
        let all_bold = json!({ "type": "doc", "content": [ { "type": "paragraph", "content": [
            { "type": "text", "text": "a", "marks": [ { "type": "bold" } ] }, { "type": "text", "text": "b", "marks": [ { "type": "bold" } ] } ] } ] });
        let b = &render(&all_bold)[0];
        assert!(b.bold && !b.is_rich());
        let link = json!({ "type": "doc", "content": [ { "type": "paragraph", "content": [
            { "type": "text", "text": "a", "marks": [ { "type": "link", "attrs": { "href": "x" } } ] }, { "type": "text", "text": " b" } ] } ] });
        assert!(render(&link)[0].is_rich(), "half a link needs runs");
        assert!(!render(&sample())[1].is_rich());
    }

    #[test]
    fn a_line_break_is_edited_as_a_newline() {
        let mut doc = sample();
        assert_eq!(block_text(&doc, "/content/3").as_deref(), Some("a\nb"));
        assert!(!render(&doc)[5].is_rich(), "a line break keeps the plain path");
        assert!(edit_text(&mut doc, "/content/3", "x\n\ny"));
        let kinds: Vec<&str> = doc["content"][3]["content"].as_array().map_or(vec![], |a| a.iter().map(type_of).collect());
        assert_eq!(kinds, ["text", "hardBreak", "hardBreak", "text"]);
        assert_eq!(block_text(&doc, "/content/3").as_deref(), Some("x\n\ny"));
        assert!(edit_text(&mut doc, "/content/1", "l1\nl2"));
        assert!(has_mark_everywhere(&doc, "/content/1", "bold"), "each line keeps the marks");
        assert!(edit_text(&mut doc, "/content/1", "\n"));
        assert_eq!(block_text(&doc, "/content/1").as_deref(), Some("\n"));
    }

    #[test]
    fn data_uris_decode() {
        assert_eq!(data_uri_bytes("data:text/plain;base64,aGVsbG8="), Some(b"hello".to_vec()));
        assert_eq!(data_uri_bytes("data:text/plain,hello"), None);
        assert_eq!(data_uri_bytes("/api/x"), None);
        assert_eq!(data_uri_bytes("data:image/png;base64,@@@"), None);
    }
}
