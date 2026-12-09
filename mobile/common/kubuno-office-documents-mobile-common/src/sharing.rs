//! Exporting and sharing a document: the export sheet (Word / OpenDocument files, saved or sent, or written back over the
//! file the document was imported from) and the sharing sheet (public links and the people the document is shared with).
//!
//! Files go through the platform services (`kubuno_mobile_platform::export`: save to the phone, the system share sheet);
//! a link is copied with the clipboard service or sent through the share sheet.

use kubuno_mobile_platform::export::{self, SavedTo};
use kubuno_mobile_platform::clipboard;
use kubuno_mobile_render::{input_set_value, input_value, Scope, TapEvent};

use crate::format::file_name;
use crate::net::{self, Access, Person, Share};
use crate::{call, flag, onoff, publish, Screen, State, STATE};

const DOCX_MIME: &str = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const ODT_MIME: &str = "application/vnd.oasis.opendocument.text";

/// The people field of the sharing sheet.
const PEOPLE_FIELD: &str = "people_field";

/// What the export sheet shows.
pub(crate) struct ExportState {
    pub status: String,
    pub busy: bool,
}

impl ExportState {
    pub(crate) const fn new() -> Self {
        ExportState { status: String::new(), busy: false }
    }
}

/// The tab of the sharing sheet.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum ShareTab {
    Links,
    People,
}

/// What the sharing sheet shows.
pub(crate) struct ShareState {
    pub tab: ShareTab,
    /// The permission a new link or a new person gets (`view`, `comment`, `edit`).
    pub permission: String,
    pub shares: Vec<Share>,
    pub access: Access,
    pub results: Vec<Person>,
    pub status: String,
    pub loading: bool,
    /// Bumped on every open, so a late answer for a closed sheet is ignored.
    pub gen: u64,
}

impl ShareState {
    pub(crate) const fn new() -> Self {
        ShareState {
            tab: ShareTab::Links,
            permission: String::new(),
            shares: Vec::new(),
            access: Access { owner: None, collaborators: Vec::new() },
            results: Vec::new(),
            status: String::new(),
            loading: false,
            gen: 0,
        }
    }
}

fn permission_label(permission: &str) -> &'static str {
    match permission {
        "edit" => "Modification",
        "comment" => "Commentaire",
        _ => "Lecture",
    }
}

fn server_url(s: &State) -> String {
    s.session.as_ref().map(|x| x.account.server.clone()).unwrap_or_default()
}

fn my_id(s: &State) -> String {
    s.session.as_ref().map(|x| x.account.user_id.clone()).unwrap_or_default()
}

/// The data of the export and sharing sheets.
pub(crate) fn extend(scope: Scope, s: &State) -> Scope {
    let t = s.target.as_ref();
    let title = t.map(|t| t.title.clone()).unwrap_or_default();
    let server = server_url(s);
    let me = my_id(s);
    let i_own = s.share.access.owner.as_ref().is_some_and(|o| o.id == me);
    let links: Vec<Scope> = s
        .share
        .shares
        .iter()
        .map(|l| Scope::new().set("url", net::share_url(&server, &l.token)).set("perm", permission_label(&l.permission)))
        .collect();
    let mut people: Vec<Scope> = Vec::new();
    if let Some(o) = &s.share.access.owner {
        people.push(
            Scope::new()
                .set("name", if o.id == me { format!("{} (vous)", o.label()) } else { o.label() })
                .set("email", o.email.clone())
                .set("role", "Propriétaire")
                .set("can_remove", ""),
        );
    }
    for c in &s.share.access.collaborators {
        people.push(
            Scope::new()
                .set("name", c.label())
                .set("email", c.email.clone())
                .set("role", permission_label(c.permission.as_deref().unwrap_or("view")))
                .set("can_remove", flag(i_own || c.id == me)),
        );
    }
    let results: Vec<Scope> = s.share.results.iter().map(|p| Scope::new().set("name", p.label()).set("email", p.email.clone())).collect();
    let perm = if s.share.permission.is_empty() { "view" } else { s.share.permission.as_str() };
    let mut scope = scope
        .set("sh_title", title.clone())
        .set("sh_loading", flag(s.share.loading))
        .set("has_links", flag(!s.share.shares.is_empty()))
        .set("no_links", flag(!s.share.loading && s.share.shares.is_empty()))
        .set("has_results", flag(!s.share.results.is_empty()))
        .set("has_sh_status", flag(!s.share.status.is_empty()))
        .set("sh_status", s.share.status.clone())
        .list("links", links)
        .list("people", people)
        .list("results", results)
        .set("x_title", title)
        .set("x_source", flag(t.is_some_and(|t| t.can_save_to_source)))
        .set("x_busy", flag(s.export.busy))
        .set("has_x_status", flag(!s.export.status.is_empty()))
        .set("x_status", s.export.status.clone());
    scope = onoff(scope, "sh_links", s.share.tab == ShareTab::Links);
    scope = onoff(scope, "sh_people", s.share.tab == ShareTab::People);
    scope = onoff(scope, "p_view", perm == "view");
    scope = onoff(scope, "p_comment", perm == "comment");
    onoff(scope, "p_edit", perm == "edit")
}

/// Handle the events of the export and sharing sheets. Returns whether it was one of theirs.
pub(crate) fn on_event(ev: &TapEvent) -> bool {
    match ev.handler.as_str() {
        "sheet_export" => open_export(),
        "sheet_share" => open_share(),
        "export_docx" => export_file("docx", false),
        "export_odt" => export_file("odt", false),
        "send_docx" => export_file("docx", true),
        "send_odt" => export_file("odt", true),
        "save_source" => save_source(),
        "share_links" => set_tab(ShareTab::Links),
        "share_people" => set_tab(ShareTab::People),
        "perm_view" => set_permission("view"),
        "perm_comment" => set_permission("comment"),
        "perm_edit" => set_permission("edit"),
        "create_link" => create_link(),
        "copy_link" => copy_link(ev.item),
        "send_link" => send_link(ev.item),
        "revoke_link" => revoke_link(ev.item),
        "people_search" => people_search(),
        "add_person" => add_person(ev.item),
        "remove_person" => remove_person(ev.item),
        _ => return false,
    }
    true
}

fn target_id() -> Option<String> {
    STATE.with(|s| s.borrow().target.as_ref().map(|t| t.id.clone()))
}

// ── Export ───────────────────────────────────────────────────────────────────────────────────────────────────────

fn open_export() {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.export = ExportState::new();
        s.screen = Screen::Export;
    });
    publish();
}

fn set_export_status(text: &str, busy: bool) {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.export.status = text.to_string();
        s.export.busy = busy;
    });
    publish();
}

/// Download the document as `format` and hand it to the phone: saved to its storage, or the system share sheet.
fn export_file(format: &'static str, send: bool) {
    let Some(t) = STATE.with(|s| s.borrow().target.clone()) else { return };
    if STATE.with(|s| s.borrow().export.busy) {
        return;
    }
    set_export_status("Préparation du fichier…", true);
    let mime = if format == "docx" { DOCX_MIME } else { ODT_MIME };
    let name = file_name(&t.title, format);
    let id = t.id;
    call(
        move |api| async move { net::export(&api, &id, format).await },
        move |result| {
            let line = match result {
                Err(e) => {
                    log::warn!("KUBUNO: export failed: {e}");
                    "Export impossible. Réessayez.".to_string()
                }
                Ok(bytes) if send => match export::share_file(&name, mime, &bytes) {
                    Ok(()) => "Choisissez où envoyer le fichier.".to_string(),
                    Err(e) => {
                        log::warn!("KUBUNO: share file: {e}");
                        "Impossible d'ouvrir le partage du téléphone.".to_string()
                    }
                },
                Ok(bytes) => match export::save_file(&name, mime, &bytes) {
                    Ok(SavedTo::ChosenByUser) => "Fichier enregistré à l'emplacement choisi.".to_string(),
                    Ok(saved) => format!("Fichier enregistré : {}.", export::describe(&saved)),
                    Err(e) => {
                        log::warn!("KUBUNO: save file: {e}");
                        "Enregistrement impossible sur ce téléphone.".to_string()
                    }
                },
            };
            set_export_status(&line, false);
        },
    );
}

/// Write the document back over the file it was imported from.
fn save_source() {
    let Some(id) = target_id() else { return };
    if STATE.with(|s| s.borrow().export.busy) {
        return;
    }
    set_export_status("Enregistrement dans le fichier d'origine…", true);
    call(
        move |api| async move { net::save_to_source(&api, &id).await },
        |result| {
            let line = match result {
                Ok(format) if !format.is_empty() => format!("Fichier d'origine mis à jour ({}).", format.to_ascii_uppercase()),
                Ok(_) => "Fichier d'origine mis à jour.".to_string(),
                Err(e) => {
                    log::warn!("KUBUNO: save to source failed: {e}");
                    "Mise à jour du fichier d'origine impossible (format non pris en charge ?).".to_string()
                }
            };
            set_export_status(&line, false);
        },
    );
}

// ── Sharing ──────────────────────────────────────────────────────────────────────────────────────────────────────

fn open_share() {
    let Some(id) = target_id() else { return };
    let gen = STATE.with(|s| {
        let mut s = s.borrow_mut();
        let gen = s.share.gen.wrapping_add(1);
        s.share = ShareState { gen, permission: "view".into(), loading: true, ..ShareState::new() };
        s.screen = Screen::Share;
        gen
    });
    input_set_value(PEOPLE_FIELD, "");
    publish();
    call(
        move |api| async move {
            let shares = net::list_shares(&api, &id).await?;
            let access = net::list_access(&api, &id).await?;
            Ok((shares, access))
        },
        move |result| {
            if STATE.with(|s| s.borrow().share.gen) != gen {
                return;
            }
            STATE.with(|s| {
                let mut s = s.borrow_mut();
                s.share.loading = false;
                match result {
                    Ok((shares, access)) => {
                        s.share.shares = shares;
                        s.share.access = access;
                    }
                    Err(e) => {
                        log::warn!("KUBUNO: sharing failed: {e}");
                        s.share.status = "Impossible de charger le partage de ce document.".into();
                    }
                }
            });
            publish();
        },
    );
}

fn set_share_status(text: &str) {
    STATE.with(|s| s.borrow_mut().share.status = text.to_string());
    publish();
}

fn set_tab(tab: ShareTab) {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.share.tab = tab;
        s.share.status.clear();
    });
    publish();
}

fn set_permission(permission: &str) {
    STATE.with(|s| s.borrow_mut().share.permission = permission.to_string());
    publish();
}

fn permission() -> String {
    STATE.with(|s| {
        let p = s.borrow().share.permission.clone();
        if p.is_empty() {
            "view".into()
        } else {
            p
        }
    })
}

fn create_link() {
    let Some(id) = target_id() else { return };
    let perm = permission();
    set_share_status("Création du lien…");
    call(
        move |api| async move { net::create_share(&api, &id, &perm).await },
        |result| match result {
            Ok(share) => {
                STATE.with(|s| {
                    let mut s = s.borrow_mut();
                    s.share.shares.insert(0, share);
                    s.share.status = "Lien créé.".into();
                });
                publish();
            }
            Err(e) => {
                log::warn!("KUBUNO: create link failed: {e}");
                // A 403 means the instance forbids public links.
                let line = if e.status() == Some(403) { "Les liens publics sont désactivés sur ce serveur." } else { "Création du lien impossible." };
                set_share_status(line);
            }
        },
    );
}

fn link_url(item: Option<usize>) -> Option<String> {
    STATE.with(|s| {
        let s = s.borrow();
        let l = s.share.shares.get(item?)?;
        Some(net::share_url(&server_url(&s), &l.token))
    })
}

fn copy_link(item: Option<usize>) {
    let Some(url) = link_url(item) else { return };
    match clipboard::set_clipboard_text(&url) {
        Ok(()) => set_share_status("Lien copié."),
        Err(e) => {
            log::warn!("KUBUNO: clipboard: {e}");
            set_share_status("Copie impossible sur ce téléphone.");
        }
    }
}

fn send_link(item: Option<usize>) {
    let Some(url) = link_url(item) else { return };
    if let Err(e) = export::share_text(&url) {
        log::warn!("KUBUNO: share link: {e}");
        set_share_status("Impossible d'ouvrir le partage du téléphone.");
    }
}

fn revoke_link(item: Option<usize>) {
    let Some(id) = target_id() else { return };
    let Some(share) = STATE.with(|s| item.and_then(|i| s.borrow().share.shares.get(i).cloned())) else { return };
    call(
        move |api| async move { net::revoke_share(&api, &id, &share.id).await.map(|()| share.id) },
        |result| match result {
            Ok(gone) => {
                STATE.with(|s| {
                    let mut s = s.borrow_mut();
                    s.share.shares.retain(|l| l.id != gone);
                    s.share.status = "Lien révoqué.".into();
                });
                publish();
            }
            Err(e) => {
                log::warn!("KUBUNO: revoke failed: {e}");
                set_share_status("Révocation impossible.");
            }
        },
    );
}

fn people_search() {
    let q = input_value(PEOPLE_FIELD).unwrap_or_default().trim().to_string();
    let gen = STATE.with(|s| s.borrow().share.gen);
    if q.chars().count() < 2 {
        STATE.with(|s| s.borrow_mut().share.results.clear());
        return set_share_status("Saisissez au moins deux caractères.");
    }
    call(
        move |api| async move { net::search_people(&api, &q).await },
        move |result| {
            if STATE.with(|s| s.borrow().share.gen) != gen {
                return;
            }
            STATE.with(|s| {
                let mut s = s.borrow_mut();
                match result {
                    Ok(found) => {
                        let have: Vec<String> = s.share.access.owner.iter().chain(s.share.access.collaborators.iter()).map(|p| p.id.clone()).collect();
                        s.share.results = found.into_iter().filter(|p| !have.contains(&p.id)).collect();
                        s.share.status = if s.share.results.is_empty() { "Aucune personne trouvée.".into() } else { String::new() };
                    }
                    Err(e) => {
                        log::warn!("KUBUNO: people search failed: {e}");
                        s.share.status = "Recherche impossible.".into();
                    }
                }
            });
            publish();
        },
    );
}

fn reload_access(id: String, gen: u64) {
    call(
        move |api| async move { net::list_access(&api, &id).await },
        move |result| {
            if STATE.with(|s| s.borrow().share.gen) != gen {
                return;
            }
            if let Ok(access) = result {
                STATE.with(|s| s.borrow_mut().share.access = access);
                publish();
            }
        },
    );
}

fn add_person(item: Option<usize>) {
    let Some(id) = target_id() else { return };
    let Some(p) = STATE.with(|s| item.and_then(|i| s.borrow().share.results.get(i).cloned())) else { return };
    let perm = permission();
    let gen = STATE.with(|s| s.borrow().share.gen);
    let (reload_id, user) = (id.clone(), p.id.clone());
    call(
        move |api| async move { net::add_collaborator(&api, &id, &p.id, &perm).await },
        move |result| match result {
            Ok(()) => {
                STATE.with(|s| s.borrow_mut().share.results.retain(|r| r.id != user));
                input_set_value(PEOPLE_FIELD, "");
                set_share_status("Accès accordé.");
                reload_access(reload_id, gen);
            }
            Err(e) => {
                log::warn!("KUBUNO: add collaborator failed: {e}");
                set_share_status("Impossible d'ajouter cette personne.");
            }
        },
    );
}

fn remove_person(item: Option<usize>) {
    let Some(id) = target_id() else { return };
    // The people list starts with the owner (when known); the collaborators follow.
    let Some(user) = STATE.with(|s| {
        let s = s.borrow();
        let offset = usize::from(s.share.access.owner.is_some());
        s.share.access.collaborators.get(item?.checked_sub(offset)?).map(|c| c.id.clone())
    }) else {
        return;
    };
    let gen = STATE.with(|s| s.borrow().share.gen);
    let reload_id = id.clone();
    call(
        move |api| async move { net::remove_collaborator(&api, &id, &user).await },
        move |result| match result {
            Ok(()) => {
                set_share_status("Accès retiré.");
                reload_access(reload_id, gen);
            }
            Err(e) => {
                log::warn!("KUBUNO: remove collaborator failed: {e}");
                set_share_status("Impossible de retirer cet accès.");
            }
        },
    );
}

