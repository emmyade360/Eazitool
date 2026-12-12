import 'server-only';
import sharp from 'sharp';
import { SHARP_INPUT_OPTIONS } from './server-limits';

function isHeicUpload(file: { name: string; type: string }): boolean {
  return file.type === 'image/heic' || file.type === 'image/heif' || /\.(heic|heif)$/i.test(file.name);
}

/**
 * The upload as bytes sharp can read. sharp's prebuilt libvips reads AVIF but
 * not HEVC-coded HEIC (what iPhones save), so those are decoded with
 * heic-convert to PNG first.
 */
export async function readableImageBuffer(buffer: Buffer, file: { name: string; type: string }): Promise<Buffer> {
  if (!isHeicUpload(file)) return buffer;
  try {
    await sharp(buffer, SHARP_INPUT_OPTIONS).metadata();
    await sharp(buffer, SHARP_INPUT_OPTIONS).resize(1, 1).toBuffer();
    return buffer;
  } catch {
    const convert = (await import('heic-convert')).default;
    return Buffer.from(await convert({ buffer, format: 'PNG' }));
  }
}
