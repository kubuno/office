//! The document's `data:` images: decoded into portable [`Image`]s for painting (cached), and
//! prepared for insertion - decoded, shrunk to the core's insert plan
//! (`kubuno_office_docs_core::layout::images::plan_insert`: 1600 px long edge, PNG when the source has
//! transparency, JPEG otherwise) and re-encoded as a `data:` URI, refused past the per-image budget
//! (the whole document must stay under the server's 2 MiB PATCH limit).
//!
//! Windows decodes and re-encodes through WIC ([`wic_backend`]); off Windows it uses the `image` crate
//! ([`portable_backend`]). Both hand back the very same portable results, so the rest of the app does
//! not know which drew the picture.
//!
//! An image that is not a `data:` URI (a URL) is not fetched: it paints as the web paints an image
//! that has not loaded - a light grey box.

use std::cell::RefCell;
use std::collections::HashMap;

use kubuno_drive_desktop_app_controls::gfx::Image;
use kubuno_office_docs_core::base64;

#[cfg(windows)]
use wic_backend::to_image;
#[cfg(windows)]
pub use wic_backend::prepare_insert;

#[cfg(not(windows))]
use portable_backend::to_image;
#[cfg(not(windows))]
pub use portable_backend::prepare_insert;

/// What a decoded image becomes once prepared for insertion.
pub struct Prepared {
    pub data_uri: String,
    pub width: u32,
    pub height: u32,
}

/// The document's images as portable [`Image`]s, decoded once per source. Keyed by the content (the
/// `src` string), never by a device: a canvas that draws them keeps its own upload cache, keyed on
/// the image's id, which stays the same for as long as this cache holds the image.
#[derive(Default)]
pub struct ImageCache {
    map: RefCell<HashMap<u64, Option<Image>>>,
}

fn key(src: &str) -> u64 {
    use std::hash::{Hash, Hasher};
    let mut h = std::collections::hash_map::DefaultHasher::new();
    src.hash(&mut h);
    h.finish()
}

impl ImageCache {
    /// The image of `src` (`None` for a URL or undecodable bytes: the caller paints a placeholder).
    pub fn image(&mut self, src: &str) -> Option<Image> {
        let k = key(src);
        if let Some(found) = self.map.borrow().get(&k) {
            return found.clone();
        }
        let image = base64::data_uri(src).and_then(|(_, bytes)| to_image(&bytes));
        self.map.borrow_mut().insert(k, image.clone());
        image
    }
}

// ── Windows: WIC ─────────────────────────────────────────────────────────────────────────────────
#[cfg(windows)]
mod wic_backend {
    use kubuno_drive_desktop_app_controls::gfx::Image;
    use kubuno_office_docs_core::base64;
    use kubuno_office_docs_core::layout::images::{fits_insert_budget, plan_insert, Encoding};
    use windows::core::{Interface, GUID};
    use windows::Win32::Graphics::Imaging::*;
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, IStream, CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, STATSTG, STREAM_SEEK_SET, STATFLAG_NONAME};
    use windows::Win32::UI::Shell::SHCreateMemStream;

    use super::Prepared;

    fn wic() -> Option<IWICImagingFactory> {
        unsafe {
            // COM is normally already initialised on the UI thread; a second call is harmless.
            let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
            CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER).ok()
        }
    }

    /// A decoded image: its first frame, its size and whether its pixel format carries alpha.
    struct Decoded {
        frame: IWICBitmapFrameDecode,
        width: u32,
        height: u32,
        has_alpha: bool,
    }

    /// Decodes image bytes (PNG, JPEG, GIF, BMP, TIFF, ICO, WebP when the codec is installed).
    fn decode(bytes: &[u8]) -> Option<Decoded> {
        let wic = wic()?;
        unsafe {
            let stream: IStream = SHCreateMemStream(Some(bytes))?;
            let decoder = wic.CreateDecoderFromStream(&stream, std::ptr::null(), WICDecodeMetadataCacheOnDemand).ok()?;
            let frame = decoder.GetFrame(0).ok()?;
            let (mut w, mut h) = (0u32, 0u32);
            frame.GetSize(&mut w, &mut h).ok()?;
            let fmt = frame.GetPixelFormat().ok()?;
            let alpha_formats: [GUID; 6] = [
                GUID_WICPixelFormat32bppBGRA,
                GUID_WICPixelFormat32bppRGBA,
                GUID_WICPixelFormat32bppPBGRA,
                GUID_WICPixelFormat32bppPRGBA,
                GUID_WICPixelFormat64bppRGBA,
                GUID_WICPixelFormat64bppBGRA,
            ];
            let container = decoder.GetContainerFormat().ok();
            // A palette PNG/GIF may carry transparency too: keep those lossless.
            let has_alpha = alpha_formats.contains(&fmt)
                || container == Some(GUID_ContainerFormatGif)
                || (container == Some(GUID_ContainerFormatPng) && fmt != GUID_WICPixelFormat24bppBGR && fmt != GUID_WICPixelFormat24bppRGB);
            Some(Decoded { frame, width: w, height: h, has_alpha })
        }
    }

    fn converted(wic: &IWICImagingFactory, source: &IWICBitmapSource, format: &GUID) -> Option<IWICFormatConverter> {
        unsafe {
            let c = wic.CreateFormatConverter().ok()?;
            c.Initialize(source, format, WICBitmapDitherTypeNone, None, 0.0, WICBitmapPaletteTypeCustom).ok()?;
            Some(c)
        }
    }

    /// The portable image of `bytes`: its first frame as premultiplied RGBA8, at the resolution the file
    /// declares (WIC's `GetResolution`, 96 dpi when it says nothing). No device involved: any canvas
    /// (Direct2D, the portable raster one) draws it.
    pub fn to_image(bytes: &[u8]) -> Option<Image> {
        let d = decode(bytes)?;
        let wic = wic()?;
        let src: IWICBitmapSource = d.frame.cast().ok()?;
        // The same premultiplication WIC applied when it fed Direct2D (32bppPBGRA), in RGBA order.
        let conv = converted(&wic, &src, &GUID_WICPixelFormat32bppPRGBA)?;
        let stride = d.width.checked_mul(4)?;
        let len = (stride as usize).checked_mul(d.height as usize)?;
        let mut pixels = vec![0u8; len];
        unsafe { conv.CopyPixels(std::ptr::null(), stride, &mut pixels).ok()? };
        let (mut dpi_x, mut dpi_y) = (96.0f64, 96.0f64);
        if unsafe { d.frame.GetResolution(&mut dpi_x, &mut dpi_y) }.is_err() {
            (dpi_x, dpi_y) = (96.0, 96.0);
        }
        Some(Image::from_premultiplied_rgba(d.width, d.height, pixels)?.with_dpi((dpi_x as f32, dpi_y as f32)))
    }

    /// Decodes, shrinks and re-encodes an image for insertion. `Err` with a message the status bar
    /// shows when the bytes are not an image or the result is still over the per-image budget.
    pub fn prepare_insert(bytes: &[u8]) -> Result<Prepared, String> {
        let d = decode(bytes).ok_or_else(|| "image illisible".to_string())?;
        let plan = plan_insert(d.width, d.height, d.has_alpha);
        let wic = wic().ok_or_else(|| "WIC indisponible".to_string())?;
        unsafe {
            let src: IWICBitmapSource = d.frame.cast().map_err(|e| e.to_string())?;
            let scaled: IWICBitmapSource = if plan.resized {
                let s = wic.CreateBitmapScaler().map_err(|e| e.to_string())?;
                s.Initialize(&src, plan.width, plan.height, WICBitmapInterpolationModeHighQualityCubic).map_err(|e| e.to_string())?;
                s.cast().map_err(|e| e.to_string())?
            } else {
                src
            };
            let (container, mut pixel, mime) = match plan.encoding {
                Encoding::Png => (GUID_ContainerFormatPng, GUID_WICPixelFormat32bppBGRA, "image/png"),
                Encoding::Jpeg { .. } => (GUID_ContainerFormatJpeg, GUID_WICPixelFormat24bppBGR, "image/jpeg"),
            };
            let conv = converted(&wic, &scaled, &pixel).ok_or_else(|| "conversion impossible".to_string())?;
            let stream: IStream = SHCreateMemStream(None).ok_or_else(|| "mémoire insuffisante".to_string())?;
            let encoder = wic.CreateEncoder(&container, std::ptr::null()).map_err(|e| e.to_string())?;
            encoder.Initialize(&stream, WICBitmapEncoderNoCache).map_err(|e| e.to_string())?;
            let mut frame: Option<IWICBitmapFrameEncode> = None;
            let mut props: Option<windows::Win32::System::Com::StructuredStorage::IPropertyBag2> = None;
            encoder.CreateNewFrame(&mut frame, &mut props).map_err(|e| e.to_string())?;
            let frame = frame.ok_or_else(|| "encodeur sans image".to_string())?;
            frame.Initialize(props.as_ref()).map_err(|e| e.to_string())?;
            frame.SetSize(plan.width, plan.height).map_err(|e| e.to_string())?;
            frame.SetPixelFormat(&mut pixel).map_err(|e| e.to_string())?;
            let conv_src: IWICBitmapSource = conv.cast().map_err(|e| e.to_string())?;
            frame.WriteSource(&conv_src, std::ptr::null()).map_err(|e| e.to_string())?;
            frame.Commit().map_err(|e| e.to_string())?;
            encoder.Commit().map_err(|e| e.to_string())?;
            // Read the encoded bytes back out of the memory stream.
            let mut stat = STATSTG::default();
            stream.Stat(&mut stat, STATFLAG_NONAME).map_err(|e| e.to_string())?;
            let size = stat.cbSize as usize;
            stream.Seek(0, STREAM_SEEK_SET, None).map_err(|e| e.to_string())?;
            let mut out = vec![0u8; size];
            let mut read = 0u32;
            stream.Read(out.as_mut_ptr().cast(), size as u32, Some(&mut read)).ok().map_err(|e| e.to_string())?;
            out.truncate(read as usize);
            if !fits_insert_budget(out.len()) {
                return Err(format!("image trop lourde ({} Ko après réduction)", out.len() / 1024));
            }
            Ok(Prepared { data_uri: format!("data:{mime};base64,{}", base64::encode(&out)), width: plan.width, height: plan.height })
        }
    }
}

// ── Off Windows: the `image` crate ───────────────────────────────────────────────────────────────
#[cfg(not(windows))]
mod portable_backend {
    use image::codecs::jpeg::JpegEncoder;
    use image::{imageops::FilterType, GenericImageView, ImageEncoder};
    use kubuno_drive_desktop_app_controls::gfx::Image;
    use kubuno_office_docs_core::base64;
    use kubuno_office_docs_core::layout::images::{fits_insert_budget, plan_insert, Encoding};

    use super::Prepared;

    /// The portable image of `bytes`: its first frame as premultiplied RGBA8 at 96 dpi (the `image`
    /// crate does not read a file's resolution, which is the same default WIC falls back to). PNG and
    /// JPEG are decoded; anything else paints as a not-loaded image (a grey box), like a URL.
    pub fn to_image(bytes: &[u8]) -> Option<Image> {
        let img = image::load_from_memory(bytes).ok()?;
        let (w, h) = img.dimensions();
        // Straight RGBA, then premultiplied in place to match what the painter expects (and what WIC
        // produced with 32bppPRGBA).
        let mut pixels = img.to_rgba8().into_raw();
        for px in pixels.chunks_exact_mut(4) {
            let a = px[3] as u16;
            px[0] = (px[0] as u16 * a / 255) as u8;
            px[1] = (px[1] as u16 * a / 255) as u8;
            px[2] = (px[2] as u16 * a / 255) as u8;
        }
        Some(Image::from_premultiplied_rgba(w, h, pixels)?.with_dpi((96.0, 96.0)))
    }

    /// Decodes, shrinks and re-encodes an image for insertion. `Err` with a message the status bar
    /// shows when the bytes are not an image or the result is still over the per-image budget.
    pub fn prepare_insert(bytes: &[u8]) -> Result<Prepared, String> {
        let img = image::load_from_memory(bytes).map_err(|_| "image illisible".to_string())?;
        let (w, h) = img.dimensions();
        let has_alpha = img.color().has_alpha();
        let plan = plan_insert(w, h, has_alpha);
        let scaled = if plan.resized {
            img.resize_exact(plan.width, plan.height, FilterType::CatmullRom)
        } else {
            img
        };
        let mut out = Vec::new();
        let mime = match plan.encoding {
            Encoding::Png => {
                let rgba = scaled.to_rgba8();
                image::codecs::png::PngEncoder::new(&mut out)
                    .write_image(rgba.as_raw(), plan.width, plan.height, image::ExtendedColorType::Rgba8)
                    .map_err(|e| e.to_string())?;
                "image/png"
            }
            Encoding::Jpeg { quality } => {
                let rgb = scaled.to_rgb8();
                JpegEncoder::new_with_quality(&mut out, quality)
                    .write_image(rgb.as_raw(), plan.width, plan.height, image::ExtendedColorType::Rgb8)
                    .map_err(|e| e.to_string())?;
                "image/jpeg"
            }
        };
        if !fits_insert_budget(out.len()) {
            return Err(format!("image trop lourde ({} Ko après réduction)", out.len() / 1024));
        }
        Ok(Prepared { data_uri: format!("data:{mime};base64,{}", base64::encode(&out)), width: plan.width, height: plan.height })
    }
}
