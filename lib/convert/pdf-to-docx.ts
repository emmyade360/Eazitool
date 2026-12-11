import 'server-only';

import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, Tab, TextRun } from 'docx';
import { layoutPages, type Block, type PageText, type PositionedRun } from './pdf-layout';

/**
 * PDF → editable DOCX. Text, sizes, bold/italic, headings, bullets and
 * centring are rebuilt from the PDF's text layer (lib/convert/pdf-layout.ts),
 * so the result is real Word text, not pictures of pages.
 *
 * Returns null when the PDF has (almost) no text layer — a scan — so the
 * caller can fall back to page images and tell the user why.
 */

export const MAX_PDF_PAGES = 200;
/** Fewer characters than this per page on average means "scanned". */
const MIN_CHARS_PER_PAGE = 25;

const FAMILY_ALIASES: Array<[RegExp, string]> = [
  [/times/i, 'Times New Roman'],
  [/helvetica|arial/i, 'Arial'],
  [/calibri/i, 'Calibri'],
  [/cambria/i, 'Cambria'],
  [/georgia/i, 'Georgia'],
  [/garamond/i, 'Garamond'],
  [/verdana/i, 'Verdana'],
  [/tahoma/i, 'Tahoma'],
  [/trebuchet/i, 'Trebuchet MS'],
  [/courier/i, 'Courier New'],
  [/roboto/i, 'Roboto'],
  [/open ?sans/i, 'Open Sans'],
  [/lato/i, 'Lato'],
  [/dejavu ?sans/i, 'DejaVu Sans'],
];

/** "ABCDEF+Calibri-BoldItalic" → { family: "Calibri", bold, italic }. */
export function parsePdfFontName(raw: string | undefined): { family: string; bold: boolean; italic: boolean } {
  const name = (raw ?? '').replace(/^[A-Z]{6}\+/, '');
  const bold = /bold|black|heavy|semibold|demi/i.test(name);
  const italic = /italic|oblique/i.test(name);
  const family = FAMILY_ALIASES.find(([pattern]) => pattern.test(name))?.[1] ?? 'Calibri';
  return { family, bold, italic };
}

export class PdfTooLongError extends Error {
  constructor(readonly pages: number) {
    super(`PDF has ${pages} pages; the limit is ${MAX_PDF_PAGES}.`);
  }
}

export async function extractPdfText(data: Uint8Array): Promise<PageText[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({
    data,
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: 0,
  }).promise;

  try {
    if (pdf.numPages > MAX_PDF_PAGES) throw new PdfTooLongError(pdf.numPages);

    const pages: PageText[] = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const [, , width, height] = page.view;
      const content = await page.getTextContent();
      // Loads font objects so their real names (and so bold/italic) are known.
      await page.getOperatorList();

      const fontCache = new Map<string, ReturnType<typeof parsePdfFontName>>();
      const fontFor = (id: string) => {
        let info = fontCache.get(id);
        if (!info) {
          let name: string | undefined;
          try {
            name = (page.commonObjs.get(id) as { name?: string } | undefined)?.name;
          } catch {
            name = undefined;
          }
          info = parsePdfFontName(name ?? content.styles[id]?.fontFamily);
          fontCache.set(id, info);
        }
        return info;
      };

      const runs: PositionedRun[] = [];
      for (const item of content.items) {
        if (!('str' in item) || !item.str) continue;
        const [a, b, , d, x, y] = item.transform as number[];
        const fontSize = Math.hypot(a, b) || Math.abs(d);
        const font = fontFor(item.fontName);
        runs.push({
          text: item.str,
          x,
          y,
          width: item.width,
          fontSize,
          bold: font.bold,
          italic: font.italic,
          fontFamily: font.family,
        });
      }
      pages.push({ width, height, runs });
      page.cleanup();
    }
    return pages;
  } finally {
    await pdf.destroy();
  }
}

const HEADING: Record<string, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  heading1: HeadingLevel.HEADING_1,
  heading2: HeadingLevel.HEADING_2,
  heading3: HeadingLevel.HEADING_3,
};

const pt = (points: number) => Math.round(points * 20); // twips

function toParagraph(block: Block): Paragraph {
  const children = block.runs.flatMap((run) => {
    const text = new TextRun({
      text: run.text,
      bold: run.bold,
      italics: run.italic,
      size: Math.round(run.fontSize * 2),
      font: run.fontFamily,
    });
    return run.tabBefore ? [new TextRun({ children: [new Tab()] }), text] : [text];
  });

  return new Paragraph({
    children,
    heading: HEADING[block.kind],
    bullet: block.kind === 'bullet' ? { level: 0 } : undefined,
    alignment: block.align === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT,
    indent: block.kind !== 'bullet' && block.indent > 4 ? { left: pt(block.indent) } : undefined,
    pageBreakBefore: block.pageBreakBefore,
    spacing: {
      before: block.kind.startsWith('heading') ? 160 : 0,
      after: block.kind === 'bullet' ? 40 : 120,
    },
  });
}

export async function pdfToDocx(data: Uint8Array): Promise<Buffer | null> {
  const pages = await extractPdfText(data);
  const layout = layoutPages(pages);
  if (pages.length === 0 || layout.textCharacters < MIN_CHARS_PER_PAGE * pages.length) return null;

  const margin = Math.min(Math.max(layout.marginLeft, 36), 108);
  const doc = new Document({
    styles: {
      default: {
        document: { run: { size: Math.round(layout.bodyFontSize * 2), font: 'Calibri' } },
        // Headings keep the PDF's own run formatting; without these, Word
        // applies its built-in blue heading look and the CV changes colour.
        heading1: { run: { color: '000000' }, paragraph: { keepNext: true } },
        heading2: { run: { color: '000000' }, paragraph: { keepNext: true } },
        heading3: { run: { color: '000000' }, paragraph: { keepNext: true } },
      },
    },
    sections: [{
      properties: {
        page: {
          size: { width: pt(layout.pageWidth), height: pt(layout.pageHeight) },
          margin: { top: pt(margin), right: pt(margin), bottom: pt(margin), left: pt(margin) },
        },
      },
      children: layout.blocks.map(toParagraph),
    }],
  });

  return Packer.toBuffer(doc);
}
