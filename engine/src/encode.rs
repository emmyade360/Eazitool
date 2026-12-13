//! Writing pixels out as JPG, PNG, GIF or TIFF. Nothing from the original
//! file is copied across, so EXIF (including GPS location) is always dropped.

use crate::pixels::Pixels;
use image::codecs::gif::GifEncoder;
use image::codecs::png::{CompressionType, FilterType, PngEncoder};
use image::{ExtendedColorType, ImageEncoder};
use std::io::Cursor;

pub const WHITE: [u8; 3] = [255, 255, 255];

pub fn jpeg(p: &Pixels, quality: u8) -> Result<Vec<u8>, String> {
    jpeg_rgb(&p.flatten_rgb(WHITE), p.width, p.height, quality)
}

/// JPEG from already-flattened RGB, so the compress-to-size search can reuse
/// one flattened copy across many quality tries.
pub fn jpeg_rgb(rgb: &[u8], width: u32, height: u32, quality: u8) -> Result<Vec<u8>, String> {
    use jpeg_encoder::{ColorType, Encoder, SamplingFactor};
    if width > u16::MAX as u32 || height > u16::MAX as u32 {
        return Err("too-large: JPEG sides are limited to 65,535 pixels".into());
    }
    let mut out = Vec::new();
    let mut encoder = Encoder::new(&mut out, quality.clamp(1, 100));
    // Baseline (not progressive): some upload portals still reject
    // progressive JPEGs. Optimised Huffman tables shave 5-10% for free.
    encoder.set_optimized_huffman_tables(true);
    // Full colour detail at high quality; standard 4:2:0 otherwise.
    encoder.set_sampling_factor(if quality >= 90 { SamplingFactor::F_1_1 } else { SamplingFactor::F_2_2 });
    encoder
        .encode(rgb, width as u16, height as u16, ColorType::Rgb)
        .map_err(|e| format!("damaged: {e}"))?;
    Ok(out)
}

pub fn png(p: &Pixels) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    let encoder = PngEncoder::new_with_quality(&mut out, CompressionType::Best, FilterType::Adaptive);
    let result = if p.opaque && p.is_grayscale() {
        let gray: Vec<u8> = p.rgba.chunks_exact(4).map(|px| px[0]).collect();
        encoder.write_image(&gray, p.width, p.height, ExtendedColorType::L8)
    } else if p.opaque {
        encoder.write_image(&p.flatten_rgb(WHITE), p.width, p.height, ExtendedColorType::Rgb8)
    } else {
        encoder.write_image(&p.rgba, p.width, p.height, ExtendedColorType::Rgba8)
    };
    result.map_err(|e| format!("damaged: {e}"))?;
    Ok(out)
}

pub fn gif(p: &Pixels) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    {
        // Speed 10 is the quantiser's recommended balance of speed and colour.
        let mut encoder = GifEncoder::new_with_speed(&mut out, 10);
        encoder
            .encode(&p.rgba, p.width, p.height, ExtendedColorType::Rgba8)
            .map_err(|e| format!("damaged: {e}"))?;
    }
    Ok(out)
}

pub fn tiff(p: &Pixels) -> Result<Vec<u8>, String> {
    use tiff::encoder::{colortype, Compression, TiffEncoder};
    use tiff::tags::Predictor;
    let mut out = Cursor::new(Vec::new());
    {
        let mut encoder = TiffEncoder::new(&mut out)
            .map_err(|e| format!("damaged: {e}"))?
            .with_compression(Compression::Lzw)
            .with_predictor(Predictor::Horizontal);
        let written = if p.opaque {
            encoder.write_image::<colortype::RGB8>(p.width, p.height, &p.flatten_rgb(WHITE))
        } else {
            encoder.write_image::<colortype::RGBA8>(p.width, p.height, &p.rgba)
        };
        written.map_err(|e| format!("damaged: {e}"))?;
    }
    Ok(out.into_inner())
}
