import { describe, expect, it } from 'vitest';
import { DEFAULT_TARGET, detectDocFormat, isDocFormat } from './formats';

describe('document formats', () => {
  it('detects the format from MIME type or extension', () => {
    expect(detectDocFormat({ name: 'cv.PDF', type: '' })).toBe('pdf');
    expect(detectDocFormat({ name: 'x', type: 'application/pdf' })).toBe('pdf');
    expect(detectDocFormat({ name: 'letter.docx', type: '' })).toBe('docx');
    expect(detectDocFormat({ name: 'notes.txt', type: 'text/plain' })).toBe('txt');
    expect(detectDocFormat({ name: 'old.doc', type: 'application/msword' })).toBeNull();
  });

  it('suggests the usual target and never the same format', () => {
    for (const [from, to] of Object.entries(DEFAULT_TARGET)) expect(from).not.toBe(to);
    expect(DEFAULT_TARGET.pdf).toBe('docx');
  });

  it('validates query values', () => {
    expect(isDocFormat('docx')).toBe(true);
    expect(isDocFormat('doc')).toBe(false);
    expect(isDocFormat(null)).toBe(false);
  });
});

describe('task page presets', () => {
  it('accept exactly the converter’s formats', async () => {
    const { isAcceptedParam } = await import('@/lib/tasks/presets');
    const { DOC_FORMATS } = await import('./formats');
    for (const format of DOC_FORMATS) {
      expect(isAcceptedParam('document-converter', 'from', format)).toBe(true);
      expect(isAcceptedParam('document-converter', 'to', format)).toBe(true);
    }
    expect(isAcceptedParam('document-converter', 'to', 'doc')).toBe(false);
  });
});
