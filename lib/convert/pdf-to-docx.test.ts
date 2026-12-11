import mammoth from 'mammoth';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { makePdf, sampleCvPdf } from '@/test/fixtures/make-pdf';
import { pdfToDocx } from './pdf-to-docx';
import { parsePdfFontName } from './pdf-text';

async function docxHtml(buffer: Buffer) {
  return (await mammoth.convertToHtml({ buffer })).value;
}

describe('parsePdfFontName', () => {
  it.each([
    ['ABCDEF+Calibri-BoldItalic', { family: 'Calibri', bold: true, italic: true }],
    ['TimesNewRomanPS-BoldMT', { family: 'Times New Roman', bold: true, italic: false }],
    ['Helvetica-Oblique', { family: 'Arial', bold: false, italic: true }],
    ['XYZABC+SomeFancyFont-SemiBold', { family: 'Calibri', bold: true, italic: false }],
    [undefined, { family: 'Calibri', bold: false, italic: false }],
  ])('%s', (name, expected) => {
    expect(parsePdfFontName(name)).toEqual(expected);
  });
});

describe('pdfToDocx', () => {
  it('produces an editable DOCX that Word-compatible parsers read as real text', async () => {
    const docx = await pdfToDocx(await sampleCvPdf());
    expect(docx).not.toBeNull();
    const html = await docxHtml(docx!);

    // Text, in order, with Nigerian characters intact.
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const order = ['Adéọlá Ògúnlẹ́yẹ', 'PROFESSIONAL SUMMARY', 'turning messy banking', 'EXPERIENCE', 'Paystack', '₦2.4bn', 'EDUCATION', 'Ìbàdàn'];
    let cursor = 0;
    for (const phrase of order) {
      const found = text.indexOf(phrase, cursor);
      expect(found, `"${phrase}" missing or out of order`).toBeGreaterThanOrEqual(0);
      cursor = found;
    }

    // Structure: headings, bullets, inline styles.
    expect(html).toMatch(/<h1>(<strong>)?Adéọlá Ògúnlẹ́yẹ(<\/strong>)?<\/h1>/);
    expect(html).toMatch(/<h[23]>(<strong>)?EXPERIENCE(<\/strong>)?<\/h[23]>/);
    expect(html).toMatch(/<li>Built Power BI dashboards used weekly by 40 managers<\/li>/);
    expect(html).toContain('<em>');
    expect(html).toMatch(/<strong>Data Analyst,\s?<\/strong>/);
    // The wrapped summary is one paragraph, not three.
    expect(html).toMatch(/<p>Data analyst with four years[^<]*Nairobi\.<\/p>/);
  });

  it('keeps the PDF page breaks and page size', async () => {
    const docx = await pdfToDocx(await sampleCvPdf());
    const zip = await JSZip.loadAsync(docx!);
    const xml = await zip.file('word/document.xml')!.async('string');
    const styles = await zip.file('word/styles.xml')!.async('string');
    // Headings are black, not Word's default blue.
    expect(styles).toMatch(/w:styleId="Heading1"[\s\S]*?<w:color w:val="000000"\/>/);
    expect(xml.match(/<w:pageBreakBefore\/>/g)).toHaveLength(1);
    // A4 = 595.28 × 841.89 pt = 11906 × 16838 twips.
    expect(xml).toMatch(/w:w="11906"/);
    expect(xml).toMatch(/w:h="16838"/);
  });

  it('returns null for a scanned PDF with no text layer', async () => {
    const sharp = (await import('sharp')).default;
    const scan = await sharp({ create: { width: 400, height: 560, channels: 3, background: '#f4f1ea' } }).jpeg().toBuffer();
    const pdf = await makePdf((doc) => doc.image(scan, 0, 0, { width: 595 }));
    expect(await pdfToDocx(pdf)).toBeNull();
  });

  it('rejects input that is not a PDF', async () => {
    await expect(pdfToDocx(new TextEncoder().encode('not a pdf'))).rejects.toThrow();
  });
});
