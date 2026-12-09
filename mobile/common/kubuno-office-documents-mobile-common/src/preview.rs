//! Sample scenes for the screenshot example: the app in a given screen, with made-up documents, no server needed.
//! Compiled only with the `preview` feature (never in the app).

use kubuno_mobile_render::{input_set_value, set_data};
use serde_json::{json, Value};

use crate::format::SortField;
use crate::net::{Access, DocSummary, Document, Person, Share, Template};
use crate::reader::OpenDoc;
use crate::sharing::ShareTab;
use crate::{build_scope, Confirm, Dialog, Filter, Screen, State, Tab, Target};

/// Every scene, in the order the example renders them.
pub const SCENES: &[&str] = &["list", "recents", "trash", "templates", "reader", "editor", "blockedit", "actions", "export", "share", "people", "confirm", "conflict", "account"];

/// The `.kbview` each scene is drawn with.
pub fn view_of(scene: &str) -> &'static str {
    match scene {
        "recents" | "trash" | "templates" | "list" => crate::DOCLIST,
        "reader" => crate::DOCREADER,
        "editor" => crate::DOCEDITOR,
        "blockedit" => crate::BLOCKEDIT,
        "actions" => crate::ACTIONS,
        "export" => crate::EXPORT,
        "share" | "people" => crate::SHARE,
        "confirm" | "conflict" => crate::CONFIRM_DIALOG,
        _ => crate::ACCOUNT,
    }
}

fn row(id: &str, title: &str, words: i64, updated: &str, starred: bool, format: Option<&str>) -> DocSummary {
    DocSummary {
        id: id.into(),
        title: title.into(),
        word_count: words,
        is_starred: starred,
        source_format: format.map(Into::into),
        updated_at: format!("{updated}T09:00:00Z"),
        created_at: "2026-09-01T09:00:00Z".into(),
        ..DocSummary::default()
    }
}

fn run(text: &str) -> Value {
    json!({ "type": "text", "text": text })
}

/// A report with a title, headings, a list, a quote, a table and a code block.
fn sample_body() -> Value {
    json!({ "type": "doc", "content": [
        { "type": "heading", "attrs": { "level": 1 }, "content": [ run("Rapport annuel 2026") ] },
        { "type": "paragraph", "content": [ run("Ce document présente les résultats de l'exercice écoulé et les perspectives pour l'année à venir.") ] },
        { "type": "heading", "attrs": { "level": 2 }, "content": [ run("Introduction") ] },
        { "type": "paragraph", "content": [
            { "type": "text", "text": "L'année 2026 a été marquée par une forte croissance de nos activités.", "marks": [ { "type": "bold" } ] } ] },
        { "type": "paragraph", "content": [
            run("Le résultat net est "),
            { "type": "text", "text": "en hausse", "marks": [ { "type": "bold" }, { "type": "textStyle", "attrs": { "color": "#188038" } } ] },
            run(", les coûts "),
            { "type": "text", "text": "restent stables", "marks": [ { "type": "italic" }, { "type": "underline" } ] },
            run(" et l'objectif "),
            { "type": "text", "text": "initial", "marks": [ { "type": "strike" } ] },
            run(" a été "),
            { "type": "text", "text": "dépassé", "marks": [ { "type": "highlight", "attrs": { "color": "#FFF475" } } ] },
            run(".") ] },
        { "type": "bulletList", "content": [
            { "type": "listItem", "content": [ { "type": "paragraph", "content": [ run("Chiffre d'affaires en hausse de 24 %") ] } ] },
            { "type": "listItem", "content": [ { "type": "paragraph", "content": [ run("Trois nouveaux partenariats stratégiques") ] },
                { "type": "bulletList", "content": [ { "type": "listItem", "content": [ { "type": "paragraph", "content": [ run("Europe du Nord") ] } ] } ] } ] },
            { "type": "listItem", "content": [ { "type": "paragraph", "content": [ run("Effectif porté à 48 collaborateurs") ] } ] } ] },
        { "type": "blockquote", "content": [ { "type": "paragraph", "content": [ run("Notre priorité reste la satisfaction de nos clients.") ] } ] },
        { "type": "table", "content": [
            { "type": "tableRow", "content": [
                { "type": "tableCell", "content": [ { "type": "paragraph", "content": [ run("Trimestre") ] } ] },
                { "type": "tableCell", "content": [ { "type": "paragraph", "content": [ run("Chiffre d'affaires") ] } ] } ] },
            { "type": "tableRow", "content": [
                { "type": "tableCell", "content": [ { "type": "paragraph", "content": [ run("T1") ] } ] },
                { "type": "tableCell", "content": [ { "type": "paragraph", "content": [ run("1,2 M€") ] } ] } ] } ] },
        { "type": "paragraph", "content": [ run("Voir aussi"), { "type": "hardBreak" }, run("l'annexe financière.") ] }
    ] })
}

fn sample_state() -> State {
    let mut s = State::new();
    s.screen = Screen::List;
    s.back = Screen::List;
    s.account_label = "Camille Martin".into();
    s.account_email = "camille@kubuno.com".into();
    s.account_username = "camille".into();
    s.account_server = "dev.kubuno.com".into();
    s.tab = Tab::Browse;
    s.sort = SortField::Recent;
    s.docs = vec![
        row("a", "Rapport annuel", 1240, "2026-10-12", true, Some("docx")),
        row("b", "Notes de réunion", 320, "2026-10-11", false, None),
        row("c", "Proposition commerciale", 2100, "2026-10-08", false, Some("odt")),
        row("d", "Lettre de motivation", 480, "2026-10-02", true, None),
        row("e", "Plan de formation 2027", 1, "2026-09-28", false, None),
    ];
    s.templates = vec![
        Template { id: "t1".into(), name: "Lettre".into(), description: Some("Lettre formelle avec en-tête".into()), category: "general".into(), is_builtin: true },
        Template { id: "t2".into(), name: "Compte rendu de réunion".into(), description: Some("Ordre du jour, décisions, actions".into()), category: "general".into(), is_builtin: true },
        Template { id: "t3".into(), name: "CV".into(), description: None, category: "perso".into(), is_builtin: false },
    ];
    s.target = Some(Target { id: "a".into(), title: "Rapport annuel".into(), starred: true, trashed: false, can_save_to_source: true });
    s
}

fn open_doc(editing: bool) -> OpenDoc {
    let doc = Document {
        id: "a".into(),
        title: "Rapport annuel".into(),
        word_count: 1240,
        is_starred: true,
        source_format: Some("docx".into()),
        updated_at: "2026-10-12T09:00:00Z".into(),
        ..Document::default()
    };
    let mut o = OpenDoc::preview(doc, sample_body());
    o.editing = editing;
    o
}

fn person(id: &str, name: &str, email: &str, permission: Option<&str>) -> Person {
    Person { id: id.into(), display_name: Some(name.into()), email: email.into(), permission: permission.map(Into::into) }
}

/// Put the app in `name`'s screen with its sample data and publish it.
pub fn scene(name: &str) {
    let mut s = sample_state();
    match name {
        "recents" => s.tab = Tab::Recents,
        "trash" => {
            s.filter = Filter::Trash;
            for d in &mut s.docs {
                d.is_trashed = true;
            }
        }
        "templates" => s.tab = Tab::Templates,
        "reader" => {
            s.screen = Screen::Reader;
            s.open = Some(open_doc(false));
        }
        "editor" => {
            s.screen = Screen::Editor;
            let mut o = open_doc(true);
            o.dirty = true;
            s.open = Some(o);
        }
        "blockedit" => {
            s.screen = Screen::BlockEdit;
            let mut o = open_doc(true);
            o.dirty = true;
            o.edit_ptr = Some("/content/3".into());
            s.open = Some(o);
            input_set_value("block_text", "L'année 2026 a été marquée par une forte croissance de nos activités.\n\nDeuxième ligne du même paragraphe.");
        }
        "actions" => s.screen = Screen::Actions,
        "export" => {
            s.screen = Screen::Export;
            s.export.status = "Fichier enregistré : dans Téléchargements.".into();
        }
        "share" | "people" => {
            s.screen = Screen::Share;
            s.share.tab = if name == "share" { ShareTab::Links } else { ShareTab::People };
            s.share.permission = "comment".into();
            s.share.shares = vec![
                Share { id: "s1".into(), token: "Zk3pQ8xW1aBc".into(), permission: "view".into(), ..Share::default() },
                Share { id: "s2".into(), token: "Mn7vR2tY5uLd".into(), permission: "edit".into(), ..Share::default() },
            ];
            s.share.access = Access {
                owner: Some(Person { id: "u".into(), ..person("u", "Camille Martin", "camille@kubuno.com", None) }),
                collaborators: vec![person("m", "Marc Dupont", "marc@kubuno.com", Some("edit")), person("l", "Léa Bernard", "lea@kubuno.com", Some("view"))],
            };
            s.share.results = vec![person("n", "Nadia Benali", "nadia@kubuno.com", None)];
            s.share.status = "Lien créé.".into();
            input_set_value("people_field", "nad");
        }
        "confirm" => {
            s.screen = Screen::Confirm;
            s.confirm = Confirm::Trash;
        }
        "conflict" => {
            s.screen = Screen::Confirm;
            s.confirm = Confirm::Conflict;
        }
        "account" => s.screen = Screen::Account,
        _ => {}
    }
    let _ = Dialog::Rename;
    set_data(build_scope(&s));
}
