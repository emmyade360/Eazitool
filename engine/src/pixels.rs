//! An RGBA8 bitmap, the one in-memory form every operation works on.

#[derive(Clone)]
pub struct Pixels {
    pub width: u32,
    pub height: u32,
    /// Row-major RGBA, 4 bytes per pixel, no padding.
    pub rgba: Vec<u8>,
    /// True when every pixel has alpha 255, so encoders can drop the alpha channel.
    pub opaque: bool,
}

impl Pixels {
    pub fn new(width: u32, height: u32, rgba: Vec<u8>) -> Result<Pixels, String> {
        if width == 0 || height == 0 {
            return Err("damaged: the image has no pixels".into());
        }
        let expected = width as usize * height as usize * 4;
        if rgba.len() != expected {
            return Err(format!("damaged: expected {expected} bytes of pixels, got {}", rgba.len()));
        }
        let opaque = rgba.chunks_exact(4).all(|p| p[3] == 255);
        Ok(Pixels { width, height, rgba, opaque })
    }

    /// RGB with transparency blended onto `background`. JPEG has no alpha, and
    /// portals expect transparent areas to come out white, not black.
    pub fn flatten_rgb(&self, background: [u8; 3]) -> Vec<u8> {
        let mut out = Vec::with_capacity(self.width as usize * self.height as usize * 3);
        if self.opaque {
            for p in self.rgba.chunks_exact(4) {
                out.extend_from_slice(&p[..3]);
            }
            return out;
        }
        for p in self.rgba.chunks_exact(4) {
            let a = p[3] as u32;
            for c in 0..3 {
                let v = (p[c] as u32 * a + background[c] as u32 * (255 - a) + 127) / 255;
                out.push(v as u8);
            }
        }
        out
    }

    /// True when the picture has no colour (scans, black-and-white documents).
    pub fn is_grayscale(&self) -> bool {
        self.rgba.chunks_exact(4).all(|p| p[0] == p[1] && p[1] == p[2])
    }
}
