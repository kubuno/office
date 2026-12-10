fn main() {
    // The Win32 manifest and icon are embedded only in the Windows binary; off Windows (the portable
    // Linux and macOS builds of the same crate) this build script does nothing.
    #[cfg(windows)]
    {
        // DPI awareness + common controls v6, like the Drive app, the shell and chat.
        embed_manifest::embed_manifest(embed_manifest::new_manifest("Kubuno.Documents"))
            .expect("unable to embed application manifest");
        // The app icon, under the name the window class loads it by. It is built
        // from the module's own web logo (core/frontend/public/office-documents-logo.png),
        // never the generic Kubuno mark.
        let mut res = winresource::WindowsResource::new();
        res.set_icon_with_id("../../common/kubuno-office-documents-ui/assets/documents.ico", "app_icon");
        res.compile().expect("unable to embed icon resource");
        println!("cargo:rerun-if-changed=../../common/kubuno-office-documents-ui/assets/documents.ico");
    }
    println!("cargo:rerun-if-changed=build.rs");
}
