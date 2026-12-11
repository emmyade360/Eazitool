import { join } from 'node:path';
import PDFDocument from 'pdfkit';

const FONT_DIR = join(process.cwd(), 'public/fonts');

type Draw = (doc: PDFKit.PDFDocument) => void;

/** Builds a PDF in memory with the bundled DejaVu fonts registered as R/B/I/BI. */
export async function makePdf(draw: Draw, options: PDFKit.PDFDocumentOptions = {}): Promise<Uint8Array> {
  const doc = new PDFDocument({ size: 'A4', margin: 72, ...options });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<void>((resolve, reject) => {
    doc.on('end', resolve);
    doc.on('error', reject);
  });
  doc.registerFont('R', join(FONT_DIR, 'DejaVuSans.ttf'));
  doc.registerFont('B', join(FONT_DIR, 'DejaVuSans-Bold.ttf'));
  doc.registerFont('I', join(FONT_DIR, 'DejaVuSans-Oblique.ttf'));
  doc.registerFont('BI', join(FONT_DIR, 'DejaVuSans-BoldOblique.ttf'));
  draw(doc);
  doc.end();
  await done;
  return new Uint8Array(Buffer.concat(chunks));
}

/** A two-page Nigerian CV exercising headings, styles, bullets and wrapping. */
export function sampleCvPdf() {
  return makePdf((doc) => {
    doc.font('B').fontSize(22).text('Adéọlá Ògúnlẹ́yẹ', { align: 'center' });
    doc.font('R').fontSize(10.5).text('adeola@example.com | +234 801 234 5678 | Lagos, Nigeria', { align: 'center' });
    doc.moveDown(1.2);
    doc.font('B').fontSize(13).text('PROFESSIONAL SUMMARY');
    doc.moveDown(0.3);
    doc.font('R').fontSize(10.5).text(
      'Data analyst with four years of experience turning messy banking and fintech data into decisions. ' +
        'Comfortable owning reporting end to end, from SQL pipelines to executive dashboards, and explaining ' +
        'results to non-technical stakeholders in Lagos and Nairobi.',
    );
    doc.moveDown(0.8);
    doc.font('B').fontSize(13).text('EXPERIENCE');
    doc.moveDown(0.3);
    doc.font('B').fontSize(10.5).text('Data Analyst, ', { continued: true }).font('I').text('Paystack', { continued: true }).font('R').text(' — 2021 to Present');
    doc.font('R').text('• Built Power BI dashboards used weekly by 40 managers');
    doc.text('• Automated the monthly ₦2.4bn settlement reconciliation, saving 3 days per cycle');
    doc.addPage();
    doc.font('B').fontSize(13).text('EDUCATION');
    doc.moveDown(0.3);
    doc.font('R').fontSize(10.5).text('B.Sc. Statistics, University of Ìbàdàn, 2019');
  });
}
