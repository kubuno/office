//! Kubuno Documents for Linux: the app of desktop/common with the real Documents window
//! (`kubuno-office-documents-ui`, run by the framework's portable host: its own title bar, the CPU renderer, the
//! X11 or Wayland backend). `--text` keeps the text user interface (the document paginated as text), which is also what the
//! app shows when no display server is reachable.
//!
//! `kubuno-documents [--dark] [--culture fr|en] [--zoom 50] [--text] [--sample | --live] [--doc <id> | content.json]`
//!
//! The file dialogs and the clipboard use the framework's system services (the file chooser portal and the X11
//! or Wayland clipboard, or `NSOpenPanel` and `NSPasteboard`).

#[cfg(unix)]
use kubuno_office_documents_common::{app, platform::Platform};
#[cfg(unix)]
use kubuno_office_documents_ui::WindowUi;

#[cfg(unix)]
fn main() {
    let mut platform = Platform::portable();
    platform.name = "linux";
    std::process::exit(app::run(platform, &app::WindowOrText(WindowUi)));
}

/// The workspace is also compiled on Windows (one cargo build of every project); this entry point is not for it.
#[cfg(not(unix))]
fn main() {
    eprintln!("kubuno-documents is the linux entry point: on Windows run kubuno-documents.exe (kubuno-office-documents)");
    std::process::exit(2);
}
