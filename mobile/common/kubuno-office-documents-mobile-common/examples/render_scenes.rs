//! Render the main Documents screens, filled with sample documents, to PNG files - the screenshots of the app without a
//! server, an emulator or a phone.
//!
//! `cargo run -p kubuno-office-documents-mobile-common --features preview --example render_scenes -- <font.ttf> <out-dir> [prefix]`

use std::path::PathBuf;

use kubuno_mobile_render::{render_view, FontHandle};
use kubuno_office_documents_mobile_common::preview::{scene, view_of, SCENES};

fn main() {
    let mut args = std::env::args().skip(1);
    let usage = "usage: render_scenes <font.ttf> <out-dir> [prefix]";
    let font_path = args.next().expect(usage);
    let out = PathBuf::from(args.next().expect(usage));
    let prefix = args.next().unwrap_or_else(|| "office-mobile".into());
    let mut font = FontHandle::from_bytes(std::fs::read(&font_path).expect("read font"));
    let reg = PathBuf::from(&font_path);
    let stem = reg.file_stem().and_then(|s| s.to_str()).unwrap_or("");
    for name in [format!("{stem}bd.ttf"), format!("{stem}-Bold.ttf"), format!("{stem} Bold.ttf")] {
        if let Ok(b) = std::fs::read(reg.with_file_name(name)) {
            font = font.with_bold(b);
            break;
        }
    }
    std::fs::create_dir_all(&out).expect("create out dir");
    for name in SCENES {
        scene(name);
        let pm = render_view(view_of(name), 1080, 2340, Some(&font), None).expect("render");
        let path = out.join(format!("{prefix}-{name}.png"));
        pm.save_png(&path).expect("save png");
        println!("{}", path.display());
    }
}
