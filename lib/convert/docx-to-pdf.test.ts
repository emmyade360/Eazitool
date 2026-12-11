import {
  AlignmentType, Document, ExternalHyperlink, HeadingLevel, ImageRun, Packer, Paragraph, Table, TableCell, TableRow, TextRun,
} from 'docx';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { docxToPdf } from './docx-to-pdf';
import { extractPdfText } from './pdf-to-docx';

async function sampleDocx() {
  const png = await sharp({ create: { width: 120, height: 60, channels: 3, background: '#2563eb' } }).png().toBuffer();
  const filler = Array.from({ length: 70 }, (_, i) =>
    new Paragraph(`Filler paragraph ${i + 1} to push the document onto a second page.`));

  const doc = new Document({
    numbering: {
      config: [{ reference: 'num', levels: [{ level: 0, format: 'decimal', text: '%1.', alignment: AlignmentType.START }] }],
    },
    sections: [{
      children: [
        new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Tenancy Agreement — Ìkẹ́jà')] }),
        new Paragraph({ children: [
          new TextRun('This agreement is between '),
          new TextRun({ text: 'Chukwuemeka Ọnwụ', bold: true }),
          new TextRun(' and '),
          new TextRun({ text: 'Adéọlá Properties Ltd', italics: true }),
          new TextRun(' for ₦1,500,000 per annum.'),
        ] }),
        new Paragraph({ children: [new ExternalHyperlink({ link: 'https://eazitool.com', children: [new TextRun('eazitool.com')] })] }),
        new Paragraph({ text: 'Rent is paid yearly', bullet: { level: 0 } }),
        new Paragraph({ text: 'Service charge is separate', bullet: { level: 1 } }),
        new Paragraph({ text: 'First numbered clause', numbering: { reference: 'num', level: 0 } }),
        new Table({ rows: [
          new TableRow({ children: [new TableCell({ children: [new Paragraph('Item')] }), new TableCell({ children: [new Paragraph('Amount')] })] }),
          new TableRow({ children: [new TableCell({ children: [new Paragraph('Caution fee')] }), new TableCell({ children: [new Paragraph('₦150,000')] })] }),
        ] }),
        new Paragraph({ children: [new ImageRun({ data: png, transformation: { width: 120, height: 60 }, type: 'png' })] }),
        ...filler,
        new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun('Signatures')] }),
      ],
    }],
  });
  return Packer.toBuffer(doc);
}

describe('docxToPdf', () => {
  it('converts structure and text faithfully, with selectable Unicode text', async () => {
    const { pdf } = await docxToPdf(await sampleDocx());
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');

    const pages = await extractPdfText(new Uint8Array(pdf));
    expect(pages.length).toBeGreaterThanOrEqual(2);

    const text = pages.flatMap((p) => p.runs.map((r) => r.text)).join(' ').replace(/\s+/g, ' ');
    const order = [
      'Tenancy Agreement — Ìkẹ́jà', 'Chukwuemeka Ọnwụ', 'Adéọlá Properties Ltd', '₦1,500,000',
      'eazitool.com', 'Rent is paid yearly', 'Service charge is separate', 'First numbered clause',
      'Caution fee', '₦150,000', 'Filler paragraph 70', 'Signatures',
    ];
    let cursor = 0;
    for (const phrase of order) {
      const found = text.indexOf(phrase, cursor);
      expect(found, `"${phrase}" missing or out of order`).toBeGreaterThanOrEqual(0);
      cursor = found;
    }
    // Markers for bullets, the nested bullet and the numbered item.
    expect(text).toMatch(/• Rent is paid yearly/);
    expect(text).toMatch(/◦ Service charge/);
    expect(text).toMatch(/1\. First numbered clause/);
  });

  it('uses bold and italic fonts where the document does', async () => {
    const { pdf } = await docxToPdf(await sampleDocx());
    const runs = (await extractPdfText(new Uint8Array(pdf))).flatMap((p) => p.runs);
    const find = (s: string) => runs.find((r) => r.text.includes(s))!;
    expect(find('Tenancy Agreement').bold).toBe(true);
    expect(find('Tenancy Agreement').fontSize).toBeGreaterThan(find('Rent is paid').fontSize);
    expect(find('Chukwuemeka').bold).toBe(true);
    expect(find('Adéọlá Properties').italic).toBe(true);
    expect(find('This agreement').bold).toBe(false);
  });

  it('embeds images and keeps links clickable', async () => {
    const { pdf } = await docxToPdf(await sampleDocx());
    const raw = pdf.toString('latin1');
    expect(raw).toMatch(/\/Subtype \/Image/);
    expect(raw).toContain('(https://eazitool.com)');
  });

  it('draws table cells side by side', async () => {
    const { pdf } = await docxToPdf(await sampleDocx());
    const runs = (await extractPdfText(new Uint8Array(pdf))).flatMap((p) => p.runs);
    const item = runs.find((r) => r.text === 'Caution fee')!;
    const amount = runs.find((r) => r.text === '₦150,000')!;
    expect(Math.abs(item.y - amount.y)).toBeLessThan(1);
    expect(amount.x).toBeGreaterThan(item.x + 100);
  });

  it('rejects a file that is not a DOCX', async () => {
    await expect(docxToPdf(Buffer.from('definitely not a zip'))).rejects.toThrow();
  });
});
