import 'server-only';

import { join } from 'node:path';
import type { ChildNode, Element } from 'domhandler';
import { parseDocument } from 'htmlparser2';
import mammoth from 'mammoth';
import PDFDocument from 'pdfkit';

/**
 * DOCX → PDF without LibreOffice or a browser, so it runs on Vercel.
 *
 * mammoth reads the document's structure (headings, paragraphs, bold/italic/
 * underline, links, nested lists, tables, images) and pdfkit lays it out with
 * the bundled DejaVu fonts, which cover Yoruba, Igbo and Hausa letters and
 * ₦. The text in the PDF is real, selectable text. Exact Word layout (columns,
 * text boxes, floating shapes) is not reproduced — see the Rust/typst engine
 * planned for that.
 */

const FONT_DIR = join(process.cwd(), 'public/fonts');
const FONTS = {
  regular: join(FONT_DIR, 'DejaVuSans.ttf'),
  bold: join(FONT_DIR, 'DejaVuSans-Bold.ttf'),
  italic: join(FONT_DIR, 'DejaVuSans-Oblique.ttf'),
  boldItalic: join(FONT_DIR, 'DejaVuSans-BoldOblique.ttf'),
};

const BODY_SIZE = 10.5;
const HEADING_SIZES: Record<string, number> = { h1: 20, h2: 16, h3: 13.5, h4: 12, h5: 11, h6: 10.5 };
const MARGIN = 64;
const LIST_INDENT = 18;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export interface DocxToPdfResult {
  pdf: Buffer;
  /** Content mammoth could not map (e.g. text boxes), for logging. */
  warnings: string[];
}

interface Segment {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  link?: string;
}

interface InlineStyle {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  link?: string;
}

const isElement = (node: ChildNode): node is Element => node.type === 'tag';

function fontName(style: { bold: boolean; italic: boolean }) {
  if (style.bold && style.italic) return 'boldItalic';
  if (style.bold) return 'bold';
  if (style.italic) return 'italic';
  return 'regular';
}

/** Flattens inline markup into styled text segments. */
function collectSegments(nodes: ChildNode[], style: InlineStyle, out: Segment[] = []): Segment[] {
  for (const node of nodes) {
    if (node.type === 'text') {
      const text = node.data.replace(/\s+/g, ' ');
      if (text) out.push({ text, ...style });
      continue;
    }
    if (!isElement(node)) continue;
    const tag = node.name;
    if (tag === 'br') {
      out.push({ text: '\n', ...style });
      continue;
    }
    // Nested blocks (lists, tables, images) are laid out separately.
    if (['ul', 'ol', 'table', 'img'].includes(tag)) continue;
    collectSegments(node.children, {
      bold: style.bold || tag === 'strong' || tag === 'b',
      italic: style.italic || tag === 'em' || tag === 'i',
      underline: style.underline || tag === 'u',
      link: tag === 'a' && /^(https?:|mailto:)/i.test(node.attribs.href ?? '') ? node.attribs.href : style.link,
    }, out);
  }
  return out;
}

function trimSegments(segments: Segment[]): Segment[] {
  const result = segments.map((segment) => ({ ...segment }));
  while (result.length && !result[0].text.trim()) result.shift();
  while (result.length && !result[result.length - 1].text.trim()) result.pop();
  if (result.length) {
    result[0].text = result[0].text.trimStart();
    result[result.length - 1].text = result[result.length - 1].text.trimEnd();
  }
  return result;
}

function dataUriToBuffer(src: string | undefined): { data: Buffer; type: string } | null {
  const match = src?.match(/^data:(image\/[\w.+-]+);base64,(.+)$/);
  if (!match) return null;
  const data = Buffer.from(match[2], 'base64');
  return data.byteLength > 0 && data.byteLength <= MAX_IMAGE_BYTES ? { data, type: match[1] } : null;
}

class Renderer {
  readonly doc: PDFKit.PDFDocument;
  readonly contentWidth: number;

  constructor(doc: PDFKit.PDFDocument) {
    this.doc = doc;
    this.contentWidth = doc.page.width - MARGIN * 2;
  }

  private ensureSpace(height: number) {
    const bottom = this.doc.page.height - MARGIN;
    if (this.doc.y + height > bottom && this.doc.y > MARGIN + 1) this.doc.addPage();
  }

  /** Writes styled segments as one wrapped paragraph. */
  text(segments: Segment[], options: { size: number; x: number; width: number; bold?: boolean; gapAfter?: number }) {
    const parts = trimSegments(segments);
    const { doc } = this;
    if (parts.length === 0) {
      doc.moveDown(0.4);
      return;
    }
    doc.fontSize(options.size);
    this.ensureSpace(options.size * 1.4);
    parts.forEach((part, index) => {
      doc.font(fontName({ bold: part.bold || Boolean(options.bold), italic: part.italic }));
      const last = index === parts.length - 1;
      const textOptions: PDFKit.Mixins.TextOptions = {
        continued: !last,
        underline: part.underline || Boolean(part.link),
        link: part.link ?? null,
        width: options.width,
        lineGap: options.size * 0.25,
      };
      if (index === 0) doc.text(part.text, options.x, doc.y, textOptions);
      else doc.text(part.text, textOptions);
    });
    doc.y += options.gapAfter ?? options.size * 0.6;
    doc.x = MARGIN;
  }

  async image(element: Element, x: number, width: number) {
    const decoded = dataUriToBuffer(element.attribs.src);
    if (!decoded) return;
    const sharp = (await import('sharp')).default;
    let data = decoded.data;
    let imageWidth: number;
    let imageHeight: number;
    try {
      const input = sharp(data, { limitInputPixels: 50_000_000 });
      const meta = await input.metadata();
      if (!meta.width || !meta.height) return;
      // pdfkit embeds PNG/JPEG only; convert other raster formats.
      if (meta.format !== 'png' && meta.format !== 'jpeg') data = await input.png().toBuffer();
      imageWidth = meta.width;
      imageHeight = meta.height;
    } catch {
      return; // EMF/WMF vector art or corrupt data: skip it, keep the document.
    }
    const scale = Math.min(1, width / imageWidth, (this.doc.page.height - MARGIN * 2) / imageHeight);
    const w = imageWidth * scale;
    const h = imageHeight * scale;
    this.ensureSpace(h);
    this.doc.image(data, x, this.doc.y, { width: w, height: h });
    this.doc.y += h + 6;
  }

  async list(element: Element, depth: number) {
    const ordered = element.name === 'ol';
    let index = 0;
    for (const item of element.children.filter(isElement)) {
      if (item.name !== 'li') continue;
      index += 1;
      const x = MARGIN + LIST_INDENT * (depth + 1);
      const marker = ordered ? `${index}.` : depth % 2 === 0 ? '•' : '◦';
      const segments = collectSegments(item.children, { bold: false, italic: false, underline: false });
      this.ensureSpace(BODY_SIZE * 1.4);
      const top = this.doc.y;
      this.doc.font('regular').fontSize(BODY_SIZE).text(marker, x - 14, top, { width: 14, lineBreak: false });
      this.doc.y = top;
      this.text(segments, { size: BODY_SIZE, x, width: this.contentWidth - (x - MARGIN), gapAfter: 3 });
      for (const child of item.children.filter(isElement)) {
        if (child.name === 'ul' || child.name === 'ol') await this.list(child, depth + 1);
      }
    }
    this.doc.y += 4;
  }

  table(element: Element) {
    const { doc } = this;
    const rows = findAll(element, 'tr');
    const columnCount = Math.max(1, ...rows.map((row) => row.children.filter(isElement).filter((c) => c.name === 'td' || c.name === 'th').length));
    const columnWidth = this.contentWidth / columnCount;
    const padding = 4;
    const size = BODY_SIZE - 0.5;

    for (const row of rows) {
      const cells = row.children.filter(isElement).filter((c) => c.name === 'td' || c.name === 'th');
      const contents = cells.map((cell) => trimSegments(collectSegments(cell.children, { bold: cell.name === 'th', italic: false, underline: false })));
      doc.fontSize(size);
      const heights = contents.map((segments) => {
        const text = segments.map((s) => s.text).join('');
        doc.font(segments.some((s) => s.bold) ? 'bold' : 'regular');
        return doc.heightOfString(text || ' ', { width: columnWidth - padding * 2 }) + padding * 2;
      });
      const rowHeight = Math.max(size + padding * 2, ...heights);
      this.ensureSpace(rowHeight);
      const top = doc.y;
      contents.forEach((segments, column) => {
        const x = MARGIN + column * columnWidth;
        doc.lineWidth(0.5).strokeColor('#9ca3af').rect(x, top, columnWidth, rowHeight).stroke();
        doc.y = top + padding;
        this.text(segments, { size, x: x + padding, width: columnWidth - padding * 2, gapAfter: 0 });
      });
      doc.y = top + rowHeight;
    }
    doc.strokeColor('#000000');
    doc.y += 8;
    doc.x = MARGIN;
  }

  async block(node: ChildNode) {
    if (node.type === 'text') {
      if (node.data.trim()) this.text([{ text: node.data, bold: false, italic: false, underline: false }], { size: BODY_SIZE, x: MARGIN, width: this.contentWidth });
      return;
    }
    if (!isElement(node)) return;
    const tag = node.name;

    if (HEADING_SIZES[tag]) {
      const size = HEADING_SIZES[tag];
      this.doc.y += size * 0.4;
      this.ensureSpace(size * 3); // keep a heading with the text after it
      this.text(collectSegments(node.children, { bold: true, italic: false, underline: false }), {
        size, x: MARGIN, width: this.contentWidth, bold: true, gapAfter: size * 0.35,
      });
      return;
    }
    if (tag === 'p') {
      this.text(collectSegments(node.children, { bold: false, italic: false, underline: false }), { size: BODY_SIZE, x: MARGIN, width: this.contentWidth });
      for (const image of findAll(node, 'img')) await this.image(image, MARGIN, this.contentWidth);
      return;
    }
    if (tag === 'ul' || tag === 'ol') return this.list(node, 0);
    if (tag === 'table') return this.table(node);
    if (tag === 'img') return this.image(node, MARGIN, this.contentWidth);
    for (const child of node.children) await this.block(child);
  }
}

function findAll(root: Element, name: string): Element[] {
  const found: Element[] = [];
  const walk = (nodes: ChildNode[]) => {
    for (const node of nodes) {
      if (!isElement(node)) continue;
      if (node.name === name) found.push(node);
      // Do not descend into nested tables when collecting rows.
      if (!(name === 'tr' && node.name === 'table' && node !== root)) walk(node.children);
    }
  };
  walk(root.children);
  return found;
}

export async function docxToPdf(buffer: Buffer): Promise<DocxToPdfResult> {
  const { value: html, messages } = await mammoth.convertToHtml({ buffer });
  const root = parseDocument(html);

  const doc = new PDFDocument({ size: 'A4', margin: MARGIN, bufferPages: false, info: { Producer: 'Eazitool' } });
  doc.registerFont('regular', FONTS.regular);
  doc.registerFont('bold', FONTS.bold);
  doc.registerFont('italic', FONTS.italic);
  doc.registerFont('boldItalic', FONTS.boldItalic);
  doc.font('regular').fontSize(BODY_SIZE);

  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<void>((resolve, reject) => {
    doc.on('end', resolve);
    doc.on('error', reject);
  });

  const renderer = new Renderer(doc);
  for (const node of root.children) await renderer.block(node);
  doc.end();
  await finished;

  return {
    pdf: Buffer.concat(chunks),
    warnings: messages.filter((m) => m.type === 'warning').map((m) => m.message),
  };
}
