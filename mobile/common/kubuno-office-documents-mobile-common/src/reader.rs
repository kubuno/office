//! Opening a document: the reader, the editor, the images and the save.
//!
//! The body of a document is ProseMirror JSON ([`crate::pm`]). The reader shows it as blocks. The editor works block by
//! block: a tap on a block opens the block editor (its text in a multiline field, bold /
//! italic / underline, heading level, list, insert, delete), and the change is written into the JSON in memory. Saving
//! follows the web editor's contract (the legacy Kotlin app's): join the editing session, `PATCH` the body with
//! `If-Match` (the tag the edit started from) and an `Idempotency-Key`, promote the draft with `editing/save`, and on a
//! 412 let the user choose between their version and the server's.

use std::collections::HashMap;
use std::time::{Duration, Instant};

use kubuno_mobile_account::{spawn, ApiError};
use kubuno_mobile_platform::storage::AppDir;
use kubuno_mobile_render::{input_focus, input_set_value, input_value, register_dynamic_image, unregister_dynamic_image, Scope, TapEvent};
use serde_json::Value;

use crate::format::{date_text, words_text};
use crate::net::{self, Document, Opened};
use crate::pm::{self, Block, Kind};
use crate::{cache, call, flag, onoff, publish, Confirm, Screen, State, Target, STATE};

/// How many blocks the reader shows at first (and per "show more": a long body is laid out in slices).
const PAGE_BLOCKS: usize = 150;

/// How many images of one document are fetched.
const MAX_IMAGES: usize = 12;

/// The editing session goes stale after two minutes without a ping: ping when the last one is older than this.
const PING_EVERY: Duration = Duration::from_secs(45);

/// The block editor's text field.
const BLOCK_FIELD: &str = "block_text";

/// The document on screen.
pub(crate) struct OpenDoc {
    pub doc: Document,
    pub content: Value,
    pub blocks: Vec<Block>,
    /// The tag the next save sends as `If-Match`.
    pub etag: Option<String>,
    /// The body is being fetched.
    pub loading: bool,
    /// Why the body could not be shown (empty when it can).
    pub error: String,
    /// The body comes from the offline copy: no editing.
    pub from_cache: bool,
    pub editing: bool,
    /// The body changed since the last save.
    pub dirty: bool,
    pub saving: bool,
    /// The line the editor shows about the last save ("Enregistré", the failure...).
    pub save_note: String,
    /// The idempotency key of the write in progress (kept across retries of the same body).
    pub save_key: Option<String>,
    /// How many blocks are shown.
    pub shown: usize,
    /// Block index -> key of the registered image.
    pub images: HashMap<usize, String>,
    /// The block the block editor is on (its JSON pointer).
    pub edit_ptr: Option<String>,
    /// The text the block editor opened with (what "Rétablir" and the close button put back).
    pub edit_origin: Option<String>,
    /// Why the block editor cannot rewrite the tapped block.
    pub block_note: String,
    /// The server's version, when a save hit a conflict.
    pub conflict: Option<Opened>,
    pub last_ping: Option<Instant>,
}

impl OpenDoc {
    fn loading(id: &str, title: &str) -> Self {
        OpenDoc {
            doc: Document { id: id.to_string(), title: title.to_string(), ..Document::default() },
            loading: true,
            ..Self::from_parts(Document::default(), Value::Null, false)
        }
    }

    fn from_parts(doc: Document, content: Value, from_cache: bool) -> Self {
        let blocks = pm::render(&content);
        OpenDoc {
            etag: doc.etag.clone(),
            doc,
            content,
            blocks,
            loading: false,
            error: String::new(),
            from_cache,
            editing: false,
            dirty: false,
            saving: false,
            save_note: String::new(),
            save_key: None,
            shown: PAGE_BLOCKS,
            images: HashMap::new(),
            edit_ptr: None,
            edit_origin: None,
            block_note: String::new(),
            conflict: None,
            last_ping: None,
        }
    }

    /// Re-read the blocks after the body changed.
    fn refresh(&mut self) {
        self.blocks = pm::render(&self.content);
    }

    fn target(&self) -> Target {
        Target {
            id: self.doc.id.clone(),
            title: self.doc.title.clone(),
            starred: self.doc.is_starred,
            trashed: self.doc.is_trashed,
            can_save_to_source: self.doc.can_save_to_source(),
        }
    }
}

// ── What the reader and the editor bind to ───────────────────────────────────────────────────────────────────────

fn table_scope(rows: &[Vec<String>]) -> Vec<Scope> {
    // The renderer has no grid: a row is shown as one line, its cells separated by a bar.
    rows.iter().map(|r| Scope::new().set("line", r.iter().map(|c| if c.is_empty() { "{A0}" } else { c.as_str() }).collect::<Vec<_>>().join("  |  "))).collect()
}

/// The scope of one block: its text, its look as one flag per variant, its image and table.
fn block_scope(i: usize, b: &Block, o: &OpenDoc) -> Scope {
    let (h1, h2, h3, h4) = match b.kind {
        Kind::Heading(1) => (true, false, false, false),
        Kind::Heading(2) => (false, true, false, false),
        Kind::Heading(3) => (false, false, true, false),
        Kind::Heading(_) => (false, false, false, true),
        _ => (false, false, false, false),
    };
    let plain = matches!(b.kind, Kind::Paragraph);
    let text = if b.text.is_empty() { "\u{A0}".to_string() } else { b.text.clone() };
    let fg = if b.link {
        "#1A0DAB"
    } else if matches!(b.kind, Kind::Quote) {
        "#5F6368"
    } else {
        "#202124"
    };
    let (rows, image_src, alt) = match &b.kind {
        Kind::Table(rows) => (table_scope(rows), String::new(), String::new()),
        Kind::Image { src, alt } => (Vec::new(), src.clone(), alt.clone()),
        _ => (Vec::new(), String::new(), String::new()),
    };
    let img_key = o.images.get(&i).cloned().unwrap_or_default();
    let is_text = matches!(b.kind, Kind::Heading(_) | Kind::Paragraph | Kind::ListItem | Kind::Quote);
    // Inline runs for a paragraph, list item or quote whose runs look different from each other.
    let rich = b.is_rich() && matches!(b.kind, Kind::Paragraph | Kind::ListItem | Kind::Quote);
    let mut scope = Scope::new()
        .set("text", text)
        .set("marker", b.marker.clone())
        .set("fg", fg)
        .set("k_h1", flag(h1))
        .set("k_h2", flag(h2))
        .set("k_h3", flag(h3))
        .set("k_h4", flag(h4))
        .set("k_p", flag(plain && !b.bold && !rich))
        .set("k_pb", flag(plain && b.bold && !rich))
        .set("k_li", flag(matches!(b.kind, Kind::ListItem) && !rich))
        .set("k_quote", flag(matches!(b.kind, Kind::Quote) && !rich))
        .set("k_rp", flag(rich && plain))
        .set("k_rli", flag(rich && matches!(b.kind, Kind::ListItem)))
        .set("k_rquote", flag(rich && matches!(b.kind, Kind::Quote)))
        .set("k_code", flag(matches!(b.kind, Kind::Code)))
        .set("k_rule", flag(matches!(b.kind, Kind::Rule)))
        .set("k_pbreak", flag(matches!(b.kind, Kind::PageBreak)))
        .set("k_table", flag(matches!(b.kind, Kind::Table(_))))
        .set("k_image", flag(matches!(b.kind, Kind::Image { .. })))
        .set("k_note", flag(matches!(b.kind, Kind::Note)))
        .set("d0", flag(b.depth == 0))
        .set("d1", flag(b.depth == 1))
        .set("d2", flag(b.depth >= 2))
        .set("locked", flag(is_text && b.editable.is_none()))
        .set("img_key", img_key.clone())
        .set("img_ready", flag(!img_key.is_empty()))
        .set("img_missing", flag(img_key.is_empty() && !image_src.is_empty()))
        .set("alt", if alt.is_empty() { "Image".to_string() } else { alt })
        .list("rows", rows);
    if rich {
        scope = run_slots(scope, &b.spans, fg);
    }
    scope
}

/// How many inline runs a rich block can show: the renderer's `TextBlock` has fixed `Run` children (it cannot repeat
/// them), so the views declare this many slots (`s1t`..`s10t`) and the last one takes the text of any further run.
pub(crate) const RUN_SLOTS: usize = 10;

/// The weight, style, decoration and colours of one run, as the values the views bind (`FontWeight`, `FontStyle`,
/// `TextDecorations`, `ForeColor`, `Background`). An empty colour means "none" (the block's own colour / no background).
fn run_look(s: &pm::Span, own_color: &str) -> [(&'static str, String); 5] {
    let mut deco = Vec::new();
    // A link shows as one: blue and underlined, unless the run has a colour of its own.
    if s.underline || s.link {
        deco.push("Underline");
    }
    if s.strike {
        deco.push("Strikethrough");
    }
    let color = match (&s.color, s.link) {
        (Some(c), _) => c.clone(),
        (None, true) => "#1A0DAB".to_string(),
        (None, false) => own_color.to_string(),
    };
    [
        ("w", if s.bold { "Bold" } else { "Normal" }.to_string()),
        ("s", if s.italic { "Italic" } else { "Normal" }.to_string()),
        ("d", if deco.is_empty() { "None".to_string() } else { deco.join(" ") }),
        ("c", color),
        ("b", s.background.clone().unwrap_or_default()),
    ]
}

/// Bind the runs of a rich block to the slots of the views: `s<n>t` (text), `s<n>w`, `s<n>s`, `s<n>d`, `s<n>c`, `s<n>b`.
/// Unused slots get an empty text, which the renderer drops; runs past [`RUN_SLOTS`] are appended to the last slot.
fn run_slots(mut scope: Scope, spans: &[pm::Span], own_color: &str) -> Scope {
    for n in 0..RUN_SLOTS {
        let Some(span) = spans.get(n) else {
            scope = scope.set(format!("s{}t", n + 1), "");
            continue;
        };
        let mut text = span.text.clone();
        if n + 1 == RUN_SLOTS {
            for rest in &spans[RUN_SLOTS..] {
                text.push_str(&rest.text);
            }
        }
        scope = scope.set(format!("s{}t", n + 1), text);
        for (key, value) in run_look(span, own_color) {
            scope = scope.set(format!("s{}{key}", n + 1), value);
        }
    }
    scope
}

/// The data of the reader, the editor and the block editor.
pub(crate) fn extend(scope: Scope, s: &State) -> Scope {
    let Some(o) = &s.open else { return scope };
    let date = date_text(&o.doc.updated_at);
    let mut meta = Vec::new();
    if !o.loading && o.error.is_empty() {
        meta.push(words_text(o.doc.word_count));
    }
    if let Some(src) = o.doc.source_format.as_deref().filter(|f| !f.is_empty()) {
        meta.push(src.to_ascii_uppercase());
    }
    if !date.is_empty() {
        meta.push(date);
    }
    let status = if o.loading {
        "Ouverture du document…".to_string()
    } else {
        o.error.clone()
    };
    let shown = o.shown.min(o.blocks.len());
    let blocks: Vec<Scope> = o.blocks.iter().take(shown).enumerate().map(|(i, b)| block_scope(i, b, o)).collect();
    let title = if o.doc.title.is_empty() { "Sans titre".to_string() } else { o.doc.title.clone() };
    let can_edit = !o.loading && o.error.is_empty() && !o.from_cache && !o.doc.is_trashed && pm::is_readable(&o.content);
    let save_state = if o.saving {
        "Enregistrement…".to_string()
    } else if !o.save_note.is_empty() {
        o.save_note.clone()
    } else if o.dirty {
        "Modifications non enregistrées".to_string()
    } else {
        "À jour".to_string()
    };
    let mut scope = scope
        .set("r_title", title)
        .set("r_meta", meta.join(" · "))
        .set("r_star", flag(o.doc.is_starred))
        .set("r_star_off", flag(!o.doc.is_starred))
        .set("r_can_edit", flag(can_edit))
        .set("has_r_status", flag(!status.is_empty()))
        .set("r_status", status)
        .set("r_offline", flag(o.from_cache))
        .set("r_empty", flag(!o.loading && o.error.is_empty() && o.blocks.is_empty()))
        .set("r_more", flag(shown < o.blocks.len()))
        .set("r_more_label", format!("Afficher la suite ({} blocs restants)", o.blocks.len().saturating_sub(shown)))
        .list("blocks", blocks)
        .set("e_state", save_state)
        .set("e_dirty", flag(o.dirty))
        .set("e_saving", flag(o.saving))
        .set("e_can_save", flag(o.dirty && !o.saving))
        .set("has_e_note", flag(!o.block_note.is_empty()))
        .set("e_note", o.block_note.clone());
    scope = block_edit_scope(scope, o);
    scope
}

/// The data of the block editor: which styles the block has, and which edits it allows.
fn block_edit_scope(scope: Scope, o: &OpenDoc) -> Scope {
    let ptr = o.edit_ptr.as_deref().unwrap_or("");
    let block = o.blocks.iter().find(|b| b.editable.as_deref() == Some(ptr));
    let top = block.is_some_and(|b| b.top.is_some());
    let level = match block.map(|b| &b.kind) {
        Some(Kind::Heading(l)) => *l,
        _ => 0,
    };
    let mut scope = scope.set("be_struct", flag(top)).set("be_in_list", flag(block.is_some_and(|b| matches!(b.kind, Kind::ListItem))));
    for (key, mark) in [("be_bold", "bold"), ("be_italic", "italic"), ("be_underline", "underline")] {
        scope = onoff(scope, key, pm::has_mark_everywhere(&o.content, ptr, mark));
    }
    for (key, l) in [("be_h0", 0u8), ("be_h1", 1), ("be_h2", 2), ("be_h3", 3)] {
        scope = onoff(scope, key, level == l || (l == 3 && level > 3));
    }
    scope
}

// ── Opening ──────────────────────────────────────────────────────────────────────────────────────────────────────

/// Open document `id` from a list: show the reader at once (with the title), fetch the body, fall back to the offline
/// copy when the server cannot be reached.
pub(crate) fn open(id: String, title: String) {
    let (gen, account) = STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.open_gen = s.open_gen.wrapping_add(1);
        s.open = Some(OpenDoc::loading(&id, &title));
        s.screen = Screen::Reader;
        s.back = Screen::Reader;
        (s.open_gen, s.account_key.clone())
    });
    publish();
    let fetch_id = id.clone();
    let write_account = account.clone();
    call(
        move |api| async move {
            let opened = net::get_document(&api, &fetch_id).await?;
            cache::save_doc(&AppDir::cache(), &write_account, &opened);
            Ok(opened)
        },
        move |result| {
            if STATE.with(|s| s.borrow().open_gen) != gen {
                return; // the document was closed (or another opened) meanwhile
            }
            match result {
                Ok(opened) => apply_loaded(opened, false),
                Err(e) => match cache::load_doc(&AppDir::cache(), &account, &id) {
                    Some(opened) => apply_loaded(opened, true),
                    None => {
                        log::warn!("KUBUNO: document failed: {e}");
                        STATE.with(|s| {
                            if let Some(o) = s.borrow_mut().open.as_mut() {
                                o.loading = false;
                                o.error = "Impossible d'ouvrir ce document. Touchez pour réessayer.".into();
                            }
                        });
                        publish();
                    }
                },
            }
        },
    );
}

/// Show a document the server just returned (created, imported, duplicated).
pub(crate) fn show_opened(opened: Opened) {
    let account = crate::account_key();
    let copy = opened.clone();
    spawn(async move { cache::save_doc(&AppDir::cache(), &account, &copy) });
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.open_gen = s.open_gen.wrapping_add(1);
        s.back = Screen::Reader;
        s.screen = Screen::Reader;
    });
    apply_loaded(opened, false);
}

fn apply_loaded(opened: Opened, from_cache: bool) {
    let images: Vec<(usize, String)> = STATE.with(|s| {
        let mut s = s.borrow_mut();
        let doc = OpenDoc::from_parts(opened.document, opened.content, from_cache);
        let images = image_sources(&doc.blocks);
        s.open = Some(doc);
        images
    });
    publish();
    fetch_images(images);
}

/// The blocks that show an image, with their sources (the first [`MAX_IMAGES`]).
fn image_sources(blocks: &[Block]) -> Vec<(usize, String)> {
    blocks
        .iter()
        .enumerate()
        .take(PAGE_BLOCKS * 4)
        .filter_map(|(i, b)| match &b.kind {
            Kind::Image { src, .. } if !src.is_empty() => Some((i, src.clone())),
            _ => None,
        })
        .take(MAX_IMAGES)
        .collect()
}

fn image_key(doc: &str, index: usize) -> String {
    format!("office-{doc}-{index}")
}

fn register(doc: &str, index: usize, bytes: &[u8]) {
    let key = image_key(doc, index);
    register_dynamic_image(&key, bytes);
    STATE.with(|s| {
        if let Some(o) = s.borrow_mut().open.as_mut().filter(|o| o.doc.id == doc) {
            o.images.insert(index, key);
        }
    });
}

/// Fetch the images of the open document: a `data:` URI is decoded on the spot, a server path goes through the session.
fn fetch_images(sources: Vec<(usize, String)>) {
    let Some((doc, gen)) = STATE.with(|s| s.borrow().open.as_ref().map(|o| (o.doc.id.clone(), s.borrow().open_gen))) else { return };
    let mut any = false;
    for (index, src) in sources {
        if let Some(bytes) = pm::data_uri_bytes(&src) {
            register(&doc, index, &bytes);
            any = true;
            continue;
        }
        let doc = doc.clone();
        call(
            move |api| async move { net::fetch_image(&api, &src).await },
            move |result| {
                if STATE.with(|s| s.borrow().open_gen) != gen {
                    return;
                }
                match result {
                    Ok(bytes) => {
                        register(&doc, index, &bytes);
                        publish();
                    }
                    Err(e) => log::warn!("KUBUNO: image {index} failed: {e}"),
                }
            },
        );
    }
    if any {
        publish();
    }
}

/// Free the images the open document registered.
pub(crate) fn release_images() {
    STATE.with(|s| {
        if let Some(o) = s.borrow_mut().open.as_mut() {
            for key in o.images.values() {
                unregister_dynamic_image(key);
            }
            o.images.clear();
        }
    });
}

/// Drop the open document without touching the screen (a trash, a sign-out): leaves the editing session if any.
pub(crate) fn close_silently() {
    release_images();
    let (leave, gen) = STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.open_gen = s.open_gen.wrapping_add(1);
        let leave = s.open.as_ref().filter(|o| o.editing).map(|o| o.doc.id.clone());
        s.open = None;
        (leave, s.open_gen)
    });
    let _ = gen;
    if let Some(id) = leave {
        call(move |api| async move { net::leave_editing(&api, &id).await }, |r| {
            if let Err(e) = r {
                log::warn!("KUBUNO: leave editing: {e}");
            }
        });
    }
}

// ── Events ───────────────────────────────────────────────────────────────────────────────────────────────────────

/// Handle the events of the reader, the editor and the block editor. Returns whether it was one of theirs.
pub(crate) fn on_event(ev: &TapEvent) -> bool {
    match ev.handler.as_str() {
        "close_doc" => close_doc(),
        "retry_open" => retry_open(),
        "doc_toggle_star" => toggle_star_open(),
        "doc_menu_open" => open_menu(),
        "more_blocks" => more_blocks(),
        "start_edit" => start_edit(),
        "editor_back" => editor_back(),
        "save_doc" => save(),
        "edit_block" => edit_block(ev.item),
        "add_paragraph" => add_paragraph(),
        "be_apply" => be_apply(),
        "be_text" => be_text(ev.text.as_deref()),
        "be_revert" => be_revert(),
        "be_cancel" => be_cancel(),
        "be_bold" => be_mark("bold"),
        "be_italic" => be_mark("italic"),
        "be_underline" => be_mark("underline"),
        "be_h0" => be_heading(None),
        "be_h1" => be_heading(Some(1)),
        "be_h2" => be_heading(Some(2)),
        "be_h3" => be_heading(Some(3)),
        "be_ul" => be_list("bulletList"),
        "be_ol" => be_list("orderedList"),
        "be_insert" => be_insert(),
        "be_delete" => be_delete(),
        "conflict_mine" => resolve_conflict(true),
        "conflict_theirs" => resolve_conflict(false),
        "discard_yes" => discard(),
        _ => return false,
    }
    true
}

fn open_id() -> Option<(String, String)> {
    STATE.with(|s| s.borrow().open.as_ref().map(|o| (o.doc.id.clone(), o.doc.title.clone())))
}

fn retry_open() {
    if let Some((id, title)) = open_id() {
        if STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| !o.error.is_empty())) {
            open(id, title);
        }
    }
}

fn close_doc() {
    // Leaving a document with unsaved changes asks first (only the editor can have some).
    close_silently();
    STATE.with(|s| s.borrow_mut().screen = Screen::List);
    publish();
    // The list shows the new modification date / title.
    crate::reload_list();
}

fn toggle_star_open() {
    let Some(t) = STATE.with(|s| s.borrow().open.as_ref().map(OpenDoc::target)) else { return };
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.target = Some(t);
        s.back = s.screen;
    });
    crate::toggle_star();
}

fn open_menu() {
    let Some(t) = STATE.with(|s| s.borrow().open.as_ref().map(OpenDoc::target)) else { return };
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.target = Some(t);
        s.back = Screen::Reader;
        s.screen = Screen::Actions;
    });
    publish();
}

fn more_blocks() {
    STATE.with(|s| {
        if let Some(o) = s.borrow_mut().open.as_mut() {
            o.shown = o.shown.saturating_add(PAGE_BLOCKS);
        }
    });
    publish();
}

// ── Editing ──────────────────────────────────────────────────────────────────────────────────────────────────────

/// "Modifier": join the editing session and switch to the editor on the draft the server returns.
fn start_edit() {
    let Some((id, _)) = open_id() else { return };
    let gen = STATE.with(|s| s.borrow().open_gen);
    let allowed = STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| !o.from_cache && !o.loading && o.error.is_empty()));
    if !allowed {
        return;
    }
    call(
        move |api| async move { net::join_editing(&api, &id).await },
        move |result| {
            if STATE.with(|s| s.borrow().open_gen) != gen {
                return;
            }
            match result {
                Ok(draft) => {
                    STATE.with(|s| {
                        let mut s = s.borrow_mut();
                        if let Some(o) = s.open.as_mut() {
                            // The draft is the content to edit against; an empty answer keeps the body we have.
                            if pm::is_readable(&draft) {
                                o.content = draft;
                                o.refresh();
                            }
                            o.editing = true;
                            o.dirty = false;
                            o.save_note.clear();
                            o.block_note.clear();
                            o.last_ping = Some(Instant::now());
                        }
                        s.screen = Screen::Editor;
                        s.back = Screen::Editor;
                    });
                    publish();
                }
                Err(e) => {
                    log::warn!("KUBUNO: join editing: {e}");
                    STATE.with(|s| {
                        if let Some(o) = s.borrow_mut().open.as_mut() {
                            o.save_note = "Impossible de passer en modification.".into();
                        }
                    });
                    publish();
                }
            }
        },
    );
}

/// Back from the editor: ask first when there are unsaved changes, else leave the session and show the reader.
fn editor_back() {
    let dirty = STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| o.dirty));
    if dirty {
        STATE.with(|s| {
            let mut s = s.borrow_mut();
            s.back = Screen::Editor;
            s.confirm = Confirm::Discard;
            s.screen = Screen::Confirm;
        });
        return publish();
    }
    leave_editing(None);
}

/// Leave the editing session; the reader shows `reload` (the server's body) when given, else what is in memory.
fn leave_editing(reload: Option<Opened>) {
    let id = STATE.with(|s| {
        let mut s = s.borrow_mut();
        let id = s.open.as_mut().map(|o| {
            o.editing = false;
            o.dirty = false;
            o.save_note.clear();
            o.save_key = None;
            if let Some(r) = reload {
                o.etag = r.document.etag.clone();
                o.doc = r.document;
                o.content = r.content;
                o.refresh();
            }
            o.doc.id.clone()
        });
        s.screen = Screen::Reader;
        s.back = Screen::Reader;
        id
    });
    publish();
    if let Some(id) = id {
        call(move |api| async move { net::leave_editing(&api, &id).await }, |r| {
            if let Err(e) = r {
                log::warn!("KUBUNO: leave editing: {e}");
            }
        });
    }
}

/// "Abandonner": drop the unsaved changes and show the server's body again.
fn discard() {
    let Some((id, _)) = open_id() else { return };
    let gen = STATE.with(|s| s.borrow().open_gen);
    // Back to the reader at once with what we hold; the fresh body replaces it when it arrives.
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.screen = Screen::Reader;
        s.back = Screen::Reader;
        if let Some(o) = s.open.as_mut() {
            o.dirty = false;
        }
    });
    let leave_id = id.clone();
    call(
        move |api| async move {
            let fresh = net::get_document(&api, &id).await;
            if let Err(e) = net::leave_editing(&api, &leave_id).await {
                log::warn!("KUBUNO: leave editing: {e}");
            }
            fresh
        },
        move |result| {
            if STATE.with(|s| s.borrow().open_gen) != gen {
                return;
            }
            STATE.with(|s| {
                if let Some(o) = s.borrow_mut().open.as_mut() {
                    o.editing = false;
                    o.save_note.clear();
                    o.save_key = None;
                    match result {
                        Ok(fresh) => {
                            o.etag = fresh.document.etag.clone();
                            o.doc = fresh.document;
                            o.content = fresh.content;
                            o.refresh();
                        }
                        Err(e) => log::warn!("KUBUNO: reload after discard: {e}"),
                    }
                }
            });
            publish();
        },
    );
}

/// Tell the server the session is alive (at most every [`PING_EVERY`]).
fn ping_if_due() {
    let due = STATE.with(|s| {
        let mut s = s.borrow_mut();
        let o = s.open.as_mut()?;
        if !o.editing || o.last_ping.is_some_and(|t| t.elapsed() < PING_EVERY) {
            return None;
        }
        o.last_ping = Some(Instant::now());
        Some(o.doc.id.clone())
    });
    if let Some(id) = due {
        call(move |api| async move { net::ping_editing(&api, &id).await }, |r| {
            if let Err(e) = r {
                log::warn!("KUBUNO: ping editing: {e}");
            }
        });
    }
}

/// A tap on a block of the editor: open the block editor on it when it can be rewritten here.
fn edit_block(item: Option<usize>) {
    let opened = STATE.with(|s| {
        let mut s = s.borrow_mut();
        let o = s.open.as_mut()?;
        let b = o.blocks.get(item?)?.clone();
        match (&b.kind, b.editable.clone()) {
            (Kind::Heading(_) | Kind::Paragraph | Kind::ListItem | Kind::Quote, Some(ptr)) => {
                o.block_note.clear();
                o.edit_ptr = Some(ptr.clone());
                let text = pm::block_text(&o.content, &ptr).unwrap_or_default();
                o.edit_origin = Some(text.clone());
                s.screen = Screen::BlockEdit;
                Some(text)
            }
            (Kind::Heading(_) | Kind::Paragraph | Kind::ListItem | Kind::Quote, None) => {
                o.block_note = "Ce bloc contient des éléments (image, note, champ) qui ne se modifient pas ici.".into();
                None
            }
            _ => {
                o.block_note = "Ce type de bloc ne se modifie pas sur mobile.".into();
                None
            }
        }
    });
    if let Some(text) = opened {
        input_set_value(BLOCK_FIELD, &text);
        publish();
        input_focus(BLOCK_FIELD);
    } else {
        publish();
    }
}

/// Add an empty paragraph at the end of the body and edit it.
fn add_paragraph() {
    let ptr = STATE.with(|s| {
        let mut s = s.borrow_mut();
        let o = s.open.as_mut()?;
        let ptr = pm::append_paragraph(&mut o.content)?;
        changed(o);
        Some(ptr)
    });
    let Some(ptr) = ptr else { return };
    open_block(&ptr);
}

/// Put the block editor on the block at `ptr`.
fn open_block(ptr: &str) {
    let text = STATE.with(|s| {
        let mut s = s.borrow_mut();
        let o = s.open.as_mut()?;
        o.edit_ptr = Some(ptr.to_string());
        let text = pm::block_text(&o.content, ptr).unwrap_or_default();
        o.edit_origin = Some(text.clone());
        s.screen = Screen::BlockEdit;
        Some(text)
    });
    if let Some(text) = text {
        input_set_value(BLOCK_FIELD, &text);
        publish();
        input_focus(BLOCK_FIELD);
    }
}

/// The body changed: re-read the blocks, mark it unsaved and keep the session alive.
fn changed(o: &mut OpenDoc) {
    o.refresh();
    o.dirty = true;
    o.save_note.clear();
    o.save_key = None;
}

/// Write what is typed in the block editor's field into the block (when it differs).
fn commit_text() {
    let typed = input_value(BLOCK_FIELD);
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        let Some(o) = s.open.as_mut() else { return };
        let (Some(ptr), Some(typed)) = (o.edit_ptr.clone(), typed) else { return };
        if pm::block_text(&o.content, &ptr).as_deref() != Some(typed.as_str()) && pm::edit_text(&mut o.content, &ptr, &typed) {
            changed(o);
        }
    });
}

fn back_to_editor() {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        if let Some(o) = s.open.as_mut() {
            o.edit_ptr = None;
            o.edit_origin = None;
            // The text was written while typing; the blocks are re-read once.
            o.refresh();
        }
        s.screen = Screen::Editor;
    });
    publish();
    ping_if_due();
}

fn be_apply() {
    commit_text();
    back_to_editor();
}

/// The block editor's field changed: write the whole text into the paragraph at once (two-way binding). The blocks
/// are re-read when the block editor closes, not on every key.
fn be_text(typed: Option<&str>) {
    let Some(typed) = typed else { return };
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        let Some(o) = s.open.as_mut() else { return };
        let Some(ptr) = o.edit_ptr.clone() else { return };
        if pm::block_text(&o.content, &ptr).as_deref() != Some(typed) && pm::edit_text(&mut o.content, &ptr, typed) {
            o.dirty = true;
            o.save_note.clear();
            o.save_key = None;
        }
    });
}

/// Put the text the block editor opened with back into the field and the paragraph.
fn revert_text() {
    let origin = STATE.with(|s| s.borrow().open.as_ref().and_then(|o| o.edit_origin.clone()));
    let Some(origin) = origin else { return };
    input_set_value(BLOCK_FIELD, &origin);
    be_text(Some(&origin));
}

fn be_revert() {
    revert_text();
    publish();
}

fn be_cancel() {
    // The text is written while typing, so closing without "OK" puts the original back.
    revert_text();
    back_to_editor();
}

/// Run `edit` on the open body at the block editor's pointer (after committing the typed text).
fn with_block(edit: impl FnOnce(&mut Value, &str) -> bool) -> bool {
    commit_text();
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        let Some(o) = s.open.as_mut() else { return false };
        let Some(ptr) = o.edit_ptr.clone() else { return false };
        if edit(&mut o.content, &ptr) {
            changed(o);
            true
        } else {
            false
        }
    })
}

fn be_mark(mark: &'static str) {
    with_block(|c, p| pm::toggle_mark(c, p, mark));
    publish();
}

fn be_heading(level: Option<u8>) {
    with_block(|c, p| pm::set_heading(c, p, level));
    publish();
}

fn be_list(kind: &'static str) {
    if with_block(|c, p| pm::toggle_list(c, p, kind)) {
        back_to_editor();
    } else {
        publish();
    }
}

fn be_insert() {
    let mut created = None;
    with_block(|c, p| {
        created = pm::insert_paragraph_after(c, p);
        created.is_some()
    });
    match created {
        Some(ptr) => open_block(&ptr),
        None => publish(),
    }
}

fn be_delete() {
    if with_block(pm::delete_block) {
        back_to_editor();
    } else {
        publish();
    }
}

// ── Saving ───────────────────────────────────────────────────────────────────────────────────────────────────────

/// Save the body: `PATCH` with the tag the edit started from, then promote the draft. A 412 opens the conflict choice.
fn save() {
    let job = STATE.with(|s| {
        let mut s = s.borrow_mut();
        let o = s.open.as_mut()?;
        if o.saving || !o.dirty {
            return None;
        }
        o.saving = true;
        o.save_note.clear();
        // The key identifies this write intent: it stays across retries of the same body (see `changed`).
        let key = o.save_key.get_or_insert_with(net::new_key).clone();
        Some((o.doc.id.clone(), o.content.clone(), o.etag.clone(), key, s.open_gen))
    });
    let Some((id, content, etag, key, gen)) = job else { return };
    publish();
    let promote_id = id.clone();
    call(
        move |api| async move {
            let doc = net::save_content(&api, &id, &content, etag.as_deref(), &key).await?;
            // The body landed in the draft; promoting it is what makes the edit visible to everyone else.
            net::save_editing(&api, &promote_id).await?;
            Ok(doc)
        },
        move |result| finish_save(gen, result),
    );
}

fn finish_save(gen: u64, result: Result<Document, ApiError>) {
    if STATE.with(|s| s.borrow().open_gen) != gen {
        return;
    }
    match result {
        Ok(doc) => {
            let account = crate::account_key();
            STATE.with(|s| {
                if let Some(o) = s.borrow_mut().open.as_mut() {
                    o.saving = false;
                    o.dirty = false;
                    o.save_key = None;
                    o.etag = doc.etag.clone().or_else(|| o.etag.clone());
                    o.doc.word_count = if doc.word_count > 0 { doc.word_count } else { o.doc.word_count };
                    if !doc.updated_at.is_empty() {
                        o.doc.updated_at = doc.updated_at.clone();
                    }
                    o.save_note = "Enregistré".into();
                    let copy = Opened { document: o.doc.clone(), content: o.content.clone() };
                    spawn(async move { cache::save_doc(&AppDir::cache(), &account, &copy) });
                }
            });
            publish();
        }
        Err(e) if net::is_conflict(&e) => fetch_conflict(gen),
        Err(e) => {
            log::warn!("KUBUNO: save failed: {e}");
            STATE.with(|s| {
                if let Some(o) = s.borrow_mut().open.as_mut() {
                    o.saving = false;
                    o.save_note = "Enregistrement impossible. Réessayez.".into();
                }
            });
            publish();
        }
    }
}

/// A save lost the race: fetch the server's version so the user can choose.
fn fetch_conflict(gen: u64) {
    let Some((id, _)) = open_id() else { return };
    call(
        move |api| async move { net::get_document(&api, &id).await },
        move |result| {
            if STATE.with(|s| s.borrow().open_gen) != gen {
                return;
            }
            STATE.with(|s| {
                let mut s = s.borrow_mut();
                let shown = match result {
                    Ok(server) => {
                        if let Some(o) = s.open.as_mut() {
                            o.saving = false;
                            o.conflict = Some(server);
                        }
                        true
                    }
                    Err(e) => {
                        log::warn!("KUBUNO: conflict fetch failed: {e}");
                        if let Some(o) = s.open.as_mut() {
                            o.saving = false;
                            o.save_note = "Le document a changé sur le serveur. Réessayez plus tard.".into();
                        }
                        false
                    }
                };
                if shown {
                    s.confirm = Confirm::Conflict;
                    s.back = Screen::Editor;
                    s.screen = Screen::Confirm;
                }
            });
            publish();
        },
    );
}

/// Settle a conflict: `mine` re-sends the local body without `If-Match` (a deliberate overwrite, under a new key),
/// otherwise the server's body replaces the local edits.
fn resolve_conflict(mine: bool) {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.screen = Screen::Editor;
        s.back = Screen::Editor;
        if let Some(o) = s.open.as_mut() {
            o.save_key = None;
            let server = o.conflict.take();
            if mine {
                // The tag we hold is provably stale; saving without it is the only way to win deliberately.
                o.etag = None;
            } else if let Some(srv) = server {
                o.etag = srv.document.etag.clone();
                o.doc = srv.document;
                o.content = srv.content;
                o.dirty = false;
                o.refresh();
            }
        }
    });
    publish();
    if mine {
        save();
    }
}

impl OpenDoc {
    /// An open document with a given body (the screenshot scenes).
    #[cfg(feature = "preview")]
    pub(crate) fn preview(doc: Document, content: Value) -> Self {
        Self::from_parts(doc, content, false)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn doc_with(content: Value) -> OpenDoc {
        OpenDoc::from_parts(Document { id: "d1".into(), title: "T".into(), ..Document::default() }, content, false)
    }

    #[test]
    fn a_block_scope_names_its_variant() {
        let o = doc_with(json!({ "type": "doc", "content": [
            { "type": "heading", "attrs": { "level": 1 }, "content": [ { "type": "text", "text": "H" } ] },
            { "type": "paragraph" },
            { "type": "table", "content": [ { "type": "tableRow", "content": [ { "type": "tableCell", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "c" } ] } ] } ] } ] } ] }));
        let h = block_scope(0, &o.blocks[0], &o);
        assert_eq!(h.text("k_h1"), Some("1"));
        assert_eq!(h.text("k_p"), Some(""));
        let p = block_scope(1, &o.blocks[1], &o);
        assert_eq!(p.text("text"), Some("\u{A0}"), "an empty paragraph keeps its height");
        let t = block_scope(2, &o.blocks[2], &o);
        assert_eq!(t.items("rows").map(<[_]>::len), Some(1));
        assert_eq!(t.items("rows").map(|r| r[0].text("line")), Some(Some("c")));
    }


    #[test]
    fn a_rich_block_binds_its_runs_to_slots() {
        let o = doc_with(json!({ "type": "doc", "content": [ { "type": "paragraph", "content": [
            { "type": "text", "text": "Hello " },
            { "type": "text", "text": "world", "marks": [ { "type": "bold" }, { "type": "italic" }, { "type": "strike" }, { "type": "textStyle", "attrs": { "color": "#ff0000" } } ] },
            { "type": "text", "text": " link", "marks": [ { "type": "link", "attrs": { "href": "x" } }, { "type": "highlight", "attrs": { "color": "#00ff00" } } ] } ] },
            { "type": "paragraph", "content": [ { "type": "text", "text": "plain" } ] } ] }));
        let p = block_scope(0, &o.blocks[0], &o);
        assert_eq!((p.text("k_rp"), p.text("k_p"), p.text("k_pb")), (Some("1"), Some(""), Some("")));
        assert_eq!(p.text("s1t"), Some("Hello "));
        assert_eq!((p.text("s1w"), p.text("s1s"), p.text("s1d"), p.text("s1c")), (Some("Normal"), Some("Normal"), Some("None"), Some("#202124")));
        assert_eq!((p.text("s2t"), p.text("s2w"), p.text("s2s"), p.text("s2d"), p.text("s2c")), (Some("world"), Some("Bold"), Some("Italic"), Some("Strikethrough"), Some("#ff0000")));
        assert_eq!((p.text("s3d"), p.text("s3c"), p.text("s3b")), (Some("Underline"), Some("#1A0DAB"), Some("#00ff00")));
        assert_eq!(p.text("s4t"), Some(""), "an unused slot is empty");
        let plain = block_scope(1, &o.blocks[1], &o);
        assert_eq!((plain.text("k_p"), plain.text("k_rp")), (Some("1"), Some("")));
        assert_eq!(plain.text("s1t"), None);
    }

    #[test]
    fn runs_past_the_last_slot_are_appended_to_it() {
        let runs: Vec<Value> = (0..RUN_SLOTS + 3)
            .map(|i| json!({ "type": "text", "text": format!("{i};"), "marks": if i % 2 == 0 { json!([ { "type": "italic" } ]) } else { json!([]) } }))
            .collect();
        let o = doc_with(json!({ "type": "doc", "content": [ { "type": "paragraph", "content": runs } ] }));
        let p = block_scope(0, &o.blocks[0], &o);
        assert_eq!(p.text("s9t"), Some("8;"));
        assert_eq!(p.text("s10t"), Some("9;10;11;12;"), "the text is never lost");
        let all: String = (1..=RUN_SLOTS).filter_map(|n| p.text(&format!("s{n}t"))).collect();
        assert_eq!(all, o.blocks[0].text);
    }

    #[test]
    fn the_block_editor_writes_while_typing_and_reverts() {
        let _ui = crate::testing::ui_lock();
        let content = json!({ "type": "doc", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "one" } ] } ] });
        STATE.with(|s| {
            let mut s = s.borrow_mut();
            *s = State::new();
            let mut o = doc_with(content);
            o.editing = true;
            o.edit_ptr = Some("/content/0".into());
            o.edit_origin = Some("one".into());
            s.open = Some(o);
            s.screen = Screen::BlockEdit;
        });
        let text = || STATE.with(|s| s.borrow().open.as_ref().and_then(|o| pm::block_text(&o.content, "/content/0")));
        let ev = |handler: &str, text: Option<&str>| TapEvent { name: None, handler: handler.into(), x: 0.0, y: 0.0, text: text.map(Into::into), key: None, item: None };

        assert!(on_event(&ev("be_text", Some("one\ntwo"))));
        assert_eq!(text().as_deref(), Some("one\ntwo"), "the multiline text goes into the paragraph at once");
        assert!(STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| o.dirty)));
        assert!(on_event(&ev("be_revert", None)));
        assert_eq!(text().as_deref(), Some("one"));

        // A real keystroke changes the field and then raises the event.
        input_set_value(BLOCK_FIELD, "three");
        on_event(&ev("be_text", Some("three")));
        on_event(&ev("be_apply", None));
        assert_eq!(text().as_deref(), Some("three"));
        assert_eq!(STATE.with(|s| s.borrow().open.as_ref().map(|o| o.blocks[0].text.clone())).as_deref(), Some("three"), "the blocks are re-read when it closes");
        assert_eq!(STATE.with(|s| s.borrow().screen), Screen::Editor);
    }
    #[test]
    fn the_image_sources_are_capped() {
        let blocks: Vec<Block> = (0..30)
            .map(|i| Block { kind: Kind::Image { src: format!("/api/v1/x/{i}"), alt: String::new() }, text: String::new(), marker: String::new(), depth: 0, bold: false, link: false, spans: Vec::new(), editable: None, top: None })
            .collect();
        assert_eq!(image_sources(&blocks).len(), MAX_IMAGES);
    }
}
