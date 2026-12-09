//! Kubuno Documents for mobile - the app, portable (no OS, no window system).
//!
//! The app is a set of `.kbview` screens (`views/`, edited in Visual Studio like every Kubuno view) rendered by the
//! shared Kubuno mobile renderer (`kubuno-mobile-render`, core repository). The account comes from the core: the shared
//! sign-in screens (`kubuno-mobile-signin`) and the session (`kubuno-mobile-account`). The Android and iOS entry points
//! (`../android`, `../ios`) hand [`APP`] to the shell of their OS.
//!
//! This module is the view-model: it holds the app state on the UI thread, runs the real Office server calls off it
//! ([`net`]) and publishes the state to the data-bound screens. The pieces:
//!
//! - this file: the state, sign-in and sign-out, the document list (Recents / Browse / Templates, filters, sort,
//!   search), the offline fallback, and the document actions (rename, star, duplicate, trash, restore, delete, create,
//!   import);
//! - [`reader`]: opening a document and showing its body, the editing session (join, per-block edits, save with the
//!   conflict arbitration, leave) and the images a document shows;
//! - [`sharing`]: the export sheet (Word / OpenDocument, save or send), the sharing sheet (public links and people) and
//!   the "save to the original file" action;
//! - [`pm`]: the document body (ProseMirror JSON) as blocks to show, and the edits to write back.
// Clippy on the Android target wrongly reports the (already `const`) thread-local initializers as non-const.
#![allow(clippy::missing_const_for_thread_local)]

mod cache;
mod format;
mod net;
mod pm;
mod reader;
mod sharing;
#[cfg(test)]
mod testing;
#[cfg(test)]
mod flow_tests;
#[cfg(feature = "preview")]
pub mod preview;

use std::cell::RefCell;
use std::future::Future;

use kubuno_mobile_account::{platform_store, spawn, ApiClient, ApiError, ErrorClass, Session};
use kubuno_mobile_platform::picker::{self, PickKind, PickRequest};
use kubuno_mobile_platform::storage::AppDir;
use kubuno_mobile_render::{input_clear, input_focus, input_set_value, input_value, post_ui, set_data, App, Scope, TapEvent};

use format::{date_text, sort_docs, source_label, words_text, SortField};
use net::{DocSummary, ListQuery, Template};

/// The `doclist.kbview` screen: the home list.
pub const DOCLIST: &str = include_str!("views/doclist.kbview");
/// The `actions.kbview` screen: a document's action sheet.
pub const ACTIONS: &str = include_str!("views/actions.kbview");
/// The `doceditor.kbview` screen: the editor.
pub const DOCEDITOR: &str = include_str!("views/doceditor.kbview");
/// The `docreader.kbview` screen: the reader.
pub const DOCREADER: &str = include_str!("views/docreader.kbview");
/// The `export.kbview` screen: the export sheet.
pub const EXPORT: &str = include_str!("views/export.kbview");
/// The `share.kbview` screen: the sharing sheet.
pub const SHARE: &str = include_str!("views/share.kbview");
/// The `blockedit.kbview` screen: editing one block of the body.
pub const BLOCKEDIT: &str = include_str!("views/blockedit.kbview");
/// The `name_dialog.kbview` screen: naming (or renaming) a document.
pub const NAME_DIALOG: &str = include_str!("views/name_dialog.kbview");
/// The `confirm_dialog.kbview` screen: confirming a destructive action, or settling a save conflict.
pub const CONFIRM_DIALOG: &str = include_str!("views/confirm_dialog.kbview");
/// The `account.kbview` screen: the signed-in account and sign-out.
pub const ACCOUNT: &str = include_str!("views/account.kbview");

/// Where each screen sits in [`VIEWS`].
const IDX_LIST: usize = 0;
const IDX_ACTIONS: usize = 1;
const IDX_EDITOR: usize = 2;
const IDX_READER: usize = 3;
const IDX_EXPORT: usize = 4;
const IDX_SHARE: usize = 5;
const IDX_BLOCKEDIT: usize = 6;
const IDX_NAME: usize = 7;
const IDX_CONFIRM: usize = 8;
const IDX_ACCOUNT: usize = 9;
/// Where the shared sign-in screens start in [`VIEWS`].
const SIGNIN_FIRST: usize = 10;

/// Every screen: the app's own, then the shared sign-in screens of the core.
pub const VIEWS: &[&str] = &[
    DOCLIST,
    ACTIONS,
    DOCEDITOR,
    DOCREADER,
    EXPORT,
    SHARE,
    BLOCKEDIT,
    NAME_DIALOG,
    CONFIRM_DIALOG,
    ACCOUNT,
    kubuno_mobile_signin::SERVER,
    kubuno_mobile_signin::LOGIN,
    kubuno_mobile_signin::TOTP,
];

/// Which full-screen view is shown.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum Screen {
    SignIn,
    List,
    Reader,
    Editor,
    BlockEdit,
    Actions,
    Export,
    Share,
    Name,
    Confirm,
    Account,
}

/// The tab of the home list.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum Tab {
    Recents,
    Browse,
    Templates,
}

/// The filter chips of the Browse tab.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum Filter {
    All,
    Starred,
    Shared,
    Trash,
}

impl Filter {
    fn key(self) -> &'static str {
        match self {
            Filter::All => "all",
            Filter::Starred => "starred",
            Filter::Shared => "shared",
            Filter::Trash => "trash",
        }
    }
}

/// What the name dialog asks for.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum Dialog {
    Rename,
    NewDoc,
}

/// What the confirmation screen is about.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum Confirm {
    Trash,
    Delete,
    /// A save lost the race with someone else's write: keep mine or take theirs.
    Conflict,
    /// Leaving the editor with unsaved changes.
    Discard,
}

/// A document picked from a list (or the open one): what the sheets, the rename and the confirmations are about.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Target {
    pub id: String,
    pub title: String,
    pub starred: bool,
    pub trashed: bool,
    pub can_save_to_source: bool,
}

/// The app state, on the UI thread (the shell runs `setup`, the events and the rendering on one thread).
pub(crate) struct State {
    pub screen: Screen,
    /// The screen the sheets, dialogs and confirmations go back to.
    pub back: Screen,
    pub session: Option<Session>,
    pub account_key: String,
    pub account_label: String,
    pub account_email: String,
    pub account_username: String,
    pub account_server: String,

    pub tab: Tab,
    pub filter: Filter,
    pub sort: SortField,
    pub docs: Vec<DocSummary>,
    pub templates: Vec<Template>,
    /// The loading / empty / error line of the list.
    pub status: String,
    /// A transient message under the top bar ("Document créé").
    pub note: String,
    /// The list on screen comes from the offline cache.
    pub offline: bool,
    /// Bumped on every list load, so a late answer for a superseded load is ignored.
    pub gen: u64,
    pub search_open: bool,
    pub query: String,

    pub target: Option<Target>,
    pub dialog: Dialog,
    pub dialog_error: String,
    pub confirm: Confirm,

    pub open: Option<reader::OpenDoc>,
    /// Bumped on every open or close of a document, so a late answer for a closed document is ignored.
    pub open_gen: u64,
    pub share: sharing::ShareState,
    pub export: sharing::ExportState,
}

impl State {
    pub(crate) const fn new() -> Self {
        State {
            screen: Screen::SignIn,
            back: Screen::List,
            session: None,
            account_key: String::new(),
            account_label: String::new(),
            account_email: String::new(),
            account_username: String::new(),
            account_server: String::new(),
            tab: Tab::Recents,
            filter: Filter::All,
            sort: SortField::Recent,
            docs: Vec::new(),
            templates: Vec::new(),
            status: String::new(),
            note: String::new(),
            offline: false,
            gen: 0,
            search_open: false,
            query: String::new(),
            target: None,
            dialog: Dialog::Rename,
            dialog_error: String::new(),
            confirm: Confirm::Trash,
            open: None,
            open_gen: 0,
            share: sharing::ShareState::new(),
            export: sharing::ExportState::new(),
        }
    }
}

thread_local! {
    pub(crate) static STATE: RefCell<State> = const { RefCell::new(State::new()) };
}

pub(crate) fn screen() -> Screen {
    STATE.with(|s| s.borrow().screen)
}

/// The authenticated API client of the current session, if signed in (cheap to clone, `Send`).
pub(crate) fn api() -> Option<ApiClient> {
    STATE.with(|s| s.borrow().session.as_ref().map(|x| x.api.clone()))
}

/// The account part of the cache file names, empty when signed out.
pub(crate) fn account_key() -> String {
    STATE.with(|s| s.borrow().account_key.clone())
}

/// Whether a transport error means the session is over: the user must sign in again.
fn session_expired(e: &ApiError) -> bool {
    e.class() == ErrorClass::SessionExpired
}

/// Run a server call off the UI thread, then `done` with its result back on it. An expired session sends the user to the
/// sign-in instead of calling `done`.
pub(crate) fn call<T, Fut>(work: impl FnOnce(ApiClient) -> Fut + Send + 'static, done: impl FnOnce(Result<T, ApiError>) + Send + 'static)
where
    Fut: Future<Output = Result<T, ApiError>> + Send + 'static,
    T: Send + 'static,
{
    let Some(api) = api() else { return };
    spawn(async move {
        let result = work(api).await;
        post_ui(move || match result {
            Err(e) if session_expired(&e) => begin_sign_in(),
            other => done(other),
        });
    });
}

// ── What the screens bind to ──────────────────────────────────────────────────────────────────────────────────────

/// The text of a boolean a view tests with `Visible="{Bind …}"`: `1` when on, empty when off.
pub(crate) fn flag(on: bool) -> &'static str {
    if on {
        "1"
    } else {
        ""
    }
}

/// Set `key` and `key_off` (the opposite), so a view shows one look when on and another when off.
pub(crate) fn onoff(scope: Scope, key: &str, on: bool) -> Scope {
    scope.set(key.to_string(), flag(on)).set(format!("{key}_off"), flag(!on))
}

/// The one or two letters an avatar shows (first letter of the first two words).
fn initials(name: &str) -> String {
    let letters: String = name
        .split(|c: char| c.is_whitespace() || c == '@' || c == '.')
        .filter(|p| !p.is_empty())
        .take(2)
        .filter_map(|p| p.chars().next())
        .flat_map(char::to_uppercase)
        .collect();
    if letters.is_empty() {
        "?".to_string()
    } else {
        letters
    }
}

/// The scope of a document row: its meta line and the flags of its look.
fn doc_scope(d: &DocSummary) -> Scope {
    let date = date_text(&d.updated_at);
    let words = words_text(d.word_count);
    let meta = if date.is_empty() { words } else { format!("{date} · {words}") };
    let badge = source_label(d.source_format.as_deref());
    Scope::new()
        .set("title", if d.title.is_empty() { "Sans titre".to_string() } else { d.title.clone() })
        .set("meta", meta)
        .set("has_badge", flag(!badge.is_empty()))
        .set("badge", badge)
        .set("is_starred", flag(d.is_starred))
        .set("is_trashed", flag(d.is_trashed))
        .set("is_live", flag(!d.is_trashed))
}

fn template_scope(t: &Template) -> Scope {
    let desc = t.description.clone().unwrap_or_default();
    Scope::new().set("name", t.name.clone()).set("has_desc", flag(!desc.is_empty())).set("desc", desc)
}

/// The data the screens bind to, built from the state (pure, so it is unit-tested).
pub(crate) fn build_scope(s: &State) -> Scope {
    let handle = match (s.account_username.is_empty(), s.account_server.is_empty()) {
        (false, false) => format!("@{} · {}", s.account_username, s.account_server),
        (false, true) => format!("@{}", s.account_username),
        _ => s.account_server.clone(),
    };
    let searching = s.search_open;
    let mut scope = Scope::new()
        .set("avatar_initials", initials(&s.account_label))
        .set("tab_recents", flag(s.tab == Tab::Recents))
        .set("tab_browse", flag(s.tab == Tab::Browse))
        .set("tab_templates", flag(s.tab == Tab::Templates))
        .set("tab_recents_off", flag(s.tab != Tab::Recents))
        .set("tab_browse_off", flag(s.tab != Tab::Browse))
        .set("tab_templates_off", flag(s.tab != Tab::Templates))
        .set("show_docs", flag(s.tab != Tab::Templates))
        .set("show_templates", flag(s.tab == Tab::Templates))
        .set("show_filters", flag(s.tab == Tab::Browse))
        .set("sort_label", s.sort.label())
        .set("search_open", flag(searching))
        .set("search_closed", flag(!searching))
        .set("has_status", flag(!s.status.is_empty()))
        .set("status", s.status.clone())
        .set("has_note", flag(!s.note.is_empty()))
        .set("note", s.note.clone())
        .set("has_offline", flag(s.offline))
        .set("offline_text", "Hors connexion : copie enregistrée sur ce téléphone. Touchez pour réessayer.")
        .list("docs", s.docs.iter().map(doc_scope).collect())
        .list("templates", s.templates.iter().map(template_scope).collect())
        .set("account_name", s.account_label.clone())
        .set("account_initials", initials(&s.account_label))
        .set("account_handle", handle)
        .set("account_email", s.account_email.clone())
        .set("account_server", s.account_server.clone());
    for (key, f) in [("f_all", Filter::All), ("f_starred", Filter::Starred), ("f_shared", Filter::Shared), ("f_trash", Filter::Trash)] {
        scope = onoff(scope, key, s.filter == f);
    }
    scope = sheet_scope(scope, s);
    scope = reader::extend(scope, s);
    sharing::extend(scope, s)
}

/// What the action sheet, the name dialog and the confirmation bind to.
fn sheet_scope(scope: Scope, s: &State) -> Scope {
    let t = s.target.as_ref();
    let title = t.map(|t| t.title.clone()).unwrap_or_default();
    let (dialog_title, rename, create) = match s.dialog {
        Dialog::Rename => ("Renommer le document", true, false),
        Dialog::NewDoc => ("Nouveau document", false, true),
    };
    let (cf_title, cf_message) = match s.confirm {
        Confirm::Trash => ("Mettre à la corbeille ?".to_string(), format!("« {title} » pourra être restauré depuis la corbeille.")),
        Confirm::Delete => ("Supprimer définitivement ?".to_string(), format!("« {title} » sera supprimé pour toujours. Cette action est irréversible.")),
        Confirm::Conflict => (
            "Le document a changé".to_string(),
            "Quelqu'un d'autre a enregistré ce document pendant que vous le modifiiez. Gardez votre version (elle remplace la sienne) ou chargez la version du serveur (vos modifications sont perdues).".to_string(),
        ),
        Confirm::Discard => ("Abandonner les modifications ?".to_string(), "Les modifications non enregistrées seront perdues.".to_string()),
    };
    scope
        .set("sheet_title", title)
        .set("a_live", flag(t.is_some_and(|t| !t.trashed)))
        .set("a_trashed", flag(t.is_some_and(|t| t.trashed)))
        .set("star_label", if t.is_some_and(|t| t.starred) { "Retirer des favoris" } else { "Ajouter aux favoris" })
        .set("dialog_title", dialog_title)
        .set("ok_rename", flag(rename))
        .set("ok_create", flag(create))
        .set("has_dialog_error", flag(!s.dialog_error.is_empty()))
        .set("dialog_error", s.dialog_error.clone())
        .set("cf_title", cf_title)
        .set("cf_message", cf_message)
        .set("ok_trash", flag(s.confirm == Confirm::Trash))
        .set("ok_delete", flag(s.confirm == Confirm::Delete))
        .set("ok_conflict", flag(s.confirm == Confirm::Conflict))
        .set("ok_discard", flag(s.confirm == Confirm::Discard))
        .set("ok_plain", flag(matches!(s.confirm, Confirm::Trash | Confirm::Delete)))
}

/// Publish the app state to the views. While signing in, the shared sign-in publishes its own data instead.
pub(crate) fn publish() {
    if screen() == Screen::SignIn {
        return;
    }
    let scope = STATE.with(|s| build_scope(&s.borrow()));
    set_data(scope);
}

/// The index into [`VIEWS`] the current screen maps to (the shell renders this).
fn view_index() -> usize {
    match screen() {
        Screen::SignIn => SIGNIN_FIRST + kubuno_mobile_signin::view_index(),
        Screen::List => IDX_LIST,
        Screen::Reader => IDX_READER,
        Screen::Editor => IDX_EDITOR,
        Screen::BlockEdit => IDX_BLOCKEDIT,
        Screen::Actions => IDX_ACTIONS,
        Screen::Export => IDX_EXPORT,
        Screen::Share => IDX_SHARE,
        Screen::Name => IDX_NAME,
        Screen::Confirm => IDX_CONFIRM,
        Screen::Account => IDX_ACCOUNT,
    }
}

/// Handle an event of the view on screen. While signing in, the shared sign-in handles it.
fn on_event(ev: &TapEvent) {
    if screen() == Screen::SignIn {
        kubuno_mobile_signin::handle(ev);
        return;
    }
    if reader::on_event(ev) || sharing::on_event(ev) {
        return;
    }
    match ev.handler.as_str() {
        "show_recents" => show_tab(Tab::Recents),
        "show_browse" => show_tab(Tab::Browse),
        "show_templates" => show_tab(Tab::Templates),
        "filter_all" => set_filter(Filter::All),
        "filter_starred" => set_filter(Filter::Starred),
        "filter_shared" => set_filter(Filter::Shared),
        "filter_trash" => set_filter(Filter::Trash),
        "cycle_sort" => cycle_sort(),
        "open_search" => open_search(),
        "close_search" => close_search(),
        "search_submit" => search_submit(),
        "refresh" => load_list(),
        "dismiss_note" => set_note(""),
        "open_doc" => open_from_list(ev.item),
        "doc_menu" => open_sheet_for_row(ev.item),
        "use_template" => use_template(ev.item),
        "new_doc" => start_new_doc(),
        "import_doc" => import_doc(),
        "row_restore" => row_restore(ev.item),
        "row_delete" => row_delete(ev.item),
        "sheet_open" => open_target(),
        "sheet_rename" => start_rename(),
        "sheet_star" => toggle_star(),
        "sheet_duplicate" => duplicate(),
        "sheet_trash" => start_confirm(Confirm::Trash),
        "sheet_restore" => restore_target(),
        "sheet_delete" => start_confirm(Confirm::Delete),
        "dialog_ok" => dialog_ok(),
        "confirm_yes" => confirm_yes(),
        "close_sheet" => close_sheet(),
        "open_account" => set_screen(Screen::Account),
        "close_account" => set_screen(Screen::List),
        "sign_out" => sign_out(),
        _ => {}
    }
}

pub(crate) fn set_screen(next: Screen) {
    STATE.with(|s| s.borrow_mut().screen = next);
    publish();
}

/// Close a sheet, dialog or confirmation: back to the screen it was opened from.
pub(crate) fn close_sheet() {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.screen = s.back;
    });
    publish();
}

/// Load the list on screen again (what the reader asks for after a document was changed or closed).
pub(crate) fn reload_list() {
    load_list();
}

/// "Ouvrir" in the action sheet: open the target document.
fn open_target() {
    if let Some(t) = target() {
        reader::open(t.id, t.title);
    }
}

fn set_note(text: &str) {
    STATE.with(|s| s.borrow_mut().note = text.to_string());
    publish();
}

// ── The list ──────────────────────────────────────────────────────────────────────────────────────────────────────

/// The query the list on screen asks for.
fn current_query(s: &State) -> ListQuery {
    let search = (!s.query.is_empty()).then(|| s.query.clone());
    match s.tab {
        Tab::Recents if search.is_none() => ListQuery { recent: true, ..ListQuery::default() },
        _ => ListQuery {
            search,
            starred: s.filter == Filter::Starred,
            trashed: s.filter == Filter::Trash,
            shared: s.filter == Filter::Shared,
            recent: false,
        },
    }
}

/// The cache key of the list on screen.
fn list_key(s: &State) -> String {
    match s.tab {
        Tab::Recents => "recents".into(),
        _ => format!("browse-{}", s.filter.key()),
    }
}

/// Load the list on screen (or the templates). The loading line shows only while there is nothing to show, so a reload
/// does not blank the list; on a network failure the cached copy of the list stands in.
fn load_list() {
    if STATE.with(|s| s.borrow().tab) == Tab::Templates {
        return load_templates();
    }
    let (query, key, account, gen) = STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.gen = s.gen.wrapping_add(1);
        s.status = if s.docs.is_empty() { "Chargement…".into() } else { String::new() };
        (current_query(&s), list_key(&s), s.account_key.clone(), s.gen)
    });
    publish();
    let cache_key = key.clone();
    let account_for_cache = account.clone();
    call(
        move |api| async move {
            let rows = net::list_documents(&api, &query).await?;
            // Only the plain lists are cached (a search is not).
            if query.search.is_none() {
                cache::save_list(&AppDir::cache(), &account, &key, &rows);
            }
            Ok(rows)
        },
        move |result| finish_list(gen, &account_for_cache, &cache_key, result),
    );
}

fn finish_list(gen: u64, account: &str, key: &str, result: Result<Vec<DocSummary>, ApiError>) {
    if STATE.with(|s| s.borrow().gen) != gen {
        return; // a newer load (or a sign-out) superseded this one
    }
    match result {
        Ok(rows) => STATE.with(|s| {
            let mut s = s.borrow_mut();
            log::info!("KUBUNO: documents loaded: {}", rows.len());
            s.docs = rows;
            s.offline = false;
            let field = s.sort;
            // The Recents tab keeps the server's order (last opened).
            if s.tab != Tab::Recents {
                sort_docs(&mut s.docs, field);
            }
            s.status = if s.docs.is_empty() { empty_text(&s) } else { String::new() };
        }),
        Err(e) => {
            log::warn!("KUBUNO: documents failed: {e}");
            let cached = (STATE.with(|s| s.borrow().query.is_empty())).then(|| cache::load_list(&AppDir::cache(), account, key)).flatten();
            STATE.with(|s| {
                let mut s = s.borrow_mut();
                match cached {
                    Some(rows) => {
                        s.docs = rows;
                        s.offline = true;
                        s.status = String::new();
                    }
                    None => {
                        s.docs.clear();
                        s.status = "Impossible de charger les documents. Touchez pour réessayer.".into();
                    }
                }
            });
        }
    }
    publish();
}

fn empty_text(s: &State) -> String {
    if !s.query.is_empty() {
        return "Aucun document ne correspond à cette recherche.".into();
    }
    match (s.tab, s.filter) {
        (Tab::Browse, Filter::Starred) => "Aucun favori pour le moment.".into(),
        (Tab::Browse, Filter::Shared) => "Aucun document ne vous a été partagé.".into(),
        (Tab::Browse, Filter::Trash) => "La corbeille est vide.".into(),
        _ => "Aucun document. Touchez « Nouveau » pour en créer un.".into(),
    }
}

fn load_templates() {
    let gen = STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.gen = s.gen.wrapping_add(1);
        s.status = if s.templates.is_empty() { "Chargement…".into() } else { String::new() };
        s.gen
    });
    publish();
    call(
        |api| async move { net::list_templates(&api).await },
        move |result| {
            if STATE.with(|s| s.borrow().gen) != gen {
                return;
            }
            STATE.with(|s| {
                let mut s = s.borrow_mut();
                match result {
                    Ok(rows) => {
                        s.status = if rows.is_empty() { "Aucun modèle disponible.".into() } else { String::new() };
                        s.templates = rows;
                    }
                    Err(e) => {
                        log::warn!("KUBUNO: templates failed: {e}");
                        s.status = "Impossible de charger les modèles. Touchez pour réessayer.".into();
                    }
                }
            });
            publish();
        },
    );
}

fn show_tab(tab: Tab) {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.tab = tab;
        s.docs.clear();
        s.status.clear();
        s.offline = false;
        if tab != Tab::Browse {
            s.filter = Filter::All;
        }
    });
    load_list();
}

fn set_filter(filter: Filter) {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.filter = filter;
        s.docs.clear();
        s.offline = false;
    });
    load_list();
}

fn cycle_sort() {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.sort = s.sort.next();
        let field = s.sort;
        if s.tab != Tab::Recents {
            sort_docs(&mut s.docs, field);
        }
    });
    publish();
}

fn open_search() {
    STATE.with(|s| s.borrow_mut().search_open = true);
    input_set_value("search_field", "");
    publish();
    input_focus("search_field");
}

fn close_search() {
    let had_query = STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.search_open = false;
        let had = !s.query.is_empty();
        s.query.clear();
        had
    });
    input_set_value("search_field", "");
    if had_query {
        STATE.with(|s| s.borrow_mut().docs.clear());
        load_list();
    } else {
        publish();
    }
}

fn search_submit() {
    let typed = input_value("search_field").unwrap_or_default().trim().to_string();
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.query = typed;
        // A search looks through every document: it runs on the Browse tab, with no filter.
        if !s.query.is_empty() {
            s.tab = Tab::Browse;
            s.filter = Filter::All;
        }
        s.docs.clear();
    });
    load_list();
}

// ── Row actions ───────────────────────────────────────────────────────────────────────────────────────────────────

fn target_of(d: &DocSummary) -> Target {
    Target {
        id: d.id.clone(),
        title: d.title.clone(),
        starred: d.is_starred,
        trashed: d.is_trashed,
        can_save_to_source: matches!(d.source_format.as_deref(), Some("docx" | "odt")),
    }
}

fn row(item: Option<usize>) -> Option<DocSummary> {
    STATE.with(|s| item.and_then(|i| s.borrow().docs.get(i).cloned()))
}

fn open_from_list(item: Option<usize>) {
    let Some(d) = row(item) else { return };
    if d.is_trashed {
        // A trashed document is not opened: its menu offers to restore it.
        return open_sheet_for_row(item);
    }
    reader::open(d.id, d.title);
}

fn open_sheet_for_row(item: Option<usize>) {
    let Some(d) = row(item) else { return };
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.target = Some(target_of(&d));
        s.back = Screen::List;
        s.screen = Screen::Actions;
    });
    publish();
}

fn row_restore(item: Option<usize>) {
    let Some(d) = row(item) else { return };
    STATE.with(|s| s.borrow_mut().target = Some(target_of(&d)));
    restore_target();
}

fn row_delete(item: Option<usize>) {
    let Some(d) = row(item) else { return };
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.target = Some(target_of(&d));
        s.back = Screen::List;
    });
    start_confirm(Confirm::Delete);
}

fn target() -> Option<Target> {
    STATE.with(|s| s.borrow().target.clone())
}

fn start_confirm(kind: Confirm) {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.confirm = kind;
        s.screen = Screen::Confirm;
    });
    publish();
}

fn confirm_yes() {
    match STATE.with(|s| s.borrow().confirm) {
        Confirm::Trash => trash_target(),
        Confirm::Delete => delete_target(),
        Confirm::Conflict | Confirm::Discard => {}
    }
}

fn start_rename() {
    let Some(t) = target() else { return };
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.dialog = Dialog::Rename;
        s.dialog_error.clear();
        s.screen = Screen::Name;
    });
    input_set_value("dialog_name", &t.title);
    publish();
    input_focus("dialog_name");
}

fn start_new_doc() {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.dialog = Dialog::NewDoc;
        s.dialog_error.clear();
        s.back = Screen::List;
        s.screen = Screen::Name;
    });
    input_set_value("dialog_name", "Sans titre");
    publish();
    input_focus("dialog_name");
}

/// Check a typed title: not empty, not absurdly long.
fn clean_title(typed: &str) -> Result<String, &'static str> {
    let t = typed.trim();
    if t.is_empty() {
        Err("Saisissez un titre.")
    } else if t.chars().count() > 200 {
        Err("Ce titre est trop long (200 caractères au plus).")
    } else {
        Ok(t.to_string())
    }
}

/// Confirm the name dialog: rename the target or create the document.
fn dialog_ok() {
    let typed = input_value("dialog_name").unwrap_or_default();
    let title = match clean_title(&typed) {
        Ok(t) => t,
        Err(why) => {
            STATE.with(|s| s.borrow_mut().dialog_error = why.to_string());
            publish();
            return;
        }
    };
    match STATE.with(|s| s.borrow().dialog) {
        Dialog::Rename => rename_target(title),
        Dialog::NewDoc => create_doc(Some(title), None),
    }
}

fn rename_target(title: String) {
    let Some(t) = target() else { return };
    close_sheet();
    let id = t.id.clone();
    let new_title = title.clone();
    call(
        move |api| async move { net::rename(&api, &id, &title).await },
        move |result| match result {
            Ok(()) => {
                STATE.with(|s| {
                    let mut s = s.borrow_mut();
                    for d in s.docs.iter_mut().filter(|d| d.id == t.id) {
                        d.title = new_title.clone();
                    }
                    if let Some(o) = s.open.as_mut().filter(|o| o.doc.id == t.id) {
                        o.doc.title = new_title.clone();
                    }
                });
                publish();
            }
            Err(e) => fail_note("Renommage impossible.", &e),
        },
    );
}

pub(crate) fn toggle_star() {
    let Some(t) = target() else { return };
    let starred = !t.starred;
    close_sheet();
    let id = t.id.clone();
    call(
        move |api| async move { net::set_starred(&api, &id, starred).await },
        move |result| match result {
            Ok(()) => {
                STATE.with(|s| {
                    let mut s = s.borrow_mut();
                    for d in s.docs.iter_mut().filter(|d| d.id == t.id) {
                        d.is_starred = starred;
                    }
                    if let Some(o) = s.open.as_mut().filter(|o| o.doc.id == t.id) {
                        o.doc.is_starred = starred;
                    }
                    // In the starred list, an un-starred document leaves it.
                    if !starred && s.tab == Tab::Browse && s.filter == Filter::Starred {
                        s.docs.retain(|d| d.id != t.id);
                    }
                });
                publish();
            }
            Err(e) => fail_note("Impossible de modifier les favoris.", &e),
        },
    );
}

fn duplicate() {
    let Some(t) = target() else { return };
    close_sheet();
    call(
        move |api| async move { net::duplicate(&api, &t.id).await },
        |result| match result {
            Ok(_) => {
                set_note("Document dupliqué.");
                load_list();
            }
            Err(e) => fail_note("Duplication impossible.", &e),
        },
    );
}

fn trash_target() {
    let Some(t) = target() else { return };
    let was_open = STATE.with(|s| s.borrow().open.as_ref().is_some_and(|o| o.doc.id == t.id));
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.screen = if was_open { Screen::List } else { s.back };
    });
    if was_open {
        reader::close_silently();
    }
    publish();
    call(
        move |api| async move { net::trash(&api, &t.id).await },
        |result| match result {
            Ok(()) => {
                set_note("Document placé dans la corbeille.");
                load_list();
            }
            Err(e) => fail_note("Impossible de mettre ce document à la corbeille.", &e),
        },
    );
}

fn restore_target() {
    let Some(t) = target() else { return };
    close_sheet();
    call(
        move |api| async move { net::restore(&api, &t.id).await },
        |result| match result {
            Ok(()) => {
                set_note("Document restauré.");
                load_list();
            }
            Err(e) => fail_note("Restauration impossible.", &e),
        },
    );
}

fn delete_target() {
    let Some(t) = target() else { return };
    close_sheet();
    call(
        move |api| async move { net::delete_forever(&api, &t.id).await },
        |result| match result {
            Ok(()) => {
                set_note("Document supprimé définitivement.");
                load_list();
            }
            Err(e) => fail_note("Suppression impossible.", &e),
        },
    );
}

/// Show `what` as the transient note, logging the cause.
pub(crate) fn fail_note(what: &str, e: &ApiError) {
    log::warn!("KUBUNO: {what} {e}");
    set_note(what);
}

/// Create a document (blank or from a template) and open it.
fn create_doc(title: Option<String>, template: Option<String>) {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.screen = Screen::List;
        s.back = Screen::List;
    });
    set_note("Création du document…");
    call(
        move |api| async move { net::create_document(&api, title.as_deref(), template.as_deref()).await },
        |result| match result {
            Ok(opened) => {
                set_note("");
                reader::show_opened(opened);
            }
            Err(e) => fail_note("Création impossible.", &e),
        },
    );
}

fn use_template(item: Option<usize>) {
    let Some(t) = STATE.with(|s| item.and_then(|i| s.borrow().templates.get(i).cloned())) else { return };
    create_doc(Some(t.name.clone()), Some(t.id));
}

/// The document types the import accepts.
fn import_mimes() -> Vec<String> {
    [
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.template",
        "application/vnd.oasis.opendocument.text",
        "application/vnd.oasis.opendocument.text-template",
        "application/msword",
    ]
    .iter()
    .map(|s| (*s).to_string())
    .collect()
}

/// The largest file the import reads into memory.
const IMPORT_MAX_BYTES: u64 = 50 * 1024 * 1024;

/// "Importer": pick a Word / OpenDocument file and add it as a document.
fn import_doc() {
    if !picker::picker_available() {
        return set_note("Le choix de fichiers n'est pas disponible sur cet appareil.");
    }
    picker::pick_files(PickRequest { multiple: false, kind: PickKind::Mime(import_mimes()) }, |result| match result {
        Ok(files) => {
            let Some(file) = files.into_iter().next() else { return };
            let bytes = file.read_all(IMPORT_MAX_BYTES);
            post_ui(move || import_bytes(file.name.clone(), file.mime.clone(), bytes.map_err(|e| e.to_string())));
        }
        Err(kubuno_mobile_platform::PlatformError::Cancelled) => {}
        Err(e) => {
            log::warn!("KUBUNO: file picker: {e}");
            post_ui(|| set_note("Impossible de choisir ce fichier."));
        }
    });
}

fn import_bytes(name: String, mime: String, bytes: Result<Vec<u8>, String>) {
    let bytes = match bytes {
        Ok(b) => b,
        Err(why) => {
            log::warn!("KUBUNO: import read: {why}");
            return set_note("Ce fichier est trop volumineux ou illisible.");
        }
    };
    set_note("Import en cours…");
    call(
        move |api| async move { net::import_document(&api, &name, &mime, &bytes).await },
        |result| match result {
            Ok(opened) => {
                set_note("");
                reader::show_opened(opened);
            }
            Err(e) => fail_note("Import impossible (format non pris en charge ?).", &e),
        },
    );
}

// ── Account ───────────────────────────────────────────────────────────────────────────────────────────────────────

/// Show the shared sign-in screens; the session comes back to [`signed_in`]. Whatever the previous account had on
/// screen is dropped.
pub(crate) fn begin_sign_in() {
    reader::release_images();
    STATE.with(|s| {
        let gen = s.borrow().gen.wrapping_add(1);
        *s.borrow_mut() = State { gen, ..State::new() };
    });
    input_clear();
    kubuno_mobile_signin::start("Kubuno Documents", signed_in);
}

/// A session is open (just signed in, or restored at launch): show the recent documents and load them.
fn signed_in(session: Session) {
    log::info!("KUBUNO: Documents session for {} on {}", session.account.label, session.account.server);
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.account_key = cache::account_key(&session);
        s.account_label = session.account.label.clone();
        s.account_server = session.account.server.split_once("://").map_or(session.account.server.clone(), |(_, h)| h.into());
        s.session = Some(session);
        s.screen = Screen::List;
        s.back = Screen::List;
        s.tab = Tab::Recents;
        s.filter = Filter::All;
        s.docs.clear();
    });
    input_clear();
    load_list();
    refresh_profile();
}

/// Fetch the user's profile through the session (`GET /api/v1/me`): keeps the account name current and proves the
/// session works. An expired session sends the user back to sign in.
fn refresh_profile() {
    let Some(session) = STATE.with(|s| s.borrow().session.clone()) else { return };
    spawn(async move {
        let result = session.me().await;
        post_ui(move || match result {
            Ok(user) => {
                STATE.with(|s| {
                    let mut s = s.borrow_mut();
                    s.account_label = user.label();
                    s.account_email = user.email.clone().unwrap_or_default();
                    s.account_username = user.username.clone().unwrap_or_default();
                });
                publish();
            }
            Err(e) if e.is_session_expired() => {
                log::warn!("KUBUNO: the session has expired: sign in again");
                begin_sign_in();
            }
            Err(e) => log::warn!("KUBUNO: profile not refreshed: {e}"),
        });
    });
}

/// Sign out: close the server session (best effort), forget the account and its offline copies here, back to sign-in.
fn sign_out() {
    let (session, account) = STATE.with(|s| {
        let mut s = s.borrow_mut();
        (s.session.take(), s.account_key.clone())
    });
    cache::clear_account(&AppDir::cache(), &account);
    let Some(session) = session else { return begin_sign_in() };
    spawn(async move {
        let result = session.sign_out(platform_store()).await;
        post_ui(move || {
            if let Err(e) = result {
                log::warn!("KUBUNO: sign-out: {e}");
            }
            begin_sign_in();
        });
    });
}

/// Reopen the last session (or start the sign-in). The shell calls it once, on its UI thread, after installing the OS
/// secret store and before the first frame (through [`APP`]).
pub fn setup() {
    match Session::restore_last(platform_store()) {
        Ok(Some(session)) => signed_in(session),
        Ok(None) => begin_sign_in(),
        Err(e) => {
            log::error!("KUBUNO: cannot restore the session: {e}");
            begin_sign_in();
        }
    }
}

/// The Kubuno Documents app, as the shells run it.
pub const APP: App =
    App { id: "documents", label: "Kubuno Documents", views: VIEWS, setup, on_event: Some(on_event), view_index: Some(view_index) };

#[cfg(test)]
mod tests {
    use super::*;
    use kubuno_mobile_render::render_view;

    #[test]
    fn every_screen_renders() {
        for src in VIEWS {
            assert!(render_view(src, 1080, 2340, None, None).is_some());
        }
    }

    #[test]
    fn the_screen_indexes_point_at_their_views() {
        assert_eq!(VIEWS[IDX_LIST], DOCLIST);
        assert_eq!(VIEWS[IDX_ACTIONS], ACTIONS);
        assert_eq!(VIEWS[IDX_EDITOR], DOCEDITOR);
        assert_eq!(VIEWS[IDX_READER], DOCREADER);
        assert_eq!(VIEWS[IDX_EXPORT], EXPORT);
        assert_eq!(VIEWS[IDX_SHARE], SHARE);
        assert_eq!(VIEWS[IDX_BLOCKEDIT], BLOCKEDIT);
        assert_eq!(VIEWS[IDX_NAME], NAME_DIALOG);
        assert_eq!(VIEWS[IDX_CONFIRM], CONFIRM_DIALOG);
        assert_eq!(VIEWS[IDX_ACCOUNT], ACCOUNT);
        assert_eq!(VIEWS[SIGNIN_FIRST], kubuno_mobile_signin::SERVER);
        assert_eq!(VIEWS.len(), SIGNIN_FIRST + 3);
    }

    #[test]
    fn titles_are_checked() {
        assert_eq!(clean_title("  Plan  "), Ok("Plan".to_string()));
        assert!(clean_title("   ").is_err());
        assert!(clean_title(&"x".repeat(201)).is_err());
    }

    #[test]
    fn the_list_query_follows_the_tab_and_the_filter() {
        let mut s = State::new();
        s.tab = Tab::Recents;
        assert!(current_query(&s).recent);
        s.tab = Tab::Browse;
        s.filter = Filter::Trash;
        let q = current_query(&s);
        assert!(q.trashed && !q.recent);
        s.query = "plan".into();
        assert_eq!(current_query(&s).search.as_deref(), Some("plan"));
        s.tab = Tab::Recents;
        assert!(!current_query(&s).recent, "a search leaves the recents");
    }
}
