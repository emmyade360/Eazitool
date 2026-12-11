import 'server-only';

import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, Tab, TextRun } from 'docx';
import { layoutPages, type Block } from './pdf-layout';
import { extractPdfText } from './pdf-text';

/**
 * PDF → editable DOCX. Text, sizes, bold/italic, headings, bullets and
 * centring are rebuilt from the PDF's text layer (lib/convert/pdf-layout.ts),
 * so the result is real Word text, not pictures of pages.
 *
 * Returns null when the PDF has (almost) no text layer — a scan — so the
 * caller can fall back to page images and tell the user why.
 */

/** Fewer characters than this per page on average means "scanned". */
const MIN_CHARS_PER_PAGE = 25;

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
