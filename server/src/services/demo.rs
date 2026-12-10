//! Demo mode (`KUBUNO_DEMO_MODE=1`, set by the core on a public demo instance).
//!
//! The office server itself never calls a third party (the script engine's
//! `Http` calls are stubs and webhook triggers are inbound only). The one
//! outbound path is a user font imported from a third-party URL, which the
//! browser would load from that host: it is refused in the demo, while fonts
//! stored in the drive (same-origin paths) stay available.

/// `true` when `url` is not a same-origin path, i.e. it names another host
/// (absolute `http(s)://`, protocol-relative `//host`, or any other scheme).
pub fn is_external_url(url: &str) -> bool {
    let u = url.trim();
    if u.starts_with("//") || u.starts_with('\\') {
        return true;
    }
    // A single leading slash is a path on this origin (`/api/v1/drive/...`).
    if u.starts_with('/') {
        return false;
    }
    // Anything else (`https://`, `data:`, `javascript:`, bare host) is not a
    // local path.
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn third_party_urls_are_external() {
        for u in [
            "https://fonts.googleapis.com/css2?family=Roboto",
            "http://example.com/a.woff2",
            "//cdn.example.com/a.css",
            "data:text/css,x",
            "fonts.example.org/a.css",
            "\\\\host\\share",
        ] {
            assert!(is_external_url(u), "{u} should be external");
        }
    }

    #[test]
    fn same_origin_paths_are_local() {
        for u in ["/api/v1/drive/abc/download", "  /api/v1/files/x  "] {
            assert!(!is_external_url(u), "{u} should be local");
        }
    }
}
