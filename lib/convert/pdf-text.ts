import type { PageText, PositionedRun } from './pdf-layout';

/**
 * Reads positioned text runs (with font size, bold and italic) from a PDF
 * using pdf.js. Plain pdf.js code with no server dependencies, so tests and
 * tooling can use it too; lib/convert/pdf-to-docx.ts builds Word files from it.
 */

export const MAX_PDF_PAGES = 200;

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
  // pdf.js 6 never evaluates font code, so there is no eval switch to set.
  const loadingTask = pdfjs.getDocument({
    data,
    disableFontFace: true,
    useSystemFonts: false,
    // Since pdf.js 6 the font's real name (which carries Bold/Italic) is only
    // sent from the worker when extra properties are requested.
    fontExtraProperties: true,
    verbosity: 0,
  });
  const pdf = await loadingTask.promise;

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
    await loadingTask.destroy();
  }
}
