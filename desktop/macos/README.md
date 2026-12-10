# Kubuno Documents for macOS

`kubuno-office-documents-macos` (binary `kubuno-documents`): the app of [`../common`](../common/README.md) with the
real Documents window (`kubuno-office-documents-ui`, on the framework's portable host: AppKit, CPU renderer) or, with `--text`, its text interface (`app::TextUi`). macOS overrides nothing yet: its services will join this folder as implementations of the extension points of `kubuno_office_documents_common::platform` (see [`../README.md`](../README.md#platform-extension-points)).

```sh
cargo run -p kubuno-office-documents-macos -- --sample      # from desktop/
```
