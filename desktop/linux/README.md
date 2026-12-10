# Kubuno Documents for Linux

`kubuno-office-documents-linux` (binary `kubuno-documents`): the app of [`../common`](../common/README.md) with the
real Documents window (`kubuno-office-documents-ui`, on the framework's portable host: X11 or Wayland, CPU renderer) or, with `--text` and when no display is reachable, its text interface (`app::TextUi`). Linux overrides nothing yet: its services will join this folder as implementations of the extension points of `kubuno_office_documents_common::platform` (see [`../README.md`](../README.md#platform-extension-points)).

```sh
cargo run -p kubuno-office-documents-linux -- --sample      # from desktop/
```
