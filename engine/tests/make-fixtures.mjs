// Builds the small test images the engine's tests read. Run from the repo
// root: node engine/tests/make-fixtures.mjs
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

const out = new URL('./fixtures/', import.meta.url);

// 400 x 300 picture: left half red, right half blue, so a rotation is visible.
const raw = Buffer.alloc(400 * 300 * 3);
for (let y = 0; y < 300; y++) {
  for (let x = 0; x < 400; x++) {
    const i = (y * 400 + x) * 3;
    if (x < 200) raw[i] = 220;
    else raw[i + 2] = 220;
  }
}
const base = () => sharp(raw, { raw: { width: 400, height: 300, channels: 3 } });

// A phone photo saved sideways: EXIF orientation 6 (turn 90 degrees clockwise
// to view), with a GPS position that must not survive processing.
writeFileSync(
  new URL('sideways-gps.jpg', out),
  await base()
    .jpeg({ quality: 90 })
    .withExif({ IFD0: { Make: 'TestPhone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '6/1 27/1 0/1' } })
    .withMetadata({ orientation: 6 })
    .toBuffer(),
);
writeFileSync(new URL('photo.png', out), await base().png().toBuffer());
writeFileSync(new URL('photo.tiff', out), await base().tiff({ compression: 'lzw' }).toBuffer());
writeFileSync(new URL('photo.webp', out), await base().webp({ quality: 80 }).toBuffer());
writeFileSync(new URL('photo.gif', out), await base().gif().toBuffer());
// Transparent logo.
writeFileSync(
  new URL('logo.png', out),
  await sharp({ create: { width: 64, height: 64, channels: 4, background: { r: 0, g: 128, b: 0, alpha: 0.5 } } }).png().toBuffer(),
);
console.log('fixtures written');
