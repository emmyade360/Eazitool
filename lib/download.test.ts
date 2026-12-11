import { describe, expect, it } from 'vitest';
import { attachmentDisposition } from './http/content-disposition';
import { filenameFromDisposition } from './download';

describe('filenameFromDisposition', () => {
  it.each(['CV.pdf', 'Adéọlá Ògúnlẹ́yẹ CV.pdf', '简历.docx', 'photo 📸.jpg', "o'neil (final).png"])(
    'round-trips what the server sends: %s',
    (name) => {
      expect(filenameFromDisposition(attachmentDisposition(name), 'x')).toBe(name);
    },
  );

  it('reads plain and quoted filenames from other servers', () => {
    expect(filenameFromDisposition('attachment; filename=report.txt', 'x')).toBe('report.txt');
    expect(filenameFromDisposition('attachment; filename="my \\"cv\\".pdf"', 'x')).toBe('my "cv".pdf');
  });

  it('falls back when the header is missing or malformed', () => {
    expect(filenameFromDisposition(null, 'converted.pdf')).toBe('converted.pdf');
    expect(filenameFromDisposition('attachment', 'converted.pdf')).toBe('converted.pdf');
    expect(filenameFromDisposition("attachment; filename*=UTF-8''%E0%A4%A; filename=\"ok.pdf\"", 'x')).toBe('ok.pdf');
  });
});
