//! Native tests for the engine: `cargo test` in engine/.

use eazitool_engine::{decode, encoders, jpeg_to_size, resize, Fit, Pixels};

fn fixture(name: &str) -> Vec<u8> {
    std::fs::read(format!("{}/tests/fixtures/{name}", env!("CARGO_MANIFEST_DIR"))).unwrap()
}

fn pixel(p: &Pixels, x: u32, y: u32) -> [u8; 4] {
    let i = ((y * p.width + x) * 4) as usize;
    [p.rgba[i], p.rgba[i + 1], p.rgba[i + 2], p.rgba[i + 3]]
}

fn has_exif(jpeg: &[u8]) -> bool {
    jpeg.windows(6).any(|w| w == b"Exif\0\0")
}

/// Pseudo-random detail that compresses badly, like a real photo.
fn noisy(width: u32, height: u32) -> Pixels {
    let mut rgba = Vec::with_capacity((width * height * 4) as usize);
    let mut seed: u32 = 12345;
    for _ in 0..width * height {
        for _ in 0..3 {
            seed = seed.wrapping_mul(1_103_515_245).wrapping_add(12_345);
            rgba.push((seed >> 16) as u8);
        }
        rgba.push(255);
    }
    Pixels::new(width, height, rgba).unwrap()
}

#[test]
fn sideways_phone_photo_comes_out_upright() {
    let bytes = fixture("sideways-gps.jpg");
    assert!(has_exif(&bytes), "fixture should carry EXIF");
    let p = decode(&bytes).unwrap();
    // Stored 400 x 300 with "rotate 90 clockwise": upright it is 300 x 400,
    // and the red left half ends up on top.
    assert_eq!((p.width, p.height), (300, 400));
    let top = pixel(&p, 150, 50);
    let bottom = pixel(&p, 150, 350);
    assert!(top[0] > 180 && top[2] < 60, "top should be red, got {top:?}");
    assert!(bottom[2] > 180 && bottom[0] < 60, "bottom should be blue, got {bottom:?}");
}

#[test]
fn re_encoded_photo_has_no_exif_or_gps() {
    let p = decode(&fixture("sideways-gps.jpg")).unwrap();
    let out = encoders::jpeg(&p, 85).unwrap();
    assert!(!has_exif(&out));
    // And the output is a valid upright JPEG.
    let back = decode(&out).unwrap();
    assert_eq!((back.width, back.height), (300, 400));
}

#[test]
fn reads_every_supported_format() {
    for name in ["photo.png", "photo.tiff", "photo.webp", "photo.gif", "logo.png"] {
        let p = decode(&fixture(name)).unwrap_or_else(|e| panic!("{name}: {e}"));
        assert!(p.width > 0 && p.height > 0, "{name}");
    }
    let logo = decode(&fixture("logo.png")).unwrap();
    assert!(!logo.opaque, "half-transparent logo keeps its alpha");
}

#[test]
fn unknown_bytes_are_reported_as_unsupported() {
    let err = decode(b"this is not an image at all").err().unwrap();
    assert!(err.starts_with("unsupported:"), "{err}");
}

#[test]
fn truncated_file_is_reported_as_damaged_not_a_crash() {
    let bytes = fixture("photo.png");
    let err = decode(&bytes[..bytes.len() / 2]).err().unwrap();
    assert!(err.starts_with("damaged:") || err.starts_with("unsupported:"), "{err}");
}

#[test]
fn resize_fits_match_the_server() {
    let p = decode(&fixture("photo.png")).unwrap(); // 400 x 300
    let size = |w, h, fit| {
        let r = resize(&p, w, h, fit).unwrap();
        (r.width, r.height)
    };
    assert_eq!(size(200, 0, Fit::Fill), (200, 150), "width only keeps proportions");
    assert_eq!(size(0, 150, Fit::Fill), (200, 150), "height only keeps proportions");
    assert_eq!(size(100, 100, Fit::Fill), (100, 100));
    assert_eq!(size(100, 100, Fit::Cover), (100, 100));
    assert_eq!(size(100, 100, Fit::Contain), (100, 100));
    assert_eq!(size(100, 100, Fit::Inside), (100, 75));
    assert_eq!(size(800, 600, Fit::Fill), (800, 600), "enlarging works");
}

#[test]
fn cover_trims_the_sides_and_contain_pads_them() {
    let p = decode(&fixture("photo.png")).unwrap(); // red | blue
    let cover = resize(&p, 100, 100, Fit::Cover).unwrap();
    assert_eq!(pixel(&cover, 0, 50)[3], 255, "cover has no padding");
    let contain = resize(&p, 100, 100, Fit::Contain).unwrap();
    assert_eq!(pixel(&contain, 50, 0)[3], 0, "contain pads top with transparency");
    assert_eq!(pixel(&contain, 50, 50)[3], 255);
}

#[test]
fn transparent_areas_turn_white_in_jpeg() {
    let p = decode(&fixture("logo.png")).unwrap();
    let back = decode(&encoders::jpeg(&p, 95).unwrap()).unwrap();
    let px = pixel(&back, 32, 32);
    // 50% green over white = (127, 191, 127), never black.
    assert!(px[0] > 100 && px[1] > 160 && px[2] > 100, "{px:?}");
}

#[test]
fn png_gif_and_tiff_round_trip() {
    let p = decode(&fixture("photo.png")).unwrap();
    for (name, bytes) in [
        ("png", encoders::png(&p).unwrap()),
        ("gif", encoders::gif(&p).unwrap()),
        ("tiff", encoders::tiff(&p).unwrap()),
    ] {
        let back = decode(&bytes).unwrap_or_else(|e| panic!("{name}: {e}"));
        assert_eq!((back.width, back.height), (400, 300), "{name}");
        let left = pixel(&back, 50, 150);
        assert!(left[0] > 180, "{name}: left half stays red, got {left:?}");
    }
    let logo = decode(&fixture("logo.png")).unwrap();
    let back = decode(&encoders::png(&logo).unwrap()).unwrap();
    assert!(!back.opaque, "PNG keeps transparency");
}

#[test]
fn compress_to_size_fits_the_budget() {
    let photo = noisy(1600, 1200);
    for kb in [20usize, 50, 100, 200] {
        let c = jpeg_to_size(&photo, kb * 1024, 4000).unwrap();
        assert!(c.hit, "{kb} KB should be reachable");
        assert!(c.bytes.len() <= kb * 1024, "{kb} KB: got {} bytes", c.bytes.len());
        let back = decode(&c.bytes).unwrap();
        assert_eq!((back.width, back.height), (c.width, c.height));
        // Proportions survive any shrinking.
        let ratio = c.width as f64 / c.height as f64;
        assert!((ratio - 4.0 / 3.0).abs() < 0.02, "{kb} KB: ratio {ratio}");
    }
}

#[test]
fn compress_prefers_quality_over_shrinking() {
    let small = decode(&fixture("photo.png")).unwrap();
    let c = jpeg_to_size(&small, 50 * 1024, 4000).unwrap();
    assert!(c.hit);
    assert_eq!((c.width, c.height), (400, 300), "no need to shrink a simple picture");
    assert_eq!(c.quality, 95);
}

#[test]
fn compress_caps_huge_photos_first() {
    let big = noisy(5000, 2500);
    let c = jpeg_to_size(&big, 500 * 1024, 4000).unwrap();
    assert!(c.width <= 4000 && c.height <= 4000);
}
