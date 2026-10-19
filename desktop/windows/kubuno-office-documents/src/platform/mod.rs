//! The Windows integration: the overrides of desktop/common's extension points ([`platform`]), and what
//! the views do not touch: `clipboard` (the multi-format clipboard), `ime` (where the IME and the system
//! caret think the caret is) and `images` (WIC decoding into portable images, and re-encoding). The
//! document body paints through the framework's `Canvas` (`doc::paint`), not through a device of its own.
//! The system's file dialogs are the core's.

pub mod clipboard;
pub mod ime;
pub mod images;

use kubuno_office_documents_common::platform::{LaunchRules, Platform};

/// The command line on Windows: a Debug build under a debugger shows the offline sample header unless
/// `--live` is given (`kubuno_desktop_header_data::sample_requested`).
struct WindowsLaunch;

impl LaunchRules for WindowsLaunch {
    fn sample_requested(&self, args: &[String]) -> bool {
        kubuno_desktop_header_data::sample_requested(args)
    }
}

/// The portable defaults with what Windows overrides.
pub fn platform() -> Platform {
    Platform { name: "windows", launch: Box::new(WindowsLaunch) }
}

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
        return today();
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
