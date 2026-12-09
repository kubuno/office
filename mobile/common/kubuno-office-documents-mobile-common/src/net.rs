//! The Office server calls (documents) and the records the screens bind to.
//!
//! Every call goes through the signed-in session's [`ApiClient`] (fresh access token and one retry on 401 are the
//! client's job), to the Office module the core proxies under `/api/v1/office/`. The functions are `async` and free of
//! UI: an event handler runs one on the background runtime ([`kubuno_mobile_account::spawn`]) and posts the result back
//! to the UI thread with the renderer's `post_ui`. Responses are parsed into small records; the parsing and the request
//! builders are unit-tested off-device against a mock server.

use kubuno_mobile_account::{ApiClient, ApiError, ApiRequest};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

/// The Office endpoints, under the server base URL.
const OFFICE: &str = "/api/v1/office";

/// How many documents one listing asks for (the server caps a page at 200).
pub const PAGE_LIMIT: u32 = 200;

/// A document row of a listing.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct DocSummary {
    pub id: String,
    #[serde(default)]
    pub owner_id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub word_count: i64,
    #[serde(default)]
    pub source_format: Option<String>,
    #[serde(default)]
    pub is_starred: bool,
    #[serde(default)]
    pub is_trashed: bool,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

/// A document, as `GET /documents/{id}` and the writes return it (the optimistic-concurrency tags included).
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Document {
    pub id: String,
    #[serde(default)]
    pub owner_id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub word_count: i64,
    #[serde(default)]
    pub is_starred: bool,
    #[serde(default)]
    pub is_trashed: bool,
    /// The format the document was imported from (`docx`, `odt`, `doc`), `None` when it was born here.
    #[serde(default)]
    pub source_format: Option<String>,
    #[serde(default)]
    pub updated_at: String,
    /// The tag a write sends back as `If-Match`.
    #[serde(default)]
    pub etag: Option<String>,
}

impl Document {
    /// Whether the document can be written back over the file it was imported from.
    pub fn can_save_to_source(&self) -> bool {
        matches!(self.source_format.as_deref(), Some("docx" | "odt"))
    }
}

/// A document and its body.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Opened {
    pub document: Document,
    pub content: Value,
}

/// A document template.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Template {
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub category: String,
    #[serde(default)]
    pub is_builtin: bool,
}

/// A public link to a document.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
pub struct Share {
    pub id: String,
    #[serde(default)]
    pub token: String,
    #[serde(default)]
    pub permission: String,
    #[serde(default)]
    pub expires_at: Option<String>,
    #[serde(default)]
    pub revoked_at: Option<String>,
}

/// A person: a user the document can be shared with, or its owner.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
pub struct Person {
    #[serde(default, alias = "user_id")]
    pub id: String,
    #[serde(default)]
    pub display_name: Option<String>,
    #[serde(default)]
    pub email: String,
    /// Only on a collaborator: `view`, `comment` or `edit`.
    #[serde(default)]
    pub permission: Option<String>,
}

impl Person {
    /// What a row shows: the name when the account has one, else the address.
    pub fn label(&self) -> String {
        match self.display_name.as_deref().map(str::trim) {
            Some(n) if !n.is_empty() => n.to_string(),
            _ => self.email.clone(),
        }
    }
}

/// Who can open a document: its owner and its collaborators.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Access {
    pub owner: Option<Person>,
    pub collaborators: Vec<Person>,
}

/// The filter of a listing (what the home tabs and chips ask for).
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct ListQuery {
    pub search: Option<String>,
    pub starred: bool,
    pub trashed: bool,
    pub recent: bool,
    pub shared: bool,
}

/// A fresh key for one logical change: the server replays the first answer of a repeated key instead of applying the
/// change twice.
pub fn new_key() -> String {
    uuid::Uuid::new_v4().to_string()
}

// ── Listing and reading ──────────────────────────────────────────────────────────────────────────────────────────

fn list_request(q: &ListQuery) -> ApiRequest {
    let mut req = ApiRequest::get(format!("{OFFICE}/documents")).query("limit", PAGE_LIMIT);
    if let Some(s) = q.search.as_deref().filter(|s| !s.is_empty()) {
        req = req.query("search", s);
    }
    if q.starred {
        req = req.query("starred", "true");
    }
    if q.trashed {
        req = req.query("trashed", "true");
    }
    if q.recent {
        req = req.query("recent", "true");
    }
    if q.shared {
        req = req.query("shared", "true");
    }
    req
}

/// The documents matching `q`.
pub async fn list_documents(api: &ApiClient, q: &ListQuery) -> Result<Vec<DocSummary>, ApiError> {
    #[derive(Deserialize)]
    struct Out {
        #[serde(default)]
        documents: Vec<DocSummary>,
    }
    let out: Out = api.send(list_request(q)).await?.json()?;
    Ok(out.documents)
}

/// The templates a new document can start from.
pub async fn list_templates(api: &ApiClient) -> Result<Vec<Template>, ApiError> {
    #[derive(Deserialize)]
    struct Out {
        #[serde(default)]
        templates: Vec<Template>,
    }
    let out: Out = api.send(ApiRequest::get(format!("{OFFICE}/documents/templates"))).await?.json()?;
    Ok(out.templates)
}

fn opened_of(value: &Value) -> Result<Opened, ApiError> {
    let document: Document = serde_json::from_value(value.get("document").cloned().unwrap_or(Value::Null))
        .map_err(|e| ApiError::Decode(e.to_string()))?;
    let content = value.get("content_json").cloned().unwrap_or(Value::Null);
    Ok(Opened { document, content })
}

/// A document and its body.
pub async fn get_document(api: &ApiClient, id: &str) -> Result<Opened, ApiError> {
    let resp = api.send(ApiRequest::get(format!("{OFFICE}/documents/{id}"))).await?;
    opened_of(&resp.json_value())
}

// ── Changes ──────────────────────────────────────────────────────────────────────────────────────────────────────

fn create_request(title: Option<&str>, template: Option<&str>) -> ApiRequest {
    ApiRequest::post(format!("{OFFICE}/documents"))
        .json(json!({ "title": title, "template_id": template }))
        .idempotency_key(new_key())
}

/// Create a document (blank, or from a template) and return it with its body.
pub async fn create_document(api: &ApiClient, title: Option<&str>, template: Option<&str>) -> Result<Opened, ApiError> {
    let resp = api.send(create_request(title, template)).await?;
    opened_of(&resp.json_value())
}

fn patch_request(id: &str, body: Value) -> ApiRequest {
    ApiRequest::patch(format!("{OFFICE}/documents/{id}")).json(body)
}

/// Rename a document.
pub async fn rename(api: &ApiClient, id: &str, title: &str) -> Result<(), ApiError> {
    api.send(patch_request(id, json!({ "title": title })).idempotency_key(new_key())).await?;
    Ok(())
}

/// Star or un-star a document.
pub async fn set_starred(api: &ApiClient, id: &str, starred: bool) -> Result<(), ApiError> {
    api.send(patch_request(id, json!({ "is_starred": starred })).idempotency_key(new_key())).await?;
    Ok(())
}

/// The request that writes a body back: `If-Match` carries the tag the edit started from (the server answers 412 when
/// someone else wrote in between), the idempotency key identifies this write so a retry does not write twice.
fn save_request(id: &str, content: &Value, etag: Option<&str>, key: &str) -> ApiRequest {
    let mut req = patch_request(id, json!({ "content_json": content })).idempotency_key(key);
    if let Some(e) = etag {
        req = req.if_match(e);
    }
    req
}

/// Write the body back. A 412 comes back as an error the caller recognises with [`is_conflict`].
pub async fn save_content(api: &ApiClient, id: &str, content: &Value, etag: Option<&str>, key: &str) -> Result<Document, ApiError> {
    let resp = api.send(save_request(id, content, etag, key)).await?;
    Ok(opened_of(&resp.json_value())?.document)
}

/// Whether the error is the server's "someone else wrote in between" answer.
pub fn is_conflict(e: &ApiError) -> bool {
    e.status() == Some(412)
}

/// Put a document in the trash.
pub async fn trash(api: &ApiClient, id: &str) -> Result<(), ApiError> {
    api.send(ApiRequest::post(format!("{OFFICE}/documents/{id}/trash")).idempotency_key(new_key())).await?;
    Ok(())
}

/// Take a document out of the trash.
pub async fn restore(api: &ApiClient, id: &str) -> Result<(), ApiError> {
    api.send(ApiRequest::post(format!("{OFFICE}/documents/{id}/restore")).idempotency_key(new_key())).await?;
    Ok(())
}

/// Delete a trashed document for good (the user confirmed first).
pub async fn delete_forever(api: &ApiClient, id: &str) -> Result<(), ApiError> {
    api.send(ApiRequest::delete(format!("{OFFICE}/documents/{id}/delete"))).await?;
    Ok(())
}

/// Duplicate a document and return the copy.
pub async fn duplicate(api: &ApiClient, id: &str) -> Result<Opened, ApiError> {
    let resp = api.send(ApiRequest::post(format!("{OFFICE}/documents/{id}/duplicate")).idempotency_key(new_key())).await?;
    opened_of(&resp.json_value())
}

// ── Editing session ──────────────────────────────────────────────────────────────────────────────────────────────

/// Join the editing session: the server creates (or refreshes) the draft and returns its body, the one to edit.
pub async fn join_editing(api: &ApiClient, id: &str) -> Result<Value, ApiError> {
    let resp = api.send(ApiRequest::post(format!("{OFFICE}/documents/{id}/editing/join"))).await?;
    Ok(resp.json_value().get("content_json").cloned().unwrap_or(Value::Null))
}

/// Promote the draft onto the main content (what makes a saved edit visible to everyone).
pub async fn save_editing(api: &ApiClient, id: &str) -> Result<(), ApiError> {
    api.send(ApiRequest::post(format!("{OFFICE}/documents/{id}/editing/save"))).await?;
    Ok(())
}

/// Keep the session alive (it goes stale after two minutes without a ping).
pub async fn ping_editing(api: &ApiClient, id: &str) -> Result<(), ApiError> {
    api.send(ApiRequest::post(format!("{OFFICE}/documents/{id}/editing/ping"))).await?;
    Ok(())
}

/// Leave the session (the server drops the draft when the last editor leaves).
pub async fn leave_editing(api: &ApiClient, id: &str) -> Result<(), ApiError> {
    api.send(ApiRequest::delete(format!("{OFFICE}/documents/{id}/editing/leave"))).await?;
    Ok(())
}

// ── Import and export ────────────────────────────────────────────────────────────────────────────────────────────

/// The bytes of the document as a Word (`docx`) or OpenDocument (`odt`) file.
pub async fn export(api: &ApiClient, id: &str, format: &str) -> Result<Vec<u8>, ApiError> {
    let req = ApiRequest::get(format!("{OFFICE}/documents/{id}/export/{format}")).timeout(std::time::Duration::from_secs(120));
    Ok(api.send(req).await?.body)
}

/// Write the document back over the file it was imported from; returns the format written.
pub async fn save_to_source(api: &ApiClient, id: &str) -> Result<String, ApiError> {
    let resp = api.send(ApiRequest::post(format!("{OFFICE}/documents/{id}/save-source"))).await?;
    Ok(resp.json_value().get("format").and_then(Value::as_str).unwrap_or("").to_string())
}

/// A `multipart/form-data` body with one file part named `file` (the server's import contract).
fn multipart_file(boundary: &str, name: &str, mime: &str, bytes: &[u8]) -> Vec<u8> {
    let safe: String = name.chars().filter(|c| !matches!(c, '"' | '\r' | '\n' | '\\')).collect();
    let mut body = Vec::with_capacity(bytes.len() + 256);
    body.extend_from_slice(format!("--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{safe}\"\r\nContent-Type: {mime}\r\n\r\n").as_bytes());
    body.extend_from_slice(bytes);
    body.extend_from_slice(format!("\r\n--{boundary}--\r\n").as_bytes());
    body
}

/// Import a `.docx` / `.dotx` / `.odt` / `.ott` / `.doc` file as a new document.
pub async fn import_document(api: &ApiClient, name: &str, mime: &str, bytes: &[u8]) -> Result<Opened, ApiError> {
    let boundary = format!("kubuno-{}", new_key());
    let body = multipart_file(&boundary, name, mime, bytes);
    let req = ApiRequest::post(format!("{OFFICE}/documents/import"))
        .bytes(body, format!("multipart/form-data; boundary={boundary}"))
        .timeout(std::time::Duration::from_secs(120));
    opened_of(&api.send(req).await?.json_value())
}

/// The bytes of an image a document shows: a server path (`/api/v1/...`) through the session, an absolute link as is.
pub async fn fetch_image(api: &ApiClient, src: &str) -> Result<Vec<u8>, ApiError> {
    let path = match src.find("/api/") {
        Some(i) if src.starts_with("http") || src.starts_with('/') => src[i..].to_string(),
        _ => return Err(ApiError::Decode("unsupported image source".into())),
    };
    Ok(api.send(ApiRequest::get(path)).await?.body)
}

// ── Sharing ──────────────────────────────────────────────────────────────────────────────────────────────────────

/// The public links of a document.
pub async fn list_shares(api: &ApiClient, id: &str) -> Result<Vec<Share>, ApiError> {
    #[derive(Deserialize)]
    struct Out {
        #[serde(default)]
        shares: Vec<Share>,
    }
    let out: Out = api.send(ApiRequest::get(format!("{OFFICE}/documents/{id}/shares"))).await?.json()?;
    Ok(out.shares.into_iter().filter(|s| s.revoked_at.is_none()).collect())
}

/// Create a public link with `permission` (the instance policy may narrow it: read the answer, not the request).
pub async fn create_share(api: &ApiClient, id: &str, permission: &str) -> Result<Share, ApiError> {
    #[derive(Deserialize)]
    struct Out {
        share: Share,
    }
    let req = ApiRequest::post(format!("{OFFICE}/documents/{id}/shares")).json(json!({ "permission": permission })).idempotency_key(new_key());
    let out: Out = api.send(req).await?.json()?;
    Ok(out.share)
}

/// Revoke a public link.
pub async fn revoke_share(api: &ApiClient, id: &str, share: &str) -> Result<(), ApiError> {
    api.send(ApiRequest::delete(format!("{OFFICE}/documents/{id}/shares/{share}"))).await?;
    Ok(())
}

/// The address of a public link on `server`.
pub fn share_url(server: &str, token: &str) -> String {
    format!("{}{OFFICE}/public/{token}", server.trim_end_matches('/'))
}

/// The owner and the collaborators of a document.
pub async fn list_access(api: &ApiClient, id: &str) -> Result<Access, ApiError> {
    #[derive(Deserialize)]
    struct Out {
        #[serde(default)]
        owner: Option<Person>,
        #[serde(default)]
        collaborators: Vec<Person>,
    }
    let out: Out = api.send(ApiRequest::get(format!("{OFFICE}/documents/{id}/collaborators"))).await?.json()?;
    Ok(Access { owner: out.owner, collaborators: out.collaborators })
}

/// The users whose name or address matches `q` (empty `q`: none).
pub async fn search_people(api: &ApiClient, q: &str) -> Result<Vec<Person>, ApiError> {
    #[derive(Deserialize)]
    struct Out {
        #[serde(default)]
        recipients: Vec<Person>,
    }
    let out: Out = api.send(ApiRequest::get(format!("{OFFICE}/recipients")).query("q", q)).await?.json()?;
    Ok(out.recipients)
}

/// Give a user access to a document.
pub async fn add_collaborator(api: &ApiClient, id: &str, user: &str, permission: &str) -> Result<(), ApiError> {
    let req = ApiRequest::post(format!("{OFFICE}/documents/{id}/collaborators")).json(json!({ "user_id": user, "permission": permission }));
    api.send(req).await?;
    Ok(())
}

/// Take a user's access away.
pub async fn remove_collaborator(api: &ApiClient, id: &str, user: &str) -> Result<(), ApiError> {
    api.send(ApiRequest::delete(format!("{OFFICE}/documents/{id}/collaborators/{user}"))).await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_listing_carries_its_filters() {
        let q = ListQuery { starred: true, search: Some("rap".into()), ..ListQuery::default() };
        let req = list_request(&q);
        assert_eq!(req.path, "/api/v1/office/documents");
        assert!(req.query.contains(&("starred".to_string(), "true".to_string())));
        assert!(req.query.contains(&("search".to_string(), "rap".to_string())));
        assert!(!req.query.iter().any(|(k, _)| k == "trashed"));
    }

    #[test]
    fn a_save_is_guarded_and_idempotent() {
        let req = save_request("d1", &json!({ "type": "doc" }), Some("etag-1"), "k1");
        assert_eq!(req.if_match.as_deref(), Some("etag-1"));
        assert_eq!(req.idempotency_key.as_deref(), Some("k1"));
        assert!(save_request("d1", &json!({}), None, "k2").if_match.is_none());
    }

    #[test]
    fn the_import_body_is_multipart() {
        let body = multipart_file("b", "a\"b.docx", "application/octet-stream", b"XYZ");
        let text = String::from_utf8_lossy(&body).to_string();
        assert!(text.starts_with("--b\r\nContent-Disposition: form-data; name=\"file\"; filename=\"ab.docx\""));
        assert!(text.contains("XYZ\r\n--b--\r\n"));
    }

    #[test]
    fn a_share_address_is_built_from_its_token() {
        assert_eq!(share_url("https://x.test/", "tok"), "https://x.test/api/v1/office/public/tok");
    }

    #[test]
    fn people_are_named_by_their_name_or_their_address() {
        let p = Person { display_name: Some(" ".into()), email: "a@b.c".into(), ..Person::default() };
        assert_eq!(p.label(), "a@b.c");
        let p = Person { display_name: Some("Zoé".into()), ..Person::default() };
        assert_eq!(p.label(), "Zoé");
    }
}
