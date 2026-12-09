//! End-to-end flows against the in-process fake Office server: the list and its offline fallback, opening and editing a
//! document, saving (and the conflict), sharing, exporting and importing. They drive the app through its events, as the
//! shell does.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use kubuno_mobile_platform::clipboard::{self, MemoryClipboard};
use kubuno_mobile_platform::export::{self, ExportCall, RecordingExport};
use kubuno_mobile_platform::picker::{self, PickedFile, ScriptedPicker};
use kubuno_mobile_render::{input_set_value, run_ui_tasks, TapEvent};

use crate::*;

fn tap(handler: &str, item: Option<usize>) -> TapEvent {
    TapEvent { name: None, handler: handler.into(), x: 0.0, y: 0.0, text: None, key: None, item }
}

fn reset() {
    STATE.with(|s| *s.borrow_mut() = State::new());
}

fn doc_json(title: &str, etag: &str, text: &str) -> String {
    format!(
        r#"{{"document":{{"id":"d1","title":"{title}","word_count":2,"etag":"{etag}","source_format":"docx","updated_at":"2026-10-12T09:00:00Z"}},
           "content_json":{{"type":"doc","content":[{{"type":"paragraph","content":[{{"type":"text","text":"{text}"}}]}}]}}}}"#
    )
}

const LIST: &str = r#"{"documents":[{"id":"d1","title":"Rapport","word_count":1240,"updated_at":"2026-10-12T09:00:00Z"},{"id":"d2","title":"Notes","word_count":3,"is_starred":true,"updated_at":"2026-10-11T09:00:00Z"}],"total":2}"#;

fn me(path: &str) -> Option<(u16, String)> {
    (path == "/api/v1/me").then(|| (200, r#"{"user":{"id":"u-test","email":"zoe@kubuno.test","username":"zoe"}}"#.to_string()))
}

#[test]
fn the_list_loads_is_cached_and_falls_back_offline() {
    let _ui = testing::ui_lock();
    let down = Arc::new(AtomicBool::new(false));
    let flag_down = down.clone();
    let mock = testing::serve(move |_, path, _| {
        if let Some(r) = me(path) {
            return r;
        }
        match path {
            "/api/v1/office/documents" if flag_down.load(Ordering::SeqCst) => (500, "{}".into()),
            "/api/v1/office/documents" => (200, LIST.into()),
            _ => (404, "{}".into()),
        }
    });
    reset();
    signed_in(testing::test_session(&mock.base));
    testing::wait_until(|| STATE.with(|s| s.borrow().docs.len() == 2 && !s.borrow().account_email.is_empty()));
    assert_eq!(view_index(), IDX_LIST);
    assert!(mock.seen().iter().any(|r| r.target.contains("recent=true") && r.bearer), "the recents tab asks for the recent documents");
    let scope = STATE.with(|s| build_scope(&s.borrow()));
    let docs = scope.items("docs").expect("docs");
    assert_eq!(docs[0].text("title"), Some("Rapport"));
    assert_eq!(docs[0].text("meta"), Some("12 oct. 2026 · 1\u{202F}240 mots"));
    assert_eq!(docs[1].text("is_starred"), Some("1"));

    // The server goes away: the cached copy of the list stands in, flagged as offline.
    down.store(true, Ordering::SeqCst);
    on_event(&tap("refresh", None));
    testing::wait_until(|| STATE.with(|s| s.borrow().offline));
    assert_eq!(STATE.with(|s| s.borrow().docs.len()), 2);
    assert_eq!(STATE.with(|s| build_scope(&s.borrow())).text("has_offline"), Some("1"));
}

#[test]
fn browsing_filters_and_searching_ask_the_server() {
    let _ui = testing::ui_lock();
    let mock = testing::serve(|_, path, _| me(path).unwrap_or_else(|| (200, if path.ends_with("/documents") { LIST.into() } else { "{}".into() })));
    reset();
    signed_in(testing::test_session(&mock.base));
    testing::wait_until(|| STATE.with(|s| s.borrow().docs.len() == 2));
    on_event(&tap("show_browse", None));
    on_event(&tap("filter_starred", None));
    testing::wait_until(|| mock.seen().iter().any(|r| r.target.contains("starred=true")));
    on_event(&tap("filter_trash", None));
    testing::wait_until(|| mock.seen().iter().any(|r| r.target.contains("trashed=true")));
    on_event(&tap("open_search", None));
    input_set_value("search_field", "rap");
    on_event(&tap("search_submit", None));
    testing::wait_until(|| mock.seen().iter().any(|r| r.target.contains("search=rap")));
    on_event(&tap("close_search", None));
    run_ui_tasks();
    assert!(STATE.with(|s| s.borrow().query.is_empty()));
}

#[test]
fn opening_editing_and_saving_a_document() {
    let _ui = testing::ui_lock();
    let mock = testing::serve(|method, path, _| {
        if let Some(r) = me(path) {
            return r;
        }
        match (method, path) {
            ("GET", "/api/v1/office/documents") => (200, LIST.into()),
            ("GET", "/api/v1/office/documents/d1") => (200, doc_json("Rapport", "e1", "Bonjour")),
            ("POST", "/api/v1/office/documents/d1/editing/join") => (200, r#"{"content_json":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Bonjour"}]}]},"editors":[]}"#.into()),
            ("PATCH", "/api/v1/office/documents/d1") => (200, doc_json("Rapport", "e2", "Salut")),
            ("POST", "/api/v1/office/documents/d1/editing/save") => (200, r#"{"ok":true}"#.into()),
            ("DELETE", "/api/v1/office/documents/d1/editing/leave") => (200, r#"{"ok":true}"#.into()),
            _ => (404, "{}".into()),
        }
    });
    reset();
    signed_in(testing::test_session(&mock.base));
    testing::wait_until(|| STATE.with(|s| s.borrow().docs.len() == 2));

    on_event(&tap("open_doc", Some(0)));
    assert_eq!(view_index(), IDX_READER);
    testing::wait_until(|| STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| !o.loading)));
    let scope = STATE.with(|s| build_scope(&s.borrow()));
    assert_eq!(scope.text("r_title"), Some("Rapport"));
    assert_eq!(scope.items("blocks").map(<[_]>::len), Some(1));
    assert_eq!(scope.text("r_can_edit"), Some("1"));

    on_event(&tap("start_edit", None));
    testing::wait_until(|| screen() == Screen::Editor);
    on_event(&tap("edit_block", Some(0)));
    assert_eq!(view_index(), IDX_BLOCKEDIT);
    assert_eq!(input_value("block_text").as_deref(), Some("Bonjour"));
    input_set_value("block_text", "Salut");
    on_event(&tap("be_bold", None));
    on_event(&tap("be_apply", None));
    assert_eq!(view_index(), IDX_EDITOR);
    assert!(STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| o.dirty)));
    assert_eq!(STATE.with(|s| build_scope(&s.borrow())).text("e_state"), Some("Modifications non enregistrées"));

    on_event(&tap("save_doc", None));
    testing::wait_until(|| STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| !o.dirty && !o.saving)));
    let seen = mock.seen();
    let patch = seen.iter().find(|r| r.method == "PATCH").expect("a save");
    assert_eq!(patch.if_match.as_deref(), Some("e1"), "the save is guarded by the tag the edit started from");
    assert!(patch.idempotency_key.is_some());
    let body = patch.json();
    assert_eq!(body["content_json"]["content"][0]["content"][0]["text"], "Salut");
    assert_eq!(body["content_json"]["content"][0]["content"][0]["marks"][0]["type"], "bold");
    assert!(seen.iter().any(|r| r.target.ends_with("/editing/save")), "the draft is promoted");
    assert_eq!(STATE.with(|s| s.borrow().open.as_ref().and_then(|o| o.etag.clone())).as_deref(), Some("e2"));

    on_event(&tap("editor_back", None));
    assert_eq!(view_index(), IDX_READER);
    testing::wait_until(|| mock.seen().iter().any(|r| r.method == "DELETE" && r.target.ends_with("/editing/leave")));
}

#[test]
fn a_lost_race_asks_which_version_to_keep() {
    let _ui = testing::ui_lock();
    let patches = Arc::new(std::sync::atomic::AtomicUsize::new(0));
    let counted = patches.clone();
    let mock = testing::serve(move |method, path, _| {
        if let Some(r) = me(path) {
            return r;
        }
        match (method, path) {
            ("GET", "/api/v1/office/documents") => (200, LIST.into()),
            ("GET", "/api/v1/office/documents/d1") => (200, doc_json("Rapport", "e1", "Bonjour")),
            ("POST", "/api/v1/office/documents/d1/editing/join") => (200, r#"{"content_json":null}"#.into()),
            ("PATCH", "/api/v1/office/documents/d1") => {
                if counted.fetch_add(1, Ordering::SeqCst) == 0 {
                    (412, r#"{"error":"PRECONDITION_FAILED"}"#.into())
                } else {
                    (200, doc_json("Rapport", "e3", "Mine"))
                }
            }
            ("POST", "/api/v1/office/documents/d1/editing/save") => (200, r#"{"ok":true}"#.into()),
            _ => (404, "{}".into()),
        }
    });
    reset();
    signed_in(testing::test_session(&mock.base));
    testing::wait_until(|| STATE.with(|s| s.borrow().docs.len() == 2));
    on_event(&tap("open_doc", Some(0)));
    testing::wait_until(|| STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| !o.loading)));
    on_event(&tap("start_edit", None));
    testing::wait_until(|| screen() == Screen::Editor);
    on_event(&tap("edit_block", Some(0)));
    input_set_value("block_text", "Mine");
    on_event(&tap("be_apply", None));
    on_event(&tap("save_doc", None));
    testing::wait_until(|| screen() == Screen::Confirm);
    assert_eq!(STATE.with(|s| s.borrow().confirm), Confirm::Conflict);
    assert_eq!(STATE.with(|s| build_scope(&s.borrow())).text("ok_conflict"), Some("1"));

    on_event(&tap("conflict_mine", None));
    testing::wait_until(|| STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| !o.dirty && !o.saving)));
    let patches: Vec<_> = mock.seen().into_iter().filter(|r| r.method == "PATCH").collect();
    assert_eq!(patches.len(), 2);
    assert!(patches[1].if_match.is_none(), "a deliberate overwrite carries no stale tag");
    assert_ne!(patches[0].idempotency_key, patches[1].idempotency_key, "a different write has its own key");
}

#[test]
fn creating_renaming_trashing_and_restoring() {
    let _ui = testing::ui_lock();
    let mock = testing::serve(|method, path, _| {
        if let Some(r) = me(path) {
            return r;
        }
        match (method, path) {
            ("GET", "/api/v1/office/documents") => (200, LIST.into()),
            ("POST", "/api/v1/office/documents") => (200, doc_json("Sans titre", "n1", "")),
            ("PATCH", "/api/v1/office/documents/d1") => (200, doc_json("Nouveau", "e2", "x")),
            ("POST", "/api/v1/office/documents/d1/trash") => (200, r#"{"ok":true}"#.into()),
            ("POST", "/api/v1/office/documents/d1/restore") => (200, r#"{"ok":true}"#.into()),
            _ => (404, "{}".into()),
        }
    });
    reset();
    signed_in(testing::test_session(&mock.base));
    testing::wait_until(|| STATE.with(|s| s.borrow().docs.len() == 2));

    on_event(&tap("new_doc", None));
    assert_eq!(view_index(), IDX_NAME);
    input_set_value("dialog_name", "  ");
    on_event(&tap("dialog_ok", None));
    assert_eq!(STATE.with(|s| s.borrow().dialog_error.clone()), "Saisissez un titre.");
    input_set_value("dialog_name", "Plan");
    on_event(&tap("dialog_ok", None));
    testing::wait_until(|| screen() == Screen::Reader && STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| !o.loading)));
    let create = mock.seen().into_iter().find(|r| r.method == "POST" && r.target == "/api/v1/office/documents").expect("a creation");
    assert_eq!(create.json()["title"], "Plan");
    assert!(create.idempotency_key.is_some());
    on_event(&tap("close_doc", None));
    assert_eq!(view_index(), IDX_LIST);

    on_event(&tap("doc_menu", Some(0)));
    on_event(&tap("sheet_rename", None));
    assert_eq!(input_value("dialog_name").as_deref(), Some("Rapport"));
    input_set_value("dialog_name", "Nouveau");
    on_event(&tap("dialog_ok", None));
    testing::wait_until(|| STATE.with(|s| s.borrow().docs.first().is_some_and(|d| d.title == "Nouveau")));
    let patch = mock.seen().into_iter().find(|r| r.method == "PATCH").expect("a rename");
    assert_eq!(patch.json()["title"], "Nouveau");

    on_event(&tap("doc_menu", Some(0)));
    on_event(&tap("sheet_trash", None));
    assert_eq!(view_index(), IDX_CONFIRM);
    on_event(&tap("confirm_yes", None));
    testing::wait_until(|| mock.seen().iter().any(|r| r.target.ends_with("/d1/trash")));
    on_event(&tap("doc_menu", Some(0)));
    on_event(&tap("sheet_star", None));
    testing::wait_until(|| mock.seen().iter().filter(|r| r.method == "PATCH").count() == 2);
    assert_eq!(mock.seen().iter().rfind(|r| r.method == "PATCH").map(|r| r.json()["is_starred"].clone()), Some(serde_json::json!(true)));
    STATE.with(|s| s.borrow_mut().docs[0].is_trashed = true);
    on_event(&tap("row_restore", Some(0)));
    testing::wait_until(|| mock.seen().iter().any(|r| r.target.ends_with("/d1/restore")));
}

#[test]
fn sharing_a_link_and_exporting_a_file() {
    let _ui = testing::ui_lock();
    let board = Arc::new(MemoryClipboard::default());
    clipboard::install(board.clone());
    let out = Arc::new(RecordingExport::default());
    export::install(out.clone());
    let mock = testing::serve(|method, path, _| {
        if let Some(r) = me(path) {
            return r;
        }
        match (method, path) {
            ("GET", "/api/v1/office/documents") => (200, LIST.into()),
            ("GET", "/api/v1/office/documents/d1/shares") => (200, r#"{"shares":[]}"#.into()),
            ("GET", "/api/v1/office/documents/d1/collaborators") => (200, r#"{"owner":{"id":"u-test","email":"zoe@kubuno.test","display_name":"Zoé"},"collaborators":[]}"#.into()),
            ("POST", "/api/v1/office/documents/d1/shares") => (200, r#"{"share":{"id":"s1","token":"tok123","permission":"comment"}}"#.into()),
            ("GET", "/api/v1/office/recipients") => (200, r#"{"recipients":[{"id":"u2","display_name":"Marc","email":"marc@kubuno.test"},{"id":"u-test","email":"zoe@kubuno.test"}]}"#.into()),
            ("POST", "/api/v1/office/documents/d1/collaborators") => (200, r#"{"ok":true}"#.into()),
            ("GET", "/api/v1/office/documents/d1/export/docx") => (200, "DOCXBYTES".into()),
            ("POST", "/api/v1/office/documents/d1/save-source") => (200, r#"{"saved":true,"format":"docx"}"#.into()),
            _ => (404, "{}".into()),
        }
    });
    reset();
    signed_in(testing::test_session(&mock.base));
    testing::wait_until(|| STATE.with(|s| s.borrow().docs.len() == 2));
    STATE.with(|s| s.borrow_mut().docs[0].source_format = Some("docx".into()));

    on_event(&tap("doc_menu", Some(0)));
    on_event(&tap("sheet_share", None));
    assert_eq!(view_index(), IDX_SHARE);
    testing::wait_until(|| STATE.with(|s| !s.borrow().share.loading));
    on_event(&tap("perm_comment", None));
    on_event(&tap("create_link", None));
    testing::wait_until(|| STATE.with(|s| s.borrow().share.shares.len() == 1));
    let scope = STATE.with(|s| build_scope(&s.borrow()));
    let url = scope.items("links").expect("links")[0].text("url").expect("url").to_string();
    assert!(url.ends_with("/api/v1/office/public/tok123"));
    assert_eq!(mock.seen().iter().find(|r| r.method == "POST" && r.target.ends_with("/shares")).map(|r| r.json()["permission"].clone()), Some(serde_json::json!("comment")));
    on_event(&tap("copy_link", Some(0)));
    assert_eq!(clipboard::clipboard_text().expect("clipboard"), Some(url.clone()));
    on_event(&tap("send_link", Some(0)));
    assert!(out.calls.lock().expect("calls").iter().any(|c| matches!(c, ExportCall::ShareText(t) if *t == url)));

    on_event(&tap("share_people", None));
    input_set_value("people_field", "mar");
    on_event(&tap("people_search", None));
    testing::wait_until(|| STATE.with(|s| !s.borrow().share.results.is_empty()));
    assert_eq!(STATE.with(|s| s.borrow().share.results.len()), 1, "the owner is not offered again");
    on_event(&tap("add_person", Some(0)));
    testing::wait_until(|| mock.seen().iter().any(|r| r.method == "POST" && r.target.ends_with("/collaborators")));

    on_event(&tap("close_sheet", None));
    on_event(&tap("doc_menu", Some(0)));
    on_event(&tap("sheet_export", None));
    assert_eq!(view_index(), IDX_EXPORT);
    on_event(&tap("export_docx", None));
    testing::wait_until(|| STATE.with(|s| s.borrow().export.status.contains("enregistré")));
    assert!(out.calls.lock().expect("calls").iter().any(|c| matches!(c, ExportCall::Save(f) if f.name == "Nouveau.docx" || f.name == "Rapport.docx")));
    on_event(&tap("send_docx", None));
    testing::wait_until(|| out.calls.lock().expect("calls").iter().any(|c| matches!(c, ExportCall::Share(_))));
    on_event(&tap("save_source", None));
    testing::wait_until(|| STATE.with(|s| s.borrow().export.status.contains("d'origine mis à jour")));
}

#[test]
fn importing_a_word_file_uploads_it_as_multipart() {
    let _ui = testing::ui_lock();
    let mock = testing::serve(|method, path, _| {
        if let Some(r) = me(path) {
            return r;
        }
        match (method, path) {
            ("GET", "/api/v1/office/documents") => (200, LIST.into()),
            ("POST", "/api/v1/office/documents/import") => (200, doc_json("Lettre", "i1", "Chère Zoé")),
            _ => (404, "{}".into()),
        }
    });
    let picker_double = Arc::new(ScriptedPicker::default());
    *picker_double.answer.lock().expect("answer") = Some(Ok(vec![PickedFile::from_bytes("lettre.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", b"PKDATA".to_vec())]));
    picker::install(picker_double.clone());
    reset();
    signed_in(testing::test_session(&mock.base));
    testing::wait_until(|| STATE.with(|s| s.borrow().docs.len() == 2));
    on_event(&tap("import_doc", None));
    testing::wait_until(|| STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| o.doc.title == "Lettre")));
    let up = mock.seen().into_iter().find(|r| r.target.ends_with("/documents/import")).expect("an import");
    assert!(up.body.contains("filename=\"lettre.docx\"") && up.body.contains("PKDATA"));
    assert_eq!(view_index(), IDX_READER);
}
