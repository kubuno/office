//! What the views ask of the operating system: `clipboard` (the multi-format clipboard), `ime` (where the IME
//! and the system caret think the caret is), `images` (decoding into portable images, and re-encoding) and the
//! dates. The document body paints through the framework's `Canvas` (`doc::paint`), not through a device of
//! its own. The system's file dialogs are the framework's.
//!
//! Each of these is drawn from the operating system: Win32 on Windows, the framework's platform services
//! (`kubuno_desktop::services`, the system clipboard) and the `image` crate elsewhere (the Linux and macOS
//! Documents).

pub mod clipboard;
pub mod ime;
pub mod images;

/// The handle the clipboard and the IME hang off: the owner window. On Windows it is a real `HWND`;
/// off Windows there is no such handle (the clipboard and IME are no-ops there), so it is the unit type
/// - enough to keep the page canvas's signatures platform-neutral.
#[cfg(windows)]
pub type OwnerWindow = windows::Win32::Foundation::HWND;
#[cfg(not(windows))]
pub type OwnerWindow = ();

// ── Dates: Win32 Globalization on Windows ────────────────────────────────────────────────────────
#[cfg(windows)]
mod dates {
    /// Today's date in the user's short format (`new Date().toLocaleDateString(lang)` on the web): the
    /// `{date}` field of headers and footers.
    pub fn today() -> String {
        use windows::Win32::Globalization::{GetDateFormatEx, DATE_SHORTDATE};
        let mut buf = [0u16; 64];
        // `None` locale = the user's default; `None` date = now.
        let n = unsafe { GetDateFormatEx(windows::core::PCWSTR::null(), DATE_SHORTDATE, None, windows::core::PCWSTR::null(), Some(&mut buf), windows::core::PCWSTR::null()) };
        if n <= 1 {
            return String::new();
        }
        String::from_utf16_lossy(&buf[..(n as usize - 1)])
    }

    /// A date (Unix milliseconds) in the user's short format (`new Date(ts).toLocaleDateString()`).
    pub fn short_date(epoch_ms: u64) -> String {
        use windows::Win32::Foundation::{FILETIME, SYSTEMTIME};
        use windows::Win32::Globalization::{GetDateFormatEx, DATE_SHORTDATE};
        use windows::Win32::System::Time::{FileTimeToSystemTime, SystemTimeToTzSpecificLocalTime};
        // FILETIME: 100 ns ticks since 1601-01-01.
        let ticks = (epoch_ms + 11_644_473_600_000) * 10_000;
        let ft = FILETIME { dwLowDateTime: ticks as u32, dwHighDateTime: (ticks >> 32) as u32 };
        let (mut utc, mut local) = (SYSTEMTIME::default(), SYSTEMTIME::default());
        let mut buf = [0u16; 64];
        let n = unsafe {
            if FileTimeToSystemTime(&ft, &mut utc).is_err() {
                return String::new();
            }
            if SystemTimeToTzSpecificLocalTime(None, &utc, &mut local).is_err() {
                local = utc;
            }
            GetDateFormatEx(windows::core::PCWSTR::null(), DATE_SHORTDATE, Some(&local), windows::core::PCWSTR::null(), Some(&mut buf), windows::core::PCWSTR::null())
        };
        if n <= 1 {
            return String::new();
        }
        String::from_utf16_lossy(&buf[..(n as usize - 1)])
    }

    /// Today in the user's language with the month spelt out (`toLocaleDateString(lang, { day:
    /// 'numeric', month: 'long', year: 'numeric' })`: « 7 octobre 2026 »).
    pub fn today_long() -> String {
        use windows::Win32::Globalization::{GetDateFormatEx, ENUM_DATE_FORMATS_FLAGS};
        let picture: Vec<u16> = "d MMMM yyyy\0".encode_utf16().collect();
        let mut buf = [0u16; 96];
        let n = unsafe { GetDateFormatEx(windows::core::PCWSTR::null(), ENUM_DATE_FORMATS_FLAGS(0), None, windows::core::PCWSTR(picture.as_ptr()), Some(&mut buf), windows::core::PCWSTR::null()) };
        if n <= 1 {
            return super::today();
        }
        String::from_utf16_lossy(&buf[..(n as usize - 1)])
    }

    /// The time now, hours and minutes (`toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })`).
    pub fn time_now() -> String {
        use windows::Win32::Globalization::{GetTimeFormatEx, TIME_NOSECONDS};
        let mut buf = [0u16; 64];
        let n = unsafe { GetTimeFormatEx(windows::core::PCWSTR::null(), TIME_NOSECONDS, None, windows::core::PCWSTR::null(), Some(&mut buf)) };
        if n <= 1 {
            return String::new();
        }
        String::from_utf16_lossy(&buf[..(n as usize - 1)])
    }
}

// ── Dates: the system clock in the local zone, formatted without a locale library (off Windows) ──
#[cfg(not(windows))]
mod dates {
    use std::time::{SystemTime, UNIX_EPOCH};

    /// A civil date and time: (year, month 1-12, day, hour, minute).
    type Civil = (i64, u32, u32, u32, u32);

    /// The civil date and time of `epoch_secs` (Unix seconds) shifted by `offset_secs` east of UTC.
    /// Howard Hinnant's `civil_from_days`, so it is correct for any date without a calendar library.
    pub(super) fn civil(epoch_secs: i64, offset_secs: i64) -> Civil {
        let secs = epoch_secs + offset_secs;
        let days = secs.div_euclid(86_400);
        let rem = secs.rem_euclid(86_400);
        let (hour, minute) = ((rem / 3600) as u32, ((rem % 3600) / 60) as u32);
        // Days since 1970-01-01, shifted so the era starts on a leap cycle.
        let z = days + 719_468;
        let era = z.div_euclid(146_097);
        let doe = z.rem_euclid(146_097);
        let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
        let y = yoe + era * 400;
        let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        let mp = (5 * doy + 2) / 153;
        let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
        let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
        let year = if m <= 2 { y + 1 } else { y };
        (year, m, d, hour, minute)
    }

    /// Seconds east of UTC of the local zone at `epoch_secs` (`localtime_r`); 0 (UTC) when the C library cannot
    /// convert, and on a system without it.
    #[cfg(unix)]
    fn local_offset_secs(epoch_secs: i64) -> i64 {
        let t: libc::time_t = epoch_secs as libc::time_t;
        // SAFETY: `localtime_r` reads `t` by reference and writes only into the zeroed `tm` we own; it is the
        // re-entrant variant, safe to call from any thread.
        unsafe {
            let mut tm: libc::tm = std::mem::zeroed();
            if libc::localtime_r(&t, &mut tm).is_null() {
                return 0;
            }
            tm.tm_gmtoff as i64
        }
    }

    #[cfg(not(unix))]
    fn local_offset_secs(_epoch_secs: i64) -> i64 {
        0
    }

    fn local(epoch_secs: i64) -> Civil {
        civil(epoch_secs, local_offset_secs(epoch_secs))
    }

    fn now_secs() -> i64 {
        SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0)
    }

    const MONTHS_FR: [&str; 12] = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
    const MONTHS_EN: [&str; 12] = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

    /// Whether the UI culture is French (`fr`, `fr-FR`…): its dates read day first with French month names.
    fn french() -> bool {
        kubuno_desktop::resources::culture().to_ascii_lowercase().starts_with("fr")
    }

    /// The short date of a local civil date: `dd/mm/yyyy` in French, `mm/dd/yyyy` otherwise.
    pub(super) fn short(c: Civil, french: bool) -> String {
        let (y, m, d, _, _) = c;
        if french { format!("{d:02}/{m:02}/{y}") } else { format!("{m:02}/{d:02}/{y}") }
    }

    /// The long date: « 7 décembre 2026 » in French, « December 7, 2026 » otherwise.
    pub(super) fn long(c: Civil, french: bool) -> String {
        let (y, m, d, _, _) = c;
        let i = (m as usize).saturating_sub(1).min(11);
        if french { format!("{d} {} {y}", MONTHS_FR[i]) } else { format!("{} {d}, {y}", MONTHS_EN[i]) }
    }

    /// Today's date in the user's short format: the `{date}` field of headers and footers.
    pub fn today() -> String {
        short(local(now_secs()), french())
    }

    /// A date (Unix milliseconds) in the user's short format.
    pub fn short_date(epoch_ms: u64) -> String {
        short(local((epoch_ms / 1000) as i64), french())
    }

    /// Today with the month spelt out.
    pub fn today_long() -> String {
        long(local(now_secs()), french())
    }

    /// The time now, hours and minutes.
    pub fn time_now() -> String {
        let (_, _, _, h, min) = local(now_secs());
        format!("{h:02}:{min:02}")
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn the_civil_date_follows_the_zone_offset() {
            // 2026-12-10T23:30:00Z.
            let t = 1_796_945_400;
            assert_eq!(civil(t, 0), (2026, 12, 10, 23, 30));
            // Paris in winter (UTC+1): already the 11th.
            assert_eq!(civil(t, 3600), (2026, 12, 11, 0, 30));
            // The leap day.
            assert_eq!(civil(1_709_164_800, 0), (2024, 2, 29, 0, 0));
        }

        #[test]
        fn dates_are_spelt_in_the_culture_s_order() {
            let c = (2026, 12, 7, 9, 5);
            assert_eq!(short(c, true), "07/12/2026");
            assert_eq!(short(c, false), "12/07/2026");
            assert_eq!(long(c, true), "7 décembre 2026");
            assert_eq!(long(c, false), "December 7, 2026");
        }
    }
}

pub use dates::{short_date, time_now, today, today_long};
