//! Pure presentation helpers: dates, word counts and the sort orders of a document listing.

use crate::net::DocSummary;

const MONTHS: [&str; 12] =
    ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/// The day of an RFC 3339 stamp as `30 juin 2026` (UTC date; an unreadable stamp gives an empty string).
pub fn date_text(stamp: &str) -> String {
    let date = stamp.get(..10).unwrap_or("");
    let mut parts = date.split('-');
    let (Some(y), Some(m), Some(d)) = (parts.next(), parts.next(), parts.next()) else { return String::new() };
    let (Ok(y), Ok(m), Ok(d)) = (y.parse::<u32>(), m.parse::<usize>(), d.parse::<u32>()) else { return String::new() };
    match MONTHS.get(m.wrapping_sub(1)) {
        Some(month) => format!("{d} {month} {y}"),
        None => String::new(),
    }
}

/// A word count in French: `0 mot`, `1 mot`, `1 240 mots` (a narrow no-break space groups the thousands).
pub fn words_text(words: i64) -> String {
    let n = words.max(0);
    let digits = n.to_string();
    let mut grouped = String::new();
    for (i, c) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i).is_multiple_of(3) {
            grouped.push('\u{202F}');
        }
        grouped.push(c);
    }
    if n > 1 {
        format!("{grouped} mots")
    } else {
        format!("{grouped} mot")
    }
}

/// The label of the format a document was imported from (`DOCX`), empty for a document born in Kubuno.
pub fn source_label(format: Option<&str>) -> String {
    format.map(|f| f.trim_start_matches('.').to_ascii_uppercase()).filter(|f| !f.is_empty()).unwrap_or_default()
}

/// How the documents of a listing are ordered.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SortField {
    /// Last modified first.
    Recent,
    /// Title, A to Z.
    Title,
    /// Created last first.
    Created,
}

impl SortField {
    pub fn label(self) -> &'static str {
        match self {
            SortField::Recent => "Dernière modification",
            SortField::Title => "Titre",
            SortField::Created => "Date de création",
        }
    }

    /// The next order, in the cycle a tap on the sort chip walks.
    pub fn next(self) -> SortField {
        match self {
            SortField::Recent => SortField::Title,
            SortField::Title => SortField::Created,
            SortField::Created => SortField::Recent,
        }
    }
}

/// Order `docs` in place.
pub fn sort_docs(docs: &mut [DocSummary], field: SortField) {
    match field {
        SortField::Recent => docs.sort_by(|a, b| b.updated_at.cmp(&a.updated_at)),
        SortField::Title => docs.sort_by_key(|d| d.title.to_lowercase()),
        SortField::Created => docs.sort_by(|a, b| b.created_at.cmp(&a.created_at)),
    }
}

/// A file name for an export: the title with the characters a file system refuses replaced, plus the extension.
pub fn file_name(title: &str, extension: &str) -> String {
    let cleaned: String = title
        .chars()
        .map(|c| if c.is_control() || matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') { '_' } else { c })
        .collect();
    let stem = cleaned.trim().trim_end_matches('.');
    let stem = if stem.is_empty() { "Document" } else { stem };
    let stem: String = stem.chars().take(100).collect();
    format!("{stem}.{extension}")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn doc(title: &str, updated: &str, created: &str) -> DocSummary {
        DocSummary { id: title.into(), title: title.into(), updated_at: updated.into(), created_at: created.into(), ..DocSummary::default() }
    }

    #[test]
    fn dates_and_counts_read_in_french() {
        assert_eq!(date_text("2026-06-30T08:00:00Z"), "30 juin 2026");
        assert_eq!(date_text("nope"), "");
        assert_eq!(words_text(1), "1 mot");
        assert_eq!(words_text(1240), "1\u{202F}240 mots");
        assert_eq!(words_text(0), "0 mot");
        assert_eq!(source_label(Some("docx")), "DOCX");
        assert_eq!(source_label(None), "");
    }

    #[test]
    fn documents_sort_three_ways() {
        let mut docs = vec![doc("b", "2026-01-02", "2026-03-01"), doc("A", "2026-01-03", "2026-01-01"), doc("c", "2026-01-01", "2026-02-01")];
        sort_docs(&mut docs, SortField::Recent);
        assert_eq!(docs[0].title, "A");
        sort_docs(&mut docs, SortField::Title);
        assert_eq!(docs.iter().map(|d| d.title.as_str()).collect::<String>(), "Abc");
        sort_docs(&mut docs, SortField::Created);
        assert_eq!(docs[0].title, "b");
        assert_eq!(SortField::Created.next(), SortField::Recent);
    }

    #[test]
    fn export_names_are_safe() {
        assert_eq!(file_name("Rapport: 2026/Q1", "docx"), "Rapport_ 2026_Q1.docx");
        assert_eq!(file_name("  ", "odt"), "Document.odt");
    }
}
