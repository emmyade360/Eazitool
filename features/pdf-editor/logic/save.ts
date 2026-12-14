import type {
  PDFDocument as PDFDocumentType,
  PDFFont,
  PDFImage,
  PDFPage,
} from '@cantoo/pdf-lib';
import type {
  EditorDoc,
  EditorObject,
  FontFamily,
  ImageAsset,
  PageEntry,
  Rotation,
} from '../model/types';
import { BASELINE_FACTOR, LINE_HEIGHT } from '../model/types';
import { displayRectToUser, displayToUser, normalizeRotation, type PdfBox } from './geometry';
import { openForEditing } from '@/lib/pdf/decrypt';
import { loadStandardFontMetrics, removeTextInRects } from './strip-text';

export type UnicodeFontFile =
  | 'DejaVuSans.ttf'
  | 'DejaVuSans-Bold.ttf'
  | 'DejaVuSans-Oblique.ttf'
  | 'DejaVuSans-BoldOblique.ttf';

export interface SaveOptions {
  bytes: Uint8Array;
  password?: string;
  doc: EditorDoc;
  assets: ReadonlyMap<string, ImageAsset>;
  /** Supplies DejaVu font files for text the standard PDF fonts can't encode. */
  loadFont: (file: UnicodeFontFile) => Promise<Uint8Array>;
  /** Bake form fields into the page so they can no longer be changed. */
  flattenForms?: boolean;
}

export class EditorSaveError extends Error {}

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

type Lib = typeof import('@cantoo/pdf-lib');

/** Variant index: 0 regular, 1 bold, 2 italic, 3 bold italic. */
function variantIndex(bold: boolean, italic: boolean) {
  return (bold ? 1 : 0) + (italic ? 2 : 0);
}

class FontBook {
  private standard = new Map<string, PDFFont>();
  private unicode = new Map<string, PDFFont>();
  private fontkitRegistered = false;

  constructor(
    private lib: Lib,
    private pdf: PDFDocumentType,
    private loadFont: SaveOptions['loadFont'],
  ) {}

  private async standardFont(family: FontFamily, bold: boolean, italic: boolean) {
    const { StandardFonts } = this.lib;
    const table: Record<FontFamily, string[]> = {
      sans: [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique, StandardFonts.HelveticaBoldOblique],
      serif: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic, StandardFonts.TimesRomanBoldItalic],
      mono: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique],
    };
    const name = table[family][variantIndex(bold, italic)];
    let font = this.standard.get(name);
    if (!font) {
      font = await this.pdf.embedFont(name);
      this.standard.set(name, font);
    }
    return font;
  }

  async unicodeFont(bold: boolean, italic: boolean) {
    const files: UnicodeFontFile[] = [
      'DejaVuSans.ttf',
      'DejaVuSans-Bold.ttf',
      'DejaVuSans-Oblique.ttf',
      'DejaVuSans-BoldOblique.ttf',
    ];
    const file = files[variantIndex(bold, italic)];
    let font = this.unicode.get(file);
    if (!font) {
      if (!this.fontkitRegistered) {
        // Upstream fontkit, not @pdf-lib/fontkit: this pdf-lib fork calls the
        // v2+ subsetting API, which the old fork crashes on.
        const { create } = await import('fontkit');
        this.pdf.registerFontkit({ create });
        this.fontkitRegistered = true;
      }
      font = await this.pdf.embedFont(await this.loadFont(file), { subset: true });
      this.unicode.set(file, font);
    }
    return font;
  }

  /** Standard font when it can encode the text, otherwise DejaVu. */
  async fontFor(text: string, family: FontFamily, bold: boolean, italic: boolean) {
    const standard = await this.standardFont(family, bold, italic);
    if (canEncode(standard, text)) return standard;
    return this.unicodeFont(bold, italic);
  }
}

const charsetCache = new WeakMap<PDFFont, Set<number>>();

/**
 * Whether every character has a glyph in the font. Standard PDF fonts only
 * cover Latin-1-ish WinAnsi; encodeText would silently write "?" instead.
 */
function canEncode(font: PDFFont, text: string) {
  let charset = charsetCache.get(font);
  if (!charset) {
    charset = new Set(font.getCharacterSet());
    charsetCache.set(font, charset);
  }
  for (const char of text.replace(/\s/g, '')) {
    if (!charset.has(char.codePointAt(0)!)) return false;
  }
  return true;
}

interface PageFrame {
  box: PdfBox;
  rotation: Rotation;
}

async function drawObject(
  lib: Lib,
  page: PDFPage,
  frame: PageFrame,
  object: EditorObject,
  fonts: FontBook,
  images: Map<string, PDFImage>,
  pdf: PDFDocumentType,
  assets: SaveOptions['assets'],
) {
  const { rgb, degrees, BlendMode } = lib;
  const { box, rotation } = frame;

  switch (object.type) {
    case 'rect': {
      const r = displayRectToUser(box, rotation, object);
      const fill = object.fill ? rgb(...hexToRgb(object.fill)) : undefined;
      const stroke = object.stroke ? rgb(...hexToRgb(object.stroke)) : undefined;
      page.drawRectangle({
        ...r,
        color: fill,
        opacity: fill ? object.opacity : undefined,
        borderColor: stroke,
        borderWidth: stroke ? object.strokeWidth : 0,
        borderOpacity: stroke ? object.opacity : undefined,
        blendMode: object.kind === 'highlight' ? BlendMode.Multiply : undefined,
      });
      return;
    }

    case 'ink': {
      if (object.points.length === 0) return;
      const {
        pushGraphicsState,
        popGraphicsState,
        setLineWidth,
        setLineCap,
        setLineJoin,
        LineCapStyle,
        LineJoinStyle,
        setStrokingRgbColor,
        moveTo,
        lineTo,
        stroke,
      } = lib;
      const points = object.points.map(([x, y]) => displayToUser(box, rotation, x, y));
      if (points.length === 1) points.push([points[0][0] + 0.01, points[0][1]]);
      const [r, g, b] = hexToRgb(object.color);
      page.pushOperators(
        pushGraphicsState(),
        setStrokingRgbColor(r, g, b),
        setLineWidth(object.width),
        setLineCap(LineCapStyle.Round),
        setLineJoin(LineJoinStyle.Round),
        moveTo(points[0][0], points[0][1]),
        ...points.slice(1).map(([x, y]) => lineTo(x, y)),
        stroke(),
        popGraphicsState(),
      );
      return;
    }

    case 'image': {
      const asset = assets.get(object.assetId);
      if (!asset) return;
      let image = images.get(object.assetId);
      if (!image) {
        image = asset.kind === 'png' ? await pdf.embedPng(asset.bytes) : await pdf.embedJpg(asset.bytes);
        images.set(object.assetId, image);
      }
      // Anchor at the image's display bottom-left and turn it with the page so
      // it looks upright in the viewer.
      const [x, y] = displayToUser(box, rotation, object.x, object.y + object.h);
      page.drawImage(image, { x, y, width: object.w, height: object.h, rotate: degrees(rotation) });
      return;
    }

    case 'text': {
      if (object.cover) {
        const r = displayRectToUser(box, rotation, object.cover);
        page.drawRectangle({ ...r, color: rgb(...hexToRgb(object.cover.color)), borderWidth: 0 });
      }
      const lines = object.text.split('\n');
      if (!object.text.trim()) return;
      const font = await fonts.fontFor(object.text, object.font, object.bold, object.italic);
      const color = rgb(...hexToRgb(object.color));
      const lineHeight = object.size * LINE_HEIGHT;
      const firstBaseline = object.y + object.size * BASELINE_FACTOR[object.font];
      // Tz (horizontal scaling) is text state, so it carries into drawText's own q…Q.
      const stretch = object.scaleX && Math.abs(object.scaleX - 1) > 0.005 ? object.scaleX : null;
      if (stretch) page.pushOperators(lib.pushGraphicsState(), lib.setCharacterSqueeze(Math.round(stretch * 1000) / 10));
      lines.forEach((line, index) => {
        if (!line) return;
        const [x, y] = displayToUser(box, rotation, object.x, firstBaseline + index * lineHeight);
        page.drawText(line, { x, y, size: object.size, font, color, rotate: degrees(rotation) });
      });
      if (stretch) page.pushOperators(lib.popGraphicsState());
      return;
    }
  }
}

function fillFields(lib: Lib, pdf: PDFDocumentType, fields: EditorDoc['fields']) {
  const names = Object.keys(fields);
  if (names.length === 0) return { needsUnicode: false };
  const { PDFTextField, PDFCheckBox, PDFRadioGroup, PDFDropdown, PDFOptionList } = lib;
  const form = pdf.getForm();
  let needsUnicode = false;

  for (const name of names) {
    const value = fields[name];
    let field;
    try {
      field = form.getFieldMaybe(name);
    } catch {
      field = undefined;
    }
    if (!field) continue;
    try {
      if (field instanceof PDFTextField) {
        const text = String(value);
        const max = field.getMaxLength();
        field.setText(max !== undefined ? text.slice(0, max) : text);
        if (/[^\x20-\x7e\xa0-\xff\n\r\t]/.test(text)) needsUnicode = true;
      } else if (field instanceof PDFCheckBox) {
        if (value === true || value === 'true') field.check();
        else field.uncheck();
      } else if (field instanceof PDFRadioGroup) {
        if (typeof value === 'string' && value && field.getOptions().includes(value)) field.select(value);
        else if (value === false || value === '') field.clear();
      } else if (field instanceof PDFDropdown) {
        const text = String(value);
        if (field.getOptions().includes(text) || field.isEditable()) field.select(text);
      } else if (field instanceof PDFOptionList) {
        const text = String(value);
        if (field.getOptions().includes(text)) field.select(text);
      }
    } catch {
      // A malformed field must not stop the rest of the document saving.
    }
  }
  return { needsUnicode };
}

/**
 * Puts the pages in the editor's order. Extra pages (blanks, duplicates) are
 * appended first through the normal API; then the root page tree's Kids are
 * rewritten in one go. Removing and re-adding existing pages through pdf-lib
 * corrupts the tree, and copying into a fresh document would drop the form.
 */
async function arrangePages(lib: Lib, pdf: PDFDocumentType, pages: PageEntry[]) {
  const { PDFName, PDFNumber } = lib;
  const originals = pdf.getPages();
  const used = new Set<number>();
  const result: Array<{ entry: PageEntry; page: PDFPage; blank: boolean }> = [];

  for (const entry of pages) {
    if (entry.source === null) {
      result.push({ entry, page: pdf.addPage([entry.width, entry.height]), blank: true });
      continue;
    }
    if (!originals[entry.source]) {
      throw new EditorSaveError(`Page ${entry.source + 1} is missing from the original file.`);
    }
    if (used.has(entry.source)) {
      const [copy] = await pdf.copyPages(pdf, [entry.source]);
      result.push({ entry, page: pdf.addPage(copy), blank: false });
    } else {
      used.add(entry.source);
      result.push({ entry, page: originals[entry.source], blank: false });
    }
  }

  const unchanged =
    result.length === originals.length && result.every(({ page }, index) => page === originals[index]);
  if (unchanged) return result;

  const rootRef = pdf.catalog.get(PDFName.of('Pages'));
  const root = pdf.catalog.Pages();
  if (!(rootRef instanceof lib.PDFRef)) throw new EditorSaveError('This PDF has an unusual page structure.');

  for (const { page } of result) {
    // Pages may inherit these from intermediate tree nodes that are about to
    // be bypassed, so give every page its own copy first.
    for (const key of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) {
      const name = PDFName.of(key);
      if (page.node.get(name) === undefined) {
        const inherited = page.node.getInheritableAttribute(name);
        if (inherited !== undefined) page.node.set(name, inherited);
      }
    }
    page.node.setParent(rootRef);
  }
  root.set(PDFName.of('Kids'), pdf.context.obj(result.map(({ page }) => page.ref)));
  root.set(PDFName.of('Count'), PDFNumber.of(result.length));
  return result;
}

export function pageFrame(page: PDFPage): PageFrame {
  const crop = page.getCropBox();
  const media = page.getMediaBox();
  // pdf.js displays the crop box clipped to the media box; do the same.
  const x0 = Math.max(crop.x, media.x);
  const y0 = Math.max(crop.y, media.y);
  const x1 = Math.min(crop.x + crop.width, media.x + media.width);
  const y1 = Math.min(crop.y + crop.height, media.y + media.height);
  const box: PdfBox = x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : [media.x, media.y, media.x + media.width, media.y + media.height];
  return { box, rotation: normalizeRotation(page.getRotation().angle) };
}

/**
 * Applies the editor document to the original PDF and returns the new file.
 * Runs in the browser (and in Node for tests); nothing is uploaded.
 */
export async function buildEditedPdf(options: SaveOptions): Promise<Uint8Array> {
  const lib = await import('@cantoo/pdf-lib');
  const pdf = await openForEditing(lib, options.bytes, options.password);
  const fonts = new FontBook(lib, pdf, options.loadFont);
  const images = new Map<string, PDFImage>();

  // Fields first, while every widget is still attached to its page.
  const { needsUnicode } = fillFields(lib, pdf, options.doc.fields);
  let form: ReturnType<PDFDocumentType['getForm']> | null = null;
  try {
    form = pdf.getForm();
  } catch {
    form = null;
  }
  if (form && Object.keys(options.doc.fields).length > 0) {
    try {
      if (needsUnicode) form.updateFieldAppearances(await fonts.unicodeFont(false, false));
      else form.updateFieldAppearances();
    } catch {
      // Appearance generation can fail on exotic fields; viewers regenerate them.
    }
  }
  if (options.flattenForms && form) {
    try {
      form.flatten();
    } catch {
      // Leave fields interactive rather than fail the whole save.
    }
  }

  const arranged = await arrangePages(lib, pdf, options.doc.pages);
  if (options.doc.objects.some((o) => o.type === 'text' && o.sourceKey)) await loadStandardFontMetrics();
  const byPage = new Map<string, EditorObject[]>();
  for (const object of options.doc.objects) {
    const list = byPage.get(object.pageId) ?? [];
    list.push(object);
    byPage.set(object.pageId, list);
  }

  for (const { entry, page, blank } of arranged) {
    const frame: PageFrame = blank
      ? { box: [0, 0, entry.width, entry.height], rotation: 0 }
      : pageFrame(page);
    const objects = byPage.get(entry.id) ?? [];
    if (!blank) {
      // Corrected lines: take the old wording out of the page, not just cover it.
      const corrected = objects.flatMap((o) => (o.type === 'text' && o.sourceKey && o.cover ? [displayRectToUser(frame.box, frame.rotation, o.cover)] : []));
      removeTextInRects(lib, page, corrected);
    }
    for (const object of objects) {
      await drawObject(lib, page, frame, object, fonts, images, pdf, options.assets);
    }
    if (entry.rotation) {
      page.setRotation(lib.degrees((frame.rotation + entry.rotation) % 360));
    }
  }

  return pdf.save({ useObjectStreams: true, updateFieldAppearances: false });
}
