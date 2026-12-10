//! Metric-compatible stand-ins for the Microsoft document families, off Windows.
//!
//! A document names its fonts the way Windows and Word know them (Arial, Times New Roman, Calibri...). Linux
//! does not ship those families, so the text engine would set the text in its bundled UI font and every line
//! would break differently from Windows. The open fonts below were designed with the same advance widths
//! (Liberation, Croscore, Carlito, Caladea), so when the named family is not installed and its stand-in is,
//! the text is measured and painted with the stand-in and the layout stays the one Windows computes.
//!
//! Only the family name changes, and only for measuring and painting: the stored document keeps naming Arial.

use std::borrow::Cow;
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};

use kubuno_desktop_raster::SystemFontIndex;

/// (family a document names, its metric-compatible stand-ins, best first).
const STAND_INS: &[(&str, &[&str])] = &[
    ("arial", &["Liberation Sans", "Arimo"]),
    ("helvetica", &["Liberation Sans", "Arimo"]),
    ("times new roman", &["Liberation Serif", "Tinos"]),
    ("courier new", &["Liberation Mono", "Cousine"]),
    ("calibri", &["Carlito"]),
    ("cambria", &["Caladea"]),
];

/// The family to measure and paint `family` with: itself when installed (or when it has no stand-in), else its
/// first installed stand-in.
pub fn substitute(family: &str) -> Cow<'_, str> {
    static INDEX: OnceLock<SystemFontIndex> = OnceLock::new();
    static CACHE: OnceLock<Mutex<HashMap<String, Option<&'static str>>>> = OnceLock::new();
    let key = family.trim().to_lowercase();
    let Some((_, stand_ins)) = STAND_INS.iter().find(|(name, _)| *name == key) else { return Cow::Borrowed(family) };
    let cache = CACHE.get_or_init(Default::default);
    let cached = cache.lock().ok().and_then(|c| c.get(&key).copied());
    let chosen = cached.unwrap_or_else(|| {
        let index = INDEX.get_or_init(SystemFontIndex::scan);
        let found = if index.files(&key).is_empty() { stand_ins.iter().copied().find(|s| !index.files(&s.to_lowercase()).is_empty()) } else { None };
        if let Ok(mut c) = cache.lock() {
            c.insert(key.clone(), found);
        }
        found
    });
    match chosen {
        Some(stand_in) => Cow::Borrowed(stand_in),
        None => Cow::Borrowed(family),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_family_without_a_stand_in_is_left_alone() {
        assert_eq!(substitute("Some Unknown Face"), "Some Unknown Face");
    }

    #[test]
    fn a_stand_in_is_only_ever_one_of_the_listed_names() {
        let s = substitute("Arial");
        assert!(s == "Arial" || s == "Liberation Sans" || s == "Arimo", "{s}");
    }
}
