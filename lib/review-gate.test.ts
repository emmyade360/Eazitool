import { describe, expect, it } from 'vitest';
import { toolKey } from './review-gate';

describe('review gate keys', () => {
  it('maps per-action keys to the tool, so each tool is asked once a day', () => {
    expect(toolKey('pdf-merge')).toBe('pdf-merge');
    expect(toolKey('image-converter-webp')).toBe('image-converter');
    expect(toolKey('image-resizer-compress')).toBe('image-resizer');
    expect(toolKey('cv-builder-professional-pdf')).toBe('cv-builder');
    expect(toolKey('document-converter-docx')).toBe('document-converter');
  });

  it('leaves unknown keys alone', () => {
    expect(toolKey('something-else')).toBe('something-else');
  });
});
