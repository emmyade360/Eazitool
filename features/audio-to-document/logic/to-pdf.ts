import type { Block, Inline } from './markdown';

/**
 * Builds a PDF from the parsed blocks, in the browser: A4 pages with
 * headings, paragraphs, lists and tables, wrapped to the page, with page
 * numbers. DejaVu Sans is embedded (only the letters used), so Yoruba, Igbo
 * and Hausa marks and the Naira sign print correctly and the text stays
 * selectable.
 */

type Lib = typeof import('@cantoo/pdf-lib');
type PDFFont = import('@cantoo/pdf-lib').PDFFont;
type PDFPage = import('@cantoo/pdf-lib').PDFPage;

export type FontStyle = 'regular' | 'bold' | 'italic' | 'boldItalic';

export const FONT_FILES: Record<FontStyle, string> = {
  regular: 'DejaVuSans.ttf',
  bold: 'DejaVuSans-Bold.ttf',
  italic: 'DejaVuSans-Oblique.ttf',
  boldItalic: 'DejaVuSans-BoldOblique.ttf',
};

export interface PdfOptions {
  /** Reads a font from /fonts. Injected in tests. */
  loadFont?: (file: string) => Promise<Uint8Array>;
}

async function fetchFont(file: string): Promise<Uint8Array> {
  const res = await fetch(`/fonts/${file}`);
  if (!res.ok) throw new Error(`Could not load the font ${file}.`);
  return new Uint8Array(await res.arrayBuffer());
}

const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = { x: 56, top: 64, bottom: 64 };
const CONTENT_WIDTH = PAGE.width - MARGIN.x * 2;
const SIZE = { h1: 20, h2: 15, h3: 12.5, body: 11, note: 9.5, footer: 8.5 };
const LEADING = 1.45;
const INK = { text: [0.09, 0.11, 0.16], muted: [0.39, 0.45, 0.53], rule: [0.75, 0.75, 0.75], shade: [0.94, 0.95, 0.97] } as const;

interface Word {
  text: string;
  style: FontStyle;
  /** A space comes before this word on the line. */
  space: boolean;
}

const styleOf = (part: Inline, forceBold = false): FontStyle =>
  part.bold || forceBold ? (part.italic ? 'boldItalic' : 'bold') : part.italic ? 'italic' : 'regular';

/** Splits inline runs into words that keep their style. */
export function wordsOf(parts: Inline[], forceBold = false): Word[] {
  const words: Word[] = [];
  let pendingSpace = false;
  for (const part of parts) {
    const style = styleOf(part, forceBold);
    // Keep printable characters only: control characters can't be drawn.
    const text = part.text.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
    const pieces = text.split(/(\s+)/);
    for (const piece of pieces) {
      if (!piece) continue;
      if (/^\s+$/.test(piece)) {
        pendingSpace = true;
        continue;
      }
      // Words glued to the previous run ("**bold**,") stay glued.
      words.push({ text: piece, style, space: pendingSpace && words.length > 0 });
      pendingSpace = false;
    }
  }
  return words;
}

type Measure = (text: string, style: FontStyle, size: number) => number;

/** Greedy line filling; words longer than a line are broken by letter. */
export function wrapWords(words: Word[], width: number, size: number, measure: Measure): Word[][] {
  const lines: Word[][] = [];
  let line: Word[] = [];
  let used = 0;
  const space = (style: FontStyle) => measure(' ', style, size);

  const push = (word: Word) => {
    const w = measure(word.text, word.style, size);
    const gap = line.length && word.space ? space(word.style) : 0;
    if (line.length && used + gap + w > width) {
      lines.push(line);
      line = [];
      used = 0;
      push({ ...word, space: false });
      return;
    }
    if (!line.length && w > width) {
      // Break an over-long word (a web address, say) across lines.
      let cut = word.text.length - 1;
      while (cut > 1 && measure(word.text.slice(0, cut), word.style, size) > width) cut--;
      line.push({ ...word, text: word.text.slice(0, cut), space: false });
      lines.push(line);
      line = [];
      used = 0;
      push({ ...word, text: word.text.slice(cut), space: false });
      return;
    }
    line.push(word);
    used += gap + w;
  };

  for (const word of words) push(word);
  if (line.length) lines.push(line);
  return lines;
}

export async function blocksToPdf(blocks: Block[], meta: { title: string; note?: string }, options: PdfOptions = {}): Promise<Uint8Array> {
  const lib: Lib = await import('@cantoo/pdf-lib');
  const { create } = await import('fontkit');
  const pdf = await lib.PDFDocument.create();
  pdf.registerFontkit({ create } as never);
  pdf.setTitle(meta.title);
  pdf.setCreator('Eazitool');

  const load = options.loadFont ?? fetchFont;
  const fonts = {} as Record<FontStyle, PDFFont>;
  for (const style of Object.keys(FONT_FILES) as FontStyle[]) {
    fonts[style] = await pdf.embedFont(await load(FONT_FILES[style]), { subset: true });
  }
  const measure: Measure = (text, style, size) => fonts[style].widthOfTextAtSize(text, size);
  const color = (c: readonly number[]) => lib.rgb(c[0], c[1], c[2]);

  let page: PDFPage = pdf.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - MARGIN.top;

  const newPage = () => {
    page = pdf.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - MARGIN.top;
  };
  const ensure = (height: number) => {
    if (y - height < MARGIN.bottom) newPage();
  };

  const drawLine = (line: Word[], x: number, size: number, ink: readonly number[] = INK.text) => {
    let cursor = x;
    for (const [i, word] of line.entries()) {
      if (i > 0 && word.space) cursor += measure(' ', word.style, size);
      page.drawText(word.text, { x: cursor, y, size, font: fonts[word.style], color: color(ink) });
      cursor += measure(word.text, word.style, size);
    }
  };

  /** Wrapped text from the current position; returns nothing, moves `y` down. */
  const text = (parts: Inline[], { size, x = MARGIN.x, width = CONTENT_WIDTH, bold = false, ink = INK.text, after = size * 0.6 }: { size: number; x?: number; width?: number; bold?: boolean; ink?: readonly number[]; after?: number }) => {
    const lineHeight = size * LEADING;
    for (const line of wrapWords(wordsOf(parts, bold), width, size, measure)) {
      ensure(lineHeight);
      y -= size;
      drawLine(line, x, size, ink);
      y -= lineHeight - size;
    }
    y -= after;
  };

  if (meta.note) text([{ text: meta.note, italic: true }], { size: SIZE.note, ink: INK.muted, after: 14 });

  for (const block of blocks) {
    switch (block.type) {
      case 'heading': {
        const size = block.level === 1 ? SIZE.h1 : block.level === 2 ? SIZE.h2 : SIZE.h3;
        // Keep a heading with at least two lines of what follows.
        ensure(size * LEADING + SIZE.body * LEADING * 2 + 8);
        y -= block.level === 1 ? 2 : 8;
        text(block.text, { size, bold: true, after: size * 0.45 });
        break;
      }
      case 'paragraph':
        text(block.text, { size: SIZE.body, after: SIZE.body * 0.7 });
        break;
      case 'bullets':
      case 'numbered': {
        const indent = block.type === 'bullets' ? 14 : 20;
        block.items.forEach((item, i) => {
          ensure(SIZE.body * LEADING);
          const marker = block.type === 'bullets' ? '•' : `${i + 1}.`;
          page.drawText(marker, { x: MARGIN.x + 2, y: y - SIZE.body, size: SIZE.body, font: fonts.regular, color: color(INK.text) });
          text(item, { size: SIZE.body, x: MARGIN.x + indent, width: CONTENT_WIDTH - indent, after: 3 });
        });
        y -= SIZE.body * 0.5;
        break;
      }
      case 'table': {
        const columns = Math.max(block.header.length, ...block.rows.map((r) => r.length), 1);
        const cellWidth = CONTENT_WIDTH / columns;
        const pad = 5;
        const size = columns > 4 ? 9 : 10;
        const lineHeight = size * LEADING;
        const row = (cells: Inline[][], header: boolean) => {
          const wrapped = Array.from({ length: columns }, (_, c) => wrapWords(wordsOf(cells[c] ?? [], header), cellWidth - pad * 2, size, measure));
          const height = Math.max(...wrapped.map((lines) => lines.length), 1) * lineHeight + pad * 2;
          ensure(height);
          const top = y;
          if (header) page.drawRectangle({ x: MARGIN.x, y: top - height, width: CONTENT_WIDTH, height, color: color(INK.shade) });
          wrapped.forEach((lines, c) => {
            const left = MARGIN.x + c * cellWidth;
            page.drawRectangle({ x: left, y: top - height, width: cellWidth, height, borderColor: color(INK.rule), borderWidth: 0.6 });
            y = top - pad;
            for (const line of lines) {
              y -= size;
              drawLine(line, left + pad, size);
              y -= lineHeight - size;
            }
          });
          y = top - height;
        };
        if (block.header.length) row(block.header, true);
        for (const cells of block.rows) row(cells, false);
        y -= 12;
        break;
      }
    }
  }

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    const label = `${meta.title.slice(0, 70)}  ·  Page ${i + 1} of ${pages.length}`;
    p.drawText(label, { x: MARGIN.x, y: 32, size: SIZE.footer, font: fonts.regular, color: color(INK.muted) });
  });

  return pdf.save();
}
