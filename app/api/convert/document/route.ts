import { NextRequest, NextResponse } from 'next/server';
import { join } from 'node:path';
import {
  BODY_LIMITS,
  RATE_LIMITS,
  checkRateLimit,
  exceedsBodyLimit,
  payloadTooLarge,
  readBodyWithinLimit,
  tooManyRequests,
} from '@/lib/rate-limit';
import { attachmentDisposition } from '@/lib/http/content-disposition';
import { UserFacingError, errorResponse } from '@/lib/http/errors';
import { docxToPdf } from '@/lib/convert/docx-to-pdf';
import { pdfToDocx } from '@/lib/convert/pdf-to-docx';
import { MAX_PDF_PAGES, PdfTooLongError } from '@/lib/convert/pdf-text';

export const runtime = 'nodejs';
export const maxDuration = 60;

const DEFAULT_MAX_UPLOAD_MB = 4;
const MAX_UPLOAD_MB = Number.parseFloat(process.env.DOCUMENT_CONVERTER_MAX_MB ?? '') || DEFAULT_MAX_UPLOAD_MB;
const MAX_UPLOAD_BYTES = Math.floor(MAX_UPLOAD_MB * 1024 * 1024);
/** Scanned PDFs are rendered to page images; cap pages to bound memory. */
const MAX_SCANNED_PAGES = 30;
const UNICODE_FONT = join(process.cwd(), 'public/fonts/DejaVuSans.ttf');

type RenderedPage = { data: Buffer; width: number; height: number; scale: number };

const PDF_RENDER_SCALE = 2;

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

async function pdfPagesToImages(buffer: Buffer): Promise<RenderedPage[]> {
  const { pdf } = await import('pdf-to-img');
  const sharp = (await import('sharp')).default;

  const pageIterator = await pdf(buffer, { scale: PDF_RENDER_SCALE });
  const pages: RenderedPage[] = [];

  if (pageIterator.length > MAX_SCANNED_PAGES) {
    throw new UserFacingError(`Scanned PDFs can have at most ${MAX_SCANNED_PAGES} pages.`, 413);
  }

  for await (const pageBuffer of pageIterator) {
    const fixedBuffer = await sharp(pageBuffer).withIccProfile('srgb').png().toBuffer();
    const meta = await sharp(fixedBuffer).metadata();
    pages.push({
      data: fixedBuffer,
      width: meta.width ?? 1240,
      height: meta.height ?? 1754,
      scale: PDF_RENDER_SCALE,
    });
  }

  return pages;
}

/** Scanned PDF → DOCX with one full-page image per page (no text layer to edit). */
async function scannedPdfToDocx(buffer: Buffer): Promise<Buffer> {
  const { Document, ImageRun, Packer, Paragraph, SectionType } = await import('docx');
  let pages: RenderedPage[];
  try {
    pages = await pdfPagesToImages(buffer);
  } catch (error) {
    if (error instanceof UserFacingError) throw error;
    throw new UserFacingError('This PDF could not be rendered. It may be damaged.', 422, { cause: error });
  }
  if (pages.length === 0) throw new UserFacingError('The PDF does not contain any pages.', 422);

  const doc = new Document({
    sections: pages.map((page) => {
      // PDF pages use 72 points per inch; DOCX page sizes use twips (1/20 pt)
      // and image sizes use CSS pixels (96 per inch).
      const widthPt = page.width / page.scale;
      const heightPt = page.height / page.scale;
      return {
        properties: {
          type: SectionType.NEXT_PAGE,
          page: {
            size: { width: Math.round(widthPt * 20), height: Math.round(heightPt * 20) },
            margin: { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0, gutter: 0 },
          },
        },
        children: [
          new Paragraph({
            spacing: { before: 0, after: 0, line: 0 },
            children: [
              new ImageRun({
                data: page.data,
                transformation: { width: Math.round(widthPt * (96 / 72)), height: Math.round(heightPt * (96 / 72)) },
                type: 'png',
              }),
            ],
          }),
        ],
      };
    }),
  });
  return Packer.toBuffer(doc);
}

async function parsePDFText(buffer: Buffer): Promise<string> {
  const { default: PDFParser } = await import('pdf2json');

  return new Promise<string>((resolve, reject) => {
    const parser = new PDFParser(null, true);
    const cleanup = () => { parser.removeAllListeners(); parser.destroy(); };

    parser.on('pdfParser_dataError', (error) => {
      cleanup();
      reject('parserError' in error ? error.parserError : error);
    });

    parser.on('pdfParser_dataReady', () => {
      const rawText = parser
        .getRawTextContent()
        .replace(/\r\n----------------Page \(\d+\) Break----------------\r\n/g, '\n\n')
        .replace(/\r\n/g, '\n')
        .trim();
      cleanup();
      resolve(rawText);
    });

    parser.parseBuffer(buffer);
  });
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {

  if (exceedsBodyLimit(req, BODY_LIMITS.media)) {
    return payloadTooLarge('Upload is too large.');
  }

  const rateLimit = await checkRateLimit(req, RATE_LIMITS.media);
  if (!rateLimit.ok) {
    return tooManyRequests(rateLimit.retryAfterSec, 'Too many conversions. Try again shortly.');
  }

  const limited = await readBodyWithinLimit(req, BODY_LIMITS.media);
  if (!limited) {
    return payloadTooLarge('Upload is too large.');
  }
  try {
    const form = await limited.formData();
    const file = form.get('file') as File | null;
    const from = (form.get('from') as string | null)?.toLowerCase();
    const to = (form.get('to') as string | null)?.toLowerCase();

    if (!file || !from || !to) {
      return NextResponse.json({ error: 'Missing file, from, or to parameter' }, { status: 400 });
    }

    const VALID_MIME: Record<string, Set<string>> = {
      pdf: new Set(['application/pdf']),
      docx: new Set([DOCX_MIME]),
      txt: new Set(['text/plain']),
    };

    if (from === 'docx' && (file.type === 'application/msword' || /\.doc$/i.test(file.name))) {
      return NextResponse.json(
        { error: 'Old .doc files are not supported. Open it in Word or Google Docs and save as .docx, then try again.' },
        { status: 415 },
      );
    }

    const allowed = VALID_MIME[from];
    if (allowed && !allowed.has(file.type)) {
      return NextResponse.json(
        { error: `Expected a ${from.toUpperCase()} file but received "${file.type || 'unknown type'}".` },
        { status: 415 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    if (buffer.byteLength > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: `File too large. Please upload a file smaller than ${MAX_UPLOAD_MB} MB.` },
        { status: 413 }
      );
    }

    // ── PDF → DOCX ──────────────────────────────────────────────────────────

    if (from === 'pdf' && to === 'docx') {
      const safeName = file.name.replace(/\.pdf$/i, '') + '.docx';
      let editable: Buffer | null;
      try {
        editable = await pdfToDocx(new Uint8Array(buffer));
      } catch (error) {
        if (error instanceof PdfTooLongError) {
          throw new UserFacingError(`This PDF has ${error.pages} pages. The limit is ${MAX_PDF_PAGES}.`, 413);
        }
        throw new UserFacingError('We could not read this PDF. It may be damaged or password-protected.', 422, { cause: error });
      }

      if (editable) {
        return new NextResponse(new Uint8Array(editable), {
          headers: {
            'Content-Type': DOCX_MIME,
            'Content-Disposition': attachmentDisposition(safeName),
            'X-Conversion-Mode': 'editable',
          },
        });
      }

      // No text layer: a scanned PDF. Keep each page as an image so nothing is
      // lost, and tell the client the text is not editable.
      const scanned = await scannedPdfToDocx(buffer);
      return new NextResponse(new Uint8Array(scanned), {
        headers: {
          'Content-Type': DOCX_MIME,
          'Content-Disposition': attachmentDisposition(safeName),
          'X-Conversion-Mode': 'scanned',
        },
      });
    }

    // ── PDF → TXT ───────────────────────────────────────────────────────────

    if (from === 'pdf' && to === 'txt') {
      const text = await parsePDFText(buffer);
      const safeName = file.name.replace(/\.pdf$/i, '') + '.txt';

      return new NextResponse(text, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Disposition': attachmentDisposition(safeName),
        },
      });
    }

    // ── DOCX → PDF ──────────────────────────────────────────────────────────

    if (from === 'docx' && to === 'pdf') {
      let pdfBuffer: Buffer;
      try {
        const result = await docxToPdf(buffer);
        pdfBuffer = result.pdf;
        if (result.warnings.length) console.warn('[convert/document] docx→pdf warnings:', result.warnings.slice(0, 5));
      } catch (error) {
        throw new UserFacingError('We could not read this DOCX file. It may be damaged or password-protected.', 422, { cause: error });
      }
      const safeName = file.name.replace(/\.docx$/i, '') + '.pdf';

      return new NextResponse(new Uint8Array(pdfBuffer), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': attachmentDisposition(safeName),
        },
      });
    }

    // ── TXT → PDF ───────────────────────────────────────────────────────────

    if (from === 'txt' && to === 'pdf') {
      const PDFDocument = (await import('pdfkit')).default;
      const text = buffer.toString('utf-8');

      const chunks: Buffer[] = [];
      const doc = new PDFDocument({ margin: 72, size: 'A4' });
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));

      await new Promise<void>((resolve, reject) => {
        doc.on('end', resolve);
        doc.on('error', reject);
        doc.registerFont('body', UNICODE_FONT);
        doc.fontSize(11).font('body').text(text, { lineGap: 4 });
        doc.end();
      });

      const pdfBuffer = Buffer.concat(chunks);
      const safeName = file.name.replace(/\.txt$/i, '') + '.pdf';

      return new NextResponse(new Uint8Array(pdfBuffer), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': attachmentDisposition(safeName),
        },
      });
    }

    // ── DOCX → TXT ─────────────────────────────────────────────────────────

    if (from === 'docx' && to === 'txt') {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      const safeName = file.name.replace(/\.docx?$/i, '') + '.txt';

      return new NextResponse(result.value || '', {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Disposition': attachmentDisposition(safeName),
        },
      });
    }

    // ── TXT → DOCX ─────────────────────────────────────────────────────────

    if (from === 'txt' && to === 'docx') {
      const { Document, Packer, Paragraph, TextRun } = await import('docx');
      const text = buffer.toString('utf-8');
      const lines = text.split('\n').filter((l) => l.trim());

      const doc = new Document({
        sections: [{
          properties: {},
          children: lines.length
            ? lines.map((line) => new Paragraph({ children: [new TextRun({ text: line, size: 24 })] }))
            : [new Paragraph({ children: [new TextRun('(empty document)')] })],
        }],
      });

      const docxBuffer = await Packer.toBuffer(doc);
      const safeName = file.name.replace(/\.txt$/i, '') + '.docx';

      return new NextResponse(new Uint8Array(docxBuffer), {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': attachmentDisposition(safeName),
        },
      });
    }

    return NextResponse.json(
      { error: `Conversion from ${from} to ${to} is not supported` },
      { status: 400 }
    );

  } catch (error) {
    return errorResponse(error, { context: 'convert/document', fallback: 'Could not convert this document. It may be damaged, password-protected or in an unsupported format.' });
  }
}
