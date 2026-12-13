//! Eazitool's image engine. Compiled to WebAssembly and run in a Web Worker,
//! so photos are processed on the user's phone: no upload, no 4.5 MB server
//! limit, and the same result on every device.
//!
//! Errors are plain strings that start with a kind (`unsupported:`,
//! `too-large:`, `damaged:`) so the worker can pick a fallback.

mod compress;
mod decode;
mod encode;
mod pixels;
mod resize;

pub use compress::{jpeg_to_size, Compressed};
pub use decode::decode;
pub use pixels::Pixels;
pub use resize::{resize, Fit};

pub mod encoders {
    pub use crate::encode::{gif, jpeg, png, tiff};
}

use wasm_bindgen::prelude::*;

#[wasm_bindgen(start)]
pub fn start() {
    console_error_panic_hook::set_once();
}

fn js(err: String) -> JsError {
    JsError::new(&err)
}

/// A decoded, upright picture held in WebAssembly memory. Call `free()` when
/// done; large photos take hundreds of megabytes.
#[wasm_bindgen]
pub struct Picture {
    inner: Pixels,
}

#[wasm_bindgen]
impl Picture {
    /// Reads JPG, PNG, GIF, TIFF, WebP, BMP or ICO bytes and applies the EXIF
    /// rotation.
    pub fn decode(bytes: &[u8]) -> Result<Picture, JsError> {
        decode(bytes).map(|inner| Picture { inner }).map_err(js)
    }

    /// Wraps pixels another decoder produced (HEIC via libheif, AVIF and SVG
    /// via the browser).
    #[wasm_bindgen(js_name = fromRgba)]
    pub fn from_rgba(width: u32, height: u32, rgba: Vec<u8>) -> Result<Picture, JsError> {
        Pixels::new(width, height, rgba).map(|inner| Picture { inner }).map_err(js)
    }

    #[wasm_bindgen(getter)]
    pub fn width(&self) -> u32 {
        self.inner.width
    }

    #[wasm_bindgen(getter)]
    pub fn height(&self) -> u32 {
        self.inner.height
    }

    #[wasm_bindgen(getter)]
    pub fn opaque(&self) -> bool {
        self.inner.opaque
    }

    /// `fit` is fill, inside, cover or contain. Pass 0 for a side to keep
    /// proportions from the other.
    pub fn resize(&self, width: u32, height: u32, fit: &str) -> Result<Picture, JsError> {
        let fit = Fit::parse(fit).map_err(js)?;
        resize(&self.inner, width, height, fit).map(|inner| Picture { inner }).map_err(js)
    }

    /// A copy of the RGBA pixels, for encoders that live in JavaScript.
    pub fn rgba(&self) -> Vec<u8> {
        self.inner.rgba.clone()
    }

    #[wasm_bindgen(js_name = encodeJpeg)]
    pub fn encode_jpeg(&self, quality: u8) -> Result<Vec<u8>, JsError> {
        encode::jpeg(&self.inner, quality).map_err(js)
    }

    #[wasm_bindgen(js_name = encodePng)]
    pub fn encode_png(&self) -> Result<Vec<u8>, JsError> {
        encode::png(&self.inner).map_err(js)
    }

    #[wasm_bindgen(js_name = encodeGif)]
    pub fn encode_gif(&self) -> Result<Vec<u8>, JsError> {
        encode::gif(&self.inner).map_err(js)
    }

    #[wasm_bindgen(js_name = encodeTiff)]
    pub fn encode_tiff(&self) -> Result<Vec<u8>, JsError> {
        encode::tiff(&self.inner).map_err(js)
    }

    /// The best-quality JPEG that fits in `target_bytes`, shrinking the
    /// picture only if it must. `max_dimension` caps the long side first
    /// (0 = no cap).
    #[wasm_bindgen(js_name = compressJpeg)]
    pub fn compress_jpeg(&self, target_bytes: u32, max_dimension: u32) -> Result<CompressResult, JsError> {
        jpeg_to_size(&self.inner, target_bytes as usize, max_dimension)
            .map(|c| CompressResult { inner: c })
            .map_err(js)
    }
}

#[wasm_bindgen]
pub struct CompressResult {
    inner: Compressed,
}

#[wasm_bindgen]
impl CompressResult {
    #[wasm_bindgen(getter)]
    pub fn bytes(&self) -> Vec<u8> {
        self.inner.bytes.clone()
    }
    #[wasm_bindgen(getter)]
    pub fn width(&self) -> u32 {
        self.inner.width
    }
    #[wasm_bindgen(getter)]
    pub fn height(&self) -> u32 {
        self.inner.height
    }
    #[wasm_bindgen(getter)]
    pub fn quality(&self) -> u8 {
        self.inner.quality
    }
    #[wasm_bindgen(getter)]
    pub fn hit(&self) -> bool {
        self.inner.hit
    }
}
