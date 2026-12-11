import { describe, expect, it } from 'vitest';
import { attachmentDisposition, cleanFilename } from './content-disposition';

/** Decodes the header the way a browser does: filename* wins. */
function browserFilename(header: string): string {
  const star = header.match(/filename\*=UTF-8''([^;]+)/);
  if (star) return decodeURIComponent(star[1]);
  return header.match(/filename="([^"]*)"/)![1];
}

describe('attachmentDisposition', () => {
  const names = [
    'CV.pdf',
    'Adéọlá Ògúnlẹ́yẹ CV.pdf',
    'Chukwuemeka Ọnwụ̀ – résumé.docx',
    '简历.pdf',
    'my photo 📸.jpg',
    "o'neil (final) *v2*.png",
  ];

  it.each(names)('produces a header Response accepts and browsers decode exactly: %s', (name) => {
    const header = attachmentDisposition(name);
    expect(() => new Response('x', { headers: { 'Content-Disposition': header } })).not.toThrow();
    expect(browserFilename(header)).toBe(cleanFilename(name));
  });

  it('gives an ASCII fallback with accents folded', () => {
    expect(attachmentDisposition('Adéọlá.pdf')).toContain('filename="Adeola.pdf"');
  });

  it('cannot be used to inject header parameters or new lines', () => {
    const header = attachmentDisposition('evil";\r\nSet-Cookie: x=1.pdf');
    expect(header).not.toMatch(/[\r\n]/);
    expect(() => new Response('x', { headers: { 'Content-Disposition': header } })).not.toThrow();
    const fallback = header.match(/filename="([^"]*)"/)![1];
    expect(fallback).not.toContain('"');
  });
});

describe('cleanFilename', () => {
  it('drops directory parts', () => {
    expect(cleanFilename('../../etc/passwd')).toBe('passwd');
    expect(cleanFilename('C:\\Users\\me\\cv.pdf')).toBe('cv.pdf');
  });

  it('falls back when nothing usable is left', () => {
    expect(cleanFilename('...')).toBe('download');
    expect(cleanFilename('', 'cv')).toBe('cv');
  });

  it('truncates long names but keeps the extension', () => {
    const long = `${'a'.repeat(400)}.pdf`;
    const cleaned = cleanFilename(long);
    expect(cleaned.length).toBeLessThanOrEqual(180);
    expect(cleaned.endsWith('.pdf')).toBe(true);
  });
});
