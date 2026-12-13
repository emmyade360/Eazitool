//! Resizing with Lanczos3, the same kernel the server used (sharp).

use crate::pixels::Pixels;
use fast_image_resize as fr;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Fit {
    /// Exactly width x height; the picture may be distorted.
    Fill,
    /// As large as possible within width x height, keeping proportions.
    Inside,
    /// Exactly width x height, keeping proportions by trimming the overflow
    /// evenly from both sides.
    Cover,
    /// Exactly width x height, keeping the whole picture and padding the
    /// leftover space with transparency.
    Contain,
}

impl Fit {
    pub fn parse(value: &str) -> Result<Fit, String> {
        match value {
            "fill" => Ok(Fit::Fill),
            "inside" => Ok(Fit::Inside),
            "cover" => Ok(Fit::Cover),
            "contain" => Ok(Fit::Contain),
            other => Err(format!("unknown fit '{other}'")),
        }
    }
}

/// Pass 0 for a side to have it follow the other one's proportions.
pub fn resize(src: &Pixels, width: u32, height: u32, fit: Fit) -> Result<Pixels, String> {
    let (sw, sh) = (src.width as f64, src.height as f64);
    let (w, h) = match (width, height) {
        (0, 0) => return Err("give a width or a height".into()),
        (w, 0) => (w, ((w as f64) * sh / sw).round().max(1.0) as u32),
        (0, h) => (((h as f64) * sw / sh).round().max(1.0) as u32, h),
        (w, h) => (w, h),
    };
    if width == 0 || height == 0 {
        return stretch(src, w, h, false);
    }
    match fit {
        Fit::Fill => stretch(src, w, h, false),
        Fit::Cover => stretch(src, w, h, true),
        Fit::Inside => {
            let (iw, ih) = inside(src.width, src.height, w, h);
            stretch(src, iw, ih, false)
        }
        Fit::Contain => {
            let (iw, ih) = inside(src.width, src.height, w, h);
            let scaled = stretch(src, iw, ih, false)?;
            Ok(pad(&scaled, w, h))
        }
    }
}

/// The largest size with the source's proportions that fits in w x h.
pub fn inside(sw: u32, sh: u32, w: u32, h: u32) -> (u32, u32) {
    let scale = (w as f64 / sw as f64).min(h as f64 / sh as f64);
    (
        ((sw as f64 * scale).round() as u32).clamp(1, w),
        ((sh as f64 * scale).round() as u32).clamp(1, h),
    )
}

fn stretch(src: &Pixels, w: u32, h: u32, crop_to_fill: bool) -> Result<Pixels, String> {
    if w == src.width && h == src.height {
        return Ok(src.clone());
    }
    let src_view = fr::images::ImageRef::new(src.width, src.height, &src.rgba, fr::PixelType::U8x4)
        .map_err(|e| format!("damaged: {e}"))?;
    let mut dst = fr::images::Image::new(w, h, fr::PixelType::U8x4);
    let mut options = fr::ResizeOptions::new()
        .resize_alg(fr::ResizeAlg::Convolution(fr::FilterType::Lanczos3))
        // Premultiplying is only needed (and only costs time) with transparency.
        .use_alpha(!src.opaque);
    if crop_to_fill {
        options = options.fit_into_destination(Some((0.5, 0.5)));
    }
    fr::Resizer::new()
        .resize(&src_view, &mut dst, &options)
        .map_err(|e| format!("damaged: {e}"))?;
    Ok(Pixels { width: w, height: h, rgba: dst.into_vec(), opaque: src.opaque })
}

/// Centres `src` on a transparent w x h canvas.
fn pad(src: &Pixels, w: u32, h: u32) -> Pixels {
    if src.width == w && src.height == h {
        return src.clone();
    }
    let mut rgba = vec![0u8; w as usize * h as usize * 4];
    let left = ((w - src.width) / 2) as usize;
    let top = ((h - src.height) / 2) as usize;
    let row = src.width as usize * 4;
    for y in 0..src.height as usize {
        let from = y * row;
        let to = ((top + y) * w as usize + left) * 4;
        rgba[to..to + row].copy_from_slice(&src.rgba[from..from + row]);
    }
    Pixels { width: w, height: h, rgba, opaque: false }
}
