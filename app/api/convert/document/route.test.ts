import { Document, Packer, Paragraph, TextRun } from 'docx';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { extractPdfText } from '@/lib/convert/pdf-to-docx';
import { makePdf, sampleCvPdf } from '@/test/fixtures/make-pdf';
import { downloadName, formRequest } from '@/test/route-helpers';
import { POST } from './route';

const URL_ = 'https://eazitool.test/api/convert/document';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const blob = (data: Uint8Array | Buffer | string, type: string) =>
  new Blob([typeof data === 'string' ? data : new Uint8Array(data)], { type });

function convert(file: Blob, name: string, from: string, to: string) {
  return POST(formRequest(URL_, { file: [file, name], from, to }));
}

async function sampleDocx() {
  const doc = new Document({ sections: [{ children: [
    new Paragraph({ children: [new TextRun({ text: 'Ọmọlará Àdìsá', bold: true })] }),
    new Paragraph('Offer letter for ₦450,000 monthly.'),
  ] }] });
  return Packer.toBuffer(doc);
}

const pdfText = async (res: Response) =>
  (await extractPdfText(new Uint8Array(await res.arrayBuffer()))).flatMap((p) => p.runs.map((r) => r.text)).join(' ');

describe('POST /api/convert/document', () => {
  it('PDF → DOCX produces editable text and says so', async () => {
    const res = await convert(blob(await sampleCvPdf(), 'application/pdf'), 'Adéọlá CV.pdf', 'pdf', 'docx');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-conversion-mode')).toBe('editable');
    expect(downloadName(res)).toBe('Adéọlá CV.docx');
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(await res.arrayBuffer()) });
    expect(value).toContain('Adéọlá Ògúnlẹ́yẹ');
    expect(value).toContain('₦2.4bn');
  });

  it('PDF → DOCX falls back to page images for a scan and flags it', async () => {
    const scan = await sharp({ create: { width: 300, height: 420, channels: 3, background: '#eeeeee' } }).jpeg().toBuffer();
    const pdf = await makePdf((doc) => doc.image(scan, 0, 0, { width: 595 }));
    const res = await convert(blob(pdf, 'application/pdf'), 'scan.pdf', 'pdf', 'docx');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-conversion-mode')).toBe('scanned');
    const zip = await JSZip.loadAsync(Buffer.from(await res.arrayBuffer()));
    expect(Object.keys(zip.files).some((f) => f.startsWith('word/media/'))).toBe(true);
  });

  it('DOCX → PDF works without LibreOffice or Chromium', async () => {
    const res = await convert(blob(await sampleDocx(), DOCX), 'offer.docx', 'docx', 'pdf');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    const text = await pdfText(res);
    expect(text).toContain('Ọmọlará Àdìsá');
    expect(text).toContain('₦450,000');
  });

  it('TXT → PDF keeps Yoruba letters and ₦ (Times-Roman could not draw them)', async () => {
    const res = await convert(blob('Ẹ kú àárọ̀! Balance: ₦12,500', 'text/plain'), 'note.txt', 'txt', 'pdf');
    expect(res.status).toBe(200);
    expect(await pdfText(res)).toContain('Ẹ kú àárọ̀! Balance: ₦12,500');
  });

  it('PDF → TXT and DOCX → TXT extract text', async () => {
    const fromPdf = await convert(blob(await sampleCvPdf(), 'application/pdf'), 'cv.pdf', 'pdf', 'txt');
    expect(await fromPdf.text()).toContain('PROFESSIONAL SUMMARY');
    const fromDocx = await convert(blob(await sampleDocx(), DOCX), 'offer.docx', 'docx', 'txt');
    expect(await fromDocx.text()).toContain('Offer letter for ₦450,000');
  });

  it('TXT → DOCX produces a Word document', async () => {
    const res = await convert(blob('Line one\nLine two', 'text/plain'), 'n.txt', 'txt', 'docx');
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(await res.arrayBuffer()) });
    expect(value).toContain('Line one');
    expect(value).toContain('Line two');
  });

  it('rejects legacy .doc with instructions', async () => {
    const res = await convert(blob('binary', 'application/msword'), 'old.doc', 'docx', 'pdf');
    expect(res.status).toBe(415);
    expect((await res.json()).error).toMatch(/save as \.docx/);
  });

  it('rejects a mismatched file type', async () => {
    const res = await convert(blob('hello', 'text/plain'), 'x.pdf', 'pdf', 'docx');
    expect(res.status).toBe(415);
  });

  it('gives a readable error for a corrupt PDF or DOCX', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const badPdf = await convert(blob('%PDF-1.4 garbage', 'application/pdf'), 'bad.pdf', 'pdf', 'docx');
    expect(badPdf.status).toBe(422);
    expect((await badPdf.json()).error).toMatch(/could not read this PDF/);
    const badDocx = await convert(blob('not a zip', DOCX), 'bad.docx', 'docx', 'pdf');
    expect(badDocx.status).toBe(422);
    expect((await badDocx.json()).error).toMatch(/could not read this DOCX/);
  });
});
