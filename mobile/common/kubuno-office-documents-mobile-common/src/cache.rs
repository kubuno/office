//! The offline cache: the document lists and the bodies of the documents opened lately, kept on the phone so Documents
//! opens on something when the server cannot be reached.
//!
//! It lives in the app's private cache directory (`kubuno_mobile_platform::storage::AppDir::cache()`), which the OS may
//! empty when space runs short - fine for a cache, the app just fetches again. Layout, one folder per account
//! (`office/<server>.<user>/lists/<key>.json`, `.../docs/<id>.json`). An entry carries a format version; one that cannot
//! be read is ignored. Only the most recent [`KEEP_DOCS`] documents are kept. Signing out clears the account's folder.
//! Reads are small and happen on the UI thread when a screen opens; writes happen on the background runtime.

use kubuno_mobile_account::Session;
use kubuno_mobile_platform::storage::AppDir;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::net::{DocSummary, Document, Opened};

/// The version of the stored format.
const VERSION: u32 = 1;

/// How many opened documents are kept (the least recently opened go first).
pub const KEEP_DOCS: usize = 30;

#[derive(Serialize, Deserialize)]
struct Entry<T> {
    v: u32,
    data: T,
}

#[derive(Serialize, Deserialize)]
struct StoredDoc {
    document: Document,
    content: Value,
}

/// `text` reduced to characters that are safe in a file name (anything else becomes `_`).
fn safe(text: &str) -> String {
    text.chars().map(|c| if c.is_ascii_alphanumeric() || c == '-' { c } else { '_' }).collect()
}

/// The account part of the file names: its server and user.
pub fn account_key(session: &Session) -> String {
    format!("{}.{}", session.account.server.trim_end_matches('/'), session.account.user_id)
}

fn base(account: &str) -> String {
    format!("office/{}", safe(account))
}

fn put<T: Serialize>(dir: &AppDir, rel: &str, data: &T) {
    match serde_json::to_vec(&Entry { v: VERSION, data }) {
        Ok(json) => {
            if let Err(e) = dir.write(rel, &json) {
                log::warn!("KUBUNO: cache write failed: {e}");
            }
        }
        Err(e) => log::warn!("KUBUNO: cache encode failed: {e}"),
    }
}

fn get<T: for<'de> Deserialize<'de>>(dir: &AppDir, rel: &str) -> Option<T> {
    let bytes = dir.read(rel).ok().flatten()?;
    let entry: Entry<T> = serde_json::from_slice(&bytes).ok()?;
    (entry.v == VERSION).then_some(entry.data)
}

/// Remember a listing under `key` (`recents`, `browse-starred`...).
pub fn save_list(dir: &AppDir, account: &str, key: &str, rows: &[DocSummary]) {
    put(dir, &format!("{}/lists/{}.json", base(account), safe(key)), &rows);
}

/// The listing last saved under `key`.
pub fn load_list(dir: &AppDir, account: &str, key: &str) -> Option<Vec<DocSummary>> {
    get(dir, &format!("{}/lists/{}.json", base(account), safe(key)))
}

/// Remember an opened document and drop the oldest ones past [`KEEP_DOCS`].
pub fn save_doc(dir: &AppDir, account: &str, opened: &Opened) {
    let id = safe(&opened.document.id);
    put(dir, &format!("{}/docs/{id}.json", base(account)), &StoredDoc { document: opened.document.clone(), content: opened.content.clone() });
    // The order of opening is kept in a small index, newest first.
    let index_rel = format!("{}/docs/index.json", base(account));
    let mut order: Vec<String> = get(dir, &index_rel).unwrap_or_default();
    order.retain(|x| x != &id);
    order.insert(0, id);
    for old in order.split_off(order.len().min(KEEP_DOCS)) {
        if let Err(e) = dir.remove(&format!("{}/docs/{old}.json", base(account))) {
            log::warn!("KUBUNO: cache evict failed: {e}");
        }
    }
    put(dir, &index_rel, &order);
}

/// The document last saved under `id`.
pub fn load_doc(dir: &AppDir, account: &str, id: &str) -> Option<Opened> {
    let stored: StoredDoc = get(dir, &format!("{}/docs/{}.json", base(account), safe(id)))?;
    Some(Opened { document: stored.document, content: stored.content })
}

/// Forget everything kept for the account (sign-out).
pub fn clear_account(dir: &AppDir, account: &str) {
    let root = base(account);
    for sub in ["lists", "docs"] {
        for name in dir.list(&format!("{root}/{sub}")).unwrap_or_default() {
            if let Err(e) = dir.remove(&format!("{root}/{sub}/{name}")) {
                log::warn!("KUBUNO: cache clear failed: {e}");
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn temp_dir(tag: &str) -> AppDir {
        let root = std::env::temp_dir().join(format!("kubuno-office-cache-{tag}-{}", std::process::id()));
        AppDir::at(root)
    }

    fn opened(id: &str) -> Opened {
        Opened { document: Document { id: id.into(), title: format!("T{id}"), ..Document::default() }, content: json!({ "type": "doc", "content": [] }) }
    }

    #[test]
    fn a_list_and_a_document_round_trip() {
        let dir = temp_dir("rt");
        let rows = vec![DocSummary { id: "a".into(), title: "A".into(), ..DocSummary::default() }];
        save_list(&dir, "srv.u1", "recents", &rows);
        assert_eq!(load_list(&dir, "srv.u1", "recents"), Some(rows));
        assert_eq!(load_list(&dir, "srv.u1", "other"), None);
        save_doc(&dir, "srv.u1", &opened("d1"));
        assert_eq!(load_doc(&dir, "srv.u1", "d1").map(|o| o.document.title), Some("Td1".into()));
        clear_account(&dir, "srv.u1");
        assert_eq!(load_doc(&dir, "srv.u1", "d1"), None);
        let _ = std::fs::remove_dir_all(dir.root());
    }

    #[test]
    fn the_oldest_documents_are_evicted() {
        let dir = temp_dir("evict");
        for i in 0..KEEP_DOCS + 3 {
            save_doc(&dir, "srv.u2", &opened(&format!("d{i}")));
        }
        assert!(load_doc(&dir, "srv.u2", "d0").is_none());
        assert!(load_doc(&dir, "srv.u2", &format!("d{}", KEEP_DOCS + 2)).is_some());
        let _ = std::fs::remove_dir_all(dir.root());
    }
}
