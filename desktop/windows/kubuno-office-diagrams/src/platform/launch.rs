//! Another window of the app (« Nouveau », « Dupliquer »): this executable started again, on a server
//! diagram (`--doc <id>`) or on a new local diagram.

/// The arguments of a new window: `--doc <id>` for a server diagram, else `--new` so the window opens a new
/// diagram in the editor instead of landing on the start page again.
pub fn launch_args(doc: Option<&str>) -> Vec<String> {
    match doc {
        Some(id) => vec!["--doc".into(), id.into()],
        None => vec!["--new".into()],
    }
}

/// Starts `kubuno-diagrams.exe` again, on server diagram `doc` when given.
pub fn new_window(doc: Option<&str>) {
    let Ok(exe) = std::env::current_exe() else { return };
    let mut cmd = std::process::Command::new(exe);
    cmd.args(launch_args(doc));
    if let Err(e) = cmd.spawn() {
        kubuno_desktop::tracing::warn!("[diagrams] new window: {e}");
    }
}

#[cfg(test)]
mod tests {
    use super::launch_args;

    #[test]
    fn a_local_new_window_skips_the_start_page() {
        assert_eq!(launch_args(None), ["--new"]);
        assert_eq!(launch_args(Some("abc")), ["--doc", "abc"]);
    }
}
