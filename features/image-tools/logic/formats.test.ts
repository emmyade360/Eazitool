import { describe, expect, it } from 'vitest';
import { detectImageFormat, isBrowserReadable, isSupportedImage } from '@/lib/image/formats';
import { CONVERT_TARGETS, defaultTargetFor, isConvertTarget, targetMatchesSource } from './formats';

describe('detectImageFormat', () => {
  it('uses the MIME type first', () => {
    expect(detectImageFormat({ name: 'photo.png', type: 'image/jpeg' })).toBe('jpeg');
    expect(detectImageFormat({ name: 'x', type: 'image/heic' })).toBe('heif');
    expect(detectImageFormat({ name: 'x', type: 'image/svg+xml' })).toBe('svg');
  });

  it('falls back to the extension when the browser gives no type (common for HEIC)', () => {
    expect(detectImageFormat({ name: 'IMG_0042.HEIC', type: '' })).toBe('heif');
    expect(detectImageFormat({ name: 'scan.tif', type: 'application/octet-stream' })).toBe('tiff');
    expect(detectImageFormat({ name: 'pic.JFIF', type: '' })).toBe('jpeg');
  });

  it('rejects anything that is not an image', () => {
    expect(detectImageFormat({ name: 'cv.pdf', type: 'application/pdf' })).toBeNull();
    expect(detectImageFormat({ name: 'noext', type: '' })).toBeNull();
    expect(isSupportedImage({ name: 'cv.pdf', type: 'application/pdf' })).toBe(false);
    expect(isSupportedImage({ name: 'IMG.heic', type: '' })).toBe(true);
  });
});

describe('conversion targets', () => {
  it('offers every output format once', () => {
    const ids = CONVERT_TARGETS.map((t) => t.id);
    expect(ids).toEqual(['jpeg', 'png', 'webp', 'avif', 'gif', 'tiff', 'heif']);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('validates ?to= values', () => {
    expect(isConvertTarget('webp')).toBe(true);
    expect(isConvertTarget('bmp')).toBe(false);
    expect(isConvertTarget(null)).toBe(false);
  });

  it('suggests JPG for everything except JPG itself', () => {
    expect(defaultTargetFor('heif')).toBe('jpeg');
    expect(defaultTargetFor('webp')).toBe('jpeg');
    expect(defaultTargetFor('png')).toBe('jpeg');
    expect(defaultTargetFor('jpeg')).toBe('png');
    expect(defaultTargetFor(null)).toBe('jpeg');
  });

  it('knows when the target is the same format', () => {
    expect(targetMatchesSource('jpeg', 'jpeg')).toBe(true);
    expect(targetMatchesSource('heif', 'heif')).toBe(true);
    expect(targetMatchesSource('png', 'jpeg')).toBe(false);
    expect(targetMatchesSource('png', null)).toBe(false);
  });
});

describe('helpers', () => {
  it('knows which formats the browser can decode', () => {
    expect(isBrowserReadable('jpeg')).toBe(true);
    expect(isBrowserReadable('heif')).toBe(false);
    expect(isBrowserReadable('tiff')).toBe(false);
  });
});

describe('task page presets', () => {
  it('accept exactly the converter’s targets', async () => {
    const { isAcceptedParam } = await import('@/lib/tasks/presets');
    for (const { id } of CONVERT_TARGETS) expect(isAcceptedParam('image-converter', 'to', id), id).toBe(true);
    expect(isAcceptedParam('image-converter', 'to', 'svg')).toBe(false);
  });
});
