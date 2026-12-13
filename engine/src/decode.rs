//! Reading any supported file into pixels, upright.

use crate::pixels::Pixels;
use image::{metadata::Orientation, DynamicImage, ImageDecoder, ImageReader, Limits};
use std::io::Cursor;

/// Longest side we accept. Bigger files are almost always panoramas or scans
/// that would run a phone out of memory.
pub const MAX_EDGE: u32 = 20_000;
/// About 100 megapixels: 400 MB of RGBA, the most a 32-bit WebAssembly heap
/// can hold alongside a resized copy.
pub const MAX_PIXELS: u64 = 100_000_000;

/// Error messages start with a kind the JavaScript side switches on:
/// `unsupported:` (try another decoder), `too-large:` or `damaged:`.
pub fn decode(bytes: &[u8]) -> Result<Pixels, String> {
    let reader = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|e| format!("damaged: {e}"))?;
    if reader.format().is_none() {
        return Err("unsupported: unknown image format".into());
    }
    let mut reader = reader;
    let mut limits = Limits::default();
    limits.max_image_width = Some(MAX_EDGE);
    limits.max_image_height = Some(MAX_EDGE);
    limits.max_alloc = Some(1 << 30);
    reader.limits(limits);

    let mut decoder = reader.into_decoder().map_err(classify)?;
    let (w, h) = decoder.dimensions();
    if w as u64 * h as u64 > MAX_PIXELS {
        return Err(format!("too-large: {w} x {h} pixels"));
    }
    // Phones save photos sideways and record the turn in EXIF. Applying it
    // here is what stops "my photo came back rotated".
    let orientation = decoder.orientation().unwrap_or(Orientation::NoTransforms);
    let mut img = DynamicImage::from_decoder(decoder).map_err(classify)?;
    img.apply_orientation(orientation);

    let rgba = img.into_rgba8();
    let (width, height) = rgba.dimensions();
    Pixels::new(width, height, rgba.into_raw())
}

fn classify(err: image::ImageError) -> String {
    use image::ImageError::*;
    match err {
        Unsupported(e) => format!("unsupported: {e}"),
        Limits(e) => format!("too-large: {e}"),
        other => format!("damaged: {other}"),
    }
}
