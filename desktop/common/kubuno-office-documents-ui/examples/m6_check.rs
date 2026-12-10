//! M6 parity checks of Kubuno Documents, headless (no window): the same program on Windows, Linux and macOS.
//!
//! * `m6_check layout <content.json | --sample>` prints the layout of the document as JSON: per page, per
//!   paragraph, per line, the spans with their text, x and width (document px), as the measurer of this OS
//!   places them (Windows: DirectWrite, or the portable engine with `KUBUNO_DOC_MEASURE=portable`).
//! * `m6_check session` runs a scripted edit session (typing, bold, an image, undo) on an empty document and
//!   prints the stored document JSON after each step.
//! * `m6_check dates` prints the dates the document fields use.
//!
//! Output goes to stdout, compact and with sorted keys, so two runs compare with `diff` / `cmp`.

use kubuno_office_docs_core::edit::commands as cmd;
use kubuno_office_docs_core::edit::history::Selection;
use kubuno_office_docs_core::editor::{Editor, Motion};
use kubuno_office_docs_core::model::Node;
use kubuno_office_documents_ui::doc::fonts::Fonts;
use serde_json::{json, Value};

/// A 1x1 red PNG.
const PNG_1X1: &str = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

fn r2(v: f32) -> f64 {
    (f64::from(v) * 100.0).round() / 100.0
}

fn layout(editor: &mut Editor, fonts: &Fonts) -> Value {
    editor.relayout(fonts);
    let pages: Vec<Value> = editor
        .pages()
        .iter()
        .enumerate()
        .map(|(i, page)| {
            let paragraphs: Vec<Value> = page
                .paragraphs
                .iter()
                .map(|p| {
                    let lines: Vec<Value> = p
                        .lines
                        .iter()
                        .map(|l| {
                            let spans: Vec<Value> = l.spans.iter().map(|s| json!({ "t": &*s.text, "x": r2(s.x), "w": r2(s.width) })).collect();
                            json!({ "y": r2(l.y), "h": r2(l.height), "base": r2(l.baseline), "spans": spans })
                        })
                        .collect();
                    json!({ "y": r2(p.y), "h": r2(p.height), "lines": lines })
                })
                .collect();
            json!({ "page": i + 1, "paragraphs": paragraphs })
        })
        .collect();
    json!({ "measurer": fonts.kind(), "pages": pages.len(), "detail": pages })
}

fn doc_json(editor: &mut Editor) -> Value {
    let bytes = editor.to_bytes().unwrap_or_default();
    serde_json::from_slice(&bytes).unwrap_or(Value::Null)
}

fn session() -> Value {
    let mut e = Editor::open(br#"{"content":[{"type":"paragraph"}],"type":"doc"}"#).expect("empty document");
    let fonts = Fonts::new().expect("measurer");
    let mut steps = Vec::new();
    let mut t = 1_000u64;
    let step = |name: &str, e: &mut Editor, steps: &mut Vec<Value>| steps.push(json!({ "step": name, "doc": doc_json(e) }));

    e.set_selection(Selection::caret(1));
    for word in ["Bonjour", " le", " monde"] {
        t += 1000;
        e.apply(t, |s| cmd::insert_text(s, word)).expect("type");
    }
    step("typed", &mut e, &mut steps);

    e.set_selection(Selection::new(1, 8));
    t += 1000;
    e.apply(t, |s| cmd::toggle_mark(s, "bold")).expect("bold");
    step("bold on Bonjour", &mut e, &mut steps);

    e.relayout(&fonts);
    e.move_caret(Motion::DocEnd, false, &fonts);
    let image = Node::element("image", Some(json!({ "src": PNG_1X1, "width": 1, "height": 1 })), vec![]);
    t += 1000;
    e.apply(t, |s| cmd::insert_blocks(s, vec![image])).expect("image");
    step("image inserted", &mut e, &mut steps);

    assert!(e.undo(), "undo");
    step("undo (image removed)", &mut e, &mut steps);
    assert!(e.undo(), "undo");
    step("undo (bold removed)", &mut e, &mut steps);
    assert!(e.redo(), "redo");
    step("redo (bold back)", &mut e, &mut steps);

    let prepared = kubuno_office_documents_ui::platform::images::prepare_insert(&kubuno_office_docs_core::base64::data_uri(PNG_1X1).map(|(_, b)| b).unwrap_or_default());
    json!({ "steps": steps, "prepare_insert": prepared.map(|p| json!({ "w": p.width, "h": p.height })).unwrap_or_else(|e| json!(e)) })
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let out = match args.first().map(String::as_str) {
        Some("layout") => {
            let mut editor = match args.get(1).map(String::as_str) {
                Some("--sample") | None => kubuno_office_documents_ui::model::state::App::default().editor,
                Some(path) => Editor::open(&std::fs::read(path).expect("read the document")).expect("parse the document"),
            };
            layout(&mut editor, &Fonts::new().expect("measurer"))
        }
        Some("session") => session(),
        Some("dates") => json!({ "today": kubuno_office_documents_ui::platform::today(), "long": kubuno_office_documents_ui::platform::today_long(), "time": kubuno_office_documents_ui::platform::time_now() }),
        _ => {
            eprintln!("usage: m6_check layout <content.json | --sample> | session | dates");
            std::process::exit(2);
        }
    };
    println!("{out}");
}
