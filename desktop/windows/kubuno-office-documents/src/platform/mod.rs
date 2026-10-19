//! The platform integration: the overrides of desktop/common's extension points ([`platform`]), and what
//! the views do not touch: `clipboard` (the multi-format clipboard), `ime` (where the IME and the system
//! caret think the caret is) and `images` (decoding into portable images, and re-encoding). The document
//! body paints through the framework's `Canvas` (`doc::paint`), not through a device of its own. The
//! system's file dialogs are the core's.
//!
//! Each of these is drawn from the operating system: Win32 on Windows, portable fallbacks off Windows
//! (where the same crate also builds and runs - the Linux and macOS Documents). The clipboard and the IME
//! are no-ops off Windows for now (the raster/offscreen render does not exercise them); the dates are read
//! from the system clock and formatted without a locale library.

pub mod clipboard;
pub mod ime;
pub mod images;

use kubuno_office_documents_common::platform::{LaunchRules, Platform};

/// The handle the clipboard and the IME hang off: the owner window. On Windows it is a real `HWND`;
/// off Windows there is no such handle (the clipboard and IME are no-ops there), so it is the unit type
/// - enough to keep the page canvas's signatures platform-neutral.
#[cfg(windows)]
pub type OwnerWindow = windows::Win32::Foundation::HWND;
#[cfg(not(windows))]
pub type OwnerWindow = ();

/// The command line: a Debug build under a debugger shows the offline sample header unless `--live` is
/// given (`kubuno_desktop_header_data::sample_requested`).
struct WindowsLaunch;

impl LaunchRules for WindowsLaunch {
    fn sample_requested(&self, args: &[String]) -> bool {
        kubuno_desktop_header_data::sample_requested(args)
    }
}

/// The portable defaults with what the OS overrides.
pub fn platform() -> Platform {
    Platform { name: "windows", launch: Box::new(WindowsLaunch) }
}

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

// ── Dates: the system clock, formatted without a locale library (off Windows) ────────────────────
#[cfg(not(windows))]
mod dates {
    use std::time::{SystemTime, UNIX_EPOCH};

    /// The civil date and time (UTC) of a Unix-millisecond instant: (year, month 1-12, day, hour, minute).
    /// Howard Hinnant's `civil_from_days`, so it is correct for any date without a calendar library.
    fn civil(epoch_ms: u64) -> (i64, u32, u32, u32, u32) {
        let secs = (epoch_ms / 1000) as i64;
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

    fn now_ms() -> u64 {
        SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
    }

    const MONTHS_FR: [&str; 12] = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

    pub fn today() -> String {
        short_date(now_ms())
    }

    pub fn short_date(epoch_ms: u64) -> String {
        let (y, m, d, _, _) = civil(epoch_ms);
        format!("{d:02}/{m:02}/{y}")
    }

    pub fn today_long() -> String {
        let (y, m, d, _, _) = civil(now_ms());
        format!("{d} {} {y}", MONTHS_FR[(m as usize - 1).min(11)])
    }

    pub fn time_now() -> String {
        let (_, _, _, h, min) = civil(now_ms());
        format!("{h:02}:{min:02}")
    }
}

pub use dates::{short_date, time_now, today, today_long};
