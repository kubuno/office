//! The Windows overrides of desktop/common's extension points (the clipboard, the IME, WIC and the dates are
//! the window's own, in `kubuno-office-documents-ui`).

use kubuno_office_documents_common::platform::{LaunchRules, Platform};

/// The command line: a Debug build under a debugger shows the offline sample header unless `--live` is
/// given (`kubuno_desktop_header_data::sample_requested`).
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
