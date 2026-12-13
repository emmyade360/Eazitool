//! "Compress to 50 KB for the portal": the best-looking JPEG that fits a
//! byte budget.
//!
//! Search quality first, since it costs the least detail; only when even the
//! lowest acceptable quality is too big, shrink the picture and search again.

use crate::encode::{jpeg_rgb, WHITE};
use crate::pixels::Pixels;
use crate::resize::{inside, resize, Fit};

pub const QUALITY_MIN: u8 = 30;
pub const QUALITY_MAX: u8 = 95;
const MAX_DOWNSCALE_STEPS: u32 = 6;
const MIN_EDGE: u32 = 100;

pub struct Compressed {
    pub bytes: Vec<u8>,
    pub width: u32,
    pub height: u32,
    pub quality: u8,
    /// False when even the smallest attempt is over the target.
    pub hit: bool,
}

pub fn jpeg_to_size(src: &Pixels, target_bytes: usize, max_dimension: u32) -> Result<Compressed, String> {
    if target_bytes < 1024 {
        return Err("target must be at least 1 KB".into());
    }
    let mut current = if max_dimension > 0 && src.width.max(src.height) > max_dimension {
        let (w, h) = inside(src.width, src.height, max_dimension, max_dimension);
        resize(src, w, h, Fit::Fill)?
    } else {
        src.clone()
    };

    let mut smallest: Option<Compressed> = None;
    for _ in 0..=MAX_DOWNSCALE_STEPS {
        let rgb = current.flatten_rgb(WHITE);
        let (w, h) = (current.width, current.height);
        if let Some((bytes, quality)) = best_quality_under(&rgb, w, h, target_bytes)? {
            return Ok(Compressed { bytes, width: w, height: h, quality, hit: true });
        }

        let floor = jpeg_rgb(&rgb, w, h, QUALITY_MIN)?;
        let floor_len = floor.len();
        if smallest.as_ref().map_or(true, |s| floor_len < s.bytes.len()) {
            smallest = Some(Compressed { bytes: floor, width: w, height: h, quality: QUALITY_MIN, hit: false });
        }
        if w.max(h) <= MIN_EDGE {
            break;
        }
        // File size scales roughly with pixel count, so shrink each side by
        // the square root of the overshoot, with a margin to land under it.
        let shrink = ((target_bytes as f64 / floor_len as f64).sqrt() * 0.9).min(0.85);
        let nw = ((w as f64 * shrink).round() as u32).max(MIN_EDGE.min(w));
        let nh = ((h as f64 * shrink).round() as u32).max(1);
        current = resize(&current, nw, nh, Fit::Fill)?;
    }
    smallest.ok_or_else(|| "damaged: could not encode the image".to_string())
}

/// Binary search over whole-number qualities for the highest one that fits.
fn best_quality_under(rgb: &[u8], w: u32, h: u32, target: usize) -> Result<Option<(Vec<u8>, u8)>, String> {
    // Most photos already fit at top quality when the limit is generous.
    let top = jpeg_rgb(rgb, w, h, QUALITY_MAX)?;
    if top.len() <= target {
        return Ok(Some((top, QUALITY_MAX)));
    }
    let (mut lo, mut hi) = (QUALITY_MIN as i32, QUALITY_MAX as i32 - 1);
    let mut best = None;
    while lo <= hi {
        let mid = (lo + hi) / 2;
        let bytes = jpeg_rgb(rgb, w, h, mid as u8)?;
        if bytes.len() <= target {
            best = Some((bytes, mid as u8));
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    Ok(best)
}
