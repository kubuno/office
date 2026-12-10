//! Kubuno Documents for Windows (`kubuno-documents.exe`) - `Program.cs`: the app of desktop/common with the
//! Windows platform registered and the Documents window (`kubuno-office-documents-ui`: the splash screen, the
//! document named on the command line, then `Application::run(DocumentWindow)`) as its user interface.
//!
//! `kubuno-documents.exe [--dark] [--culture fr|en] [--no-splash] [--zoom 50] [--doc <id> | content.json]`

// A GUI application: no console window, in Debug too (like a Windows Forms `WinExe`). Its logs,
// `println!`s and panics go to the debugger's Output window or to %LOCALAPPDATA%\Kubuno\logs.
#![windows_subsystem = "windows"]

mod platform;

fn main() {
    let code = kubuno_office_documents_common::app::run(platform::platform(), &kubuno_office_documents_ui::WindowUi);
    std::process::exit(code);
}
