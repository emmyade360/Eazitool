import { describe, expect, it } from 'vitest';
import { baseName, formatBytes, sizeChange } from './format';

describe('format helpers', () => {
  it('formats sizes and changes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(50 * 1024)).toBe('50.0 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.00 MB');
    expect(sizeChange(1000, 380)).toBe('62% smaller');
    expect(sizeChange(1000, 2400)).toBe('140% larger');
    expect(sizeChange(1000, 1000)).toBe('same size');
  });

  it('strips the extension for output names', () => {
    expect(baseName('My Photo.final.jpg')).toBe('My Photo.final');
    expect(baseName('.png', 'image')).toBe('image');
  });
});
