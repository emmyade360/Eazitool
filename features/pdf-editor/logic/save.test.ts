import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib';
import { buildEditedPdf, hexToRgb, type UnicodeFontFile } from './save';
import { PdfPasswordError } from '@/lib/pdf/decrypt';
import { displaySize, type PdfBox } from './geometry';
import type { EditorDoc, EditorObject, ImageAsset, PageEntry, Rotation } from '../model/types';

const loadFont = (file: UnicodeFontFile) => readFile(join(process.cwd(), 'public/fonts', file)).then((b) => new Uint8Array(b));

// ── fixtures ────────────────────────────────────────────────────────────────

interface SourcePage {
  rotation?: Rotation;
  box?: PdfBox;
  label: string;
}

/** Pages each carry a label drawn at user (box.x0+40, box.y0+40) so order and rotation can be read back. */
async function makeSource(pages: SourcePage[], withForm = false) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const spec of pages) {
    const box = spec.box ?? [0, 0, 595, 842];
    const page = doc.addPage([box[2], box[3]]);
    page.setMediaBox(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    page.drawText(spec.label, { x: box[0] + 40, y: box[1] + 40, size: 14, font });
    if (spec.rotation) page.setRotation(degrees(spec.rotation));
  }
  if (withForm) {
    const form = doc.getForm();
    const page = doc.getPage(0);
    form.createTextField('applicant.name').addToPage(page, { x: 50, y: 700, width: 250, height: 24 });
    form.createCheckBox('agree').addToPage(page, { x: 50, y: 660, width: 16, height: 16 });
    const radio = form.createRadioGroup('gender');
    radio.addOptionToPage('male', page, { x: 50, y: 620, width: 14, height: 14 });
    radio.addOptionToPage('female', page, { x: 100, y: 620, width: 14, height: 14 });
    const dropdown = form.createDropdown('state');
    dropdown.addOptions(['Lagos', 'Abuja', 'Oyo']);
    dropdown.addToPage(page, { x: 50, y: 580, width: 150, height: 20 });
  }
  return doc.save();
}

function entriesFor(pages: SourcePage[]): PageEntry[] {
  return pages.map((spec, index) => {
    const box = spec.box ?? [0, 0, 595, 842];
    const { width, height } = displaySize(box, spec.rotation ?? 0);
    return { id: `p${index}`, source: index, rotation: 0, width, height };
  });
}

function doc(pages: PageEntry[], objects: EditorObject[] = [], fields: EditorDoc['fields'] = {}): EditorDoc {
  return { pages, objects, fields };
}

// ── readers ─────────────────────────────────────────────────────────────────

interface ReadItem {
  str: string;
  /** Baseline origin in display points (page shown with its final rotation). */
  x: number;
  y: number;
  upright: boolean;
}

async function readPdf(bytes: Uint8Array) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: bytes.slice(), verbosity: 0 });
  const pdf = await task.promise;
  const pages: { rotation: number; width: number; height: number; items: ReadItem[]; text: string }[] = [];
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const page = await pdf.getPage(n);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items: ReadItem[] = [];
    for (const item of content.items) {
      if (!('str' in item) || !item.str) continue;
      const t = pdfjs.Util.transform(viewport.transform, item.transform as number[]);
      items.push({ str: item.str, x: t[4], y: t[5], upright: t[0] > 0 && Math.abs(t[1]) < 1e-6 });
    }
    pages.push({
      rotation: page.rotate,
      width: viewport.width,
      height: viewport.height,
      items,
      text: items.map((i) => i.str).join(' '),
    });
  }
  await task.destroy();
  return pages;
}

/** Renders page `n` (1-based) at 1px per point and returns an RGB sampler in display coordinates. */
async function renderPage(bytes: Uint8Array, n: number) {
  const { pdf } = await import('pdf-to-img');
  const document = await pdf(Buffer.from(bytes), { scale: 1 });
  const png = await document.getPage(n);
  await document.destroy();
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return {
    width: info.width,
    height: info.height,
    at(x: number, y: number): [number, number, number] {
      const i = (Math.round(y) * info.width + Math.round(x)) * 3;
      return [data[i], data[i + 1], data[i + 2]];
    },
  };
}

const isRed = ([r, g, b]: number[]) => r > 200 && g < 60 && b < 60;
const isBlue = ([r, g, b]: number[]) => b > 200 && r < 60 && g < 60;
const isWhite = ([r, g, b]: number[]) => r > 240 && g > 240 && b > 240;

async function solidPng(color: [number, number, number], w = 40, h = 20, splitColor?: [number, number, number]): Promise<ImageAsset> {
  const pixels = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const c = splitColor && x >= w / 2 ? splitColor : color;
      pixels.set(c, (y * w + x) * 3);
    }
  }
  const bytes = await sharp(pixels, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
  return { bytes: new Uint8Array(bytes), kind: 'png', width: w, height: h };
}

// ── tests ───────────────────────────────────────────────────────────────────

describe('hexToRgb', () => {
  it('parses colours and falls back to black', () => {
    expect(hexToRgb('#ff0000')).toEqual([1, 0, 0]);
    expect(hexToRgb('#00FF00')).toEqual([0, 1, 0]);
    expect(hexToRgb('nonsense')).toEqual([0, 0, 0]);
  });
});

describe('buildEditedPdf — text', () => {
  it('writes added text where it was placed, upright, on an ordinary page', async () => {
    const pages: SourcePage[] = [{ label: 'Page one' }];
    const bytes = await makeSource(pages);
    const out = await buildEditedPdf({
      bytes,
      doc: doc(entriesFor(pages), [
        { id: 't1', pageId: 'p0', type: 'text', x: 72, y: 100, text: 'Hello Lagos', size: 18, font: 'sans', bold: false, italic: false, color: '#000000' },
      ]),
      assets: new Map(),
      loadFont,
    });
    const [page] = await readPdf(out);
    const item = page.items.find((i) => i.str === 'Hello Lagos');
    expect(item).toBeDefined();
    expect(item!.upright).toBe(true);
    expect(item!.x).toBeCloseTo(72, 0);
    expect(item!.y).toBeCloseTo(100 + 18 * 0.95, 0);
  });

  it.each([90, 180, 270] as Rotation[])('keeps text upright and in place on a page with /Rotate %i', async (rotation) => {
    const pages: SourcePage[] = [{ label: 'Rotated', rotation, box: [10, 20, 610, 820] }];
    const bytes = await makeSource(pages);
    const out = await buildEditedPdf({
      bytes,
      doc: doc(entriesFor(pages), [
        { id: 't1', pageId: 'p0', type: 'text', x: 60, y: 150, text: 'Upright text', size: 20, font: 'serif', bold: true, italic: false, color: '#112233' },
      ]),
      assets: new Map(),
      loadFont,
    });
    const [page] = await readPdf(out);
    expect(page.rotation).toBe(rotation);
    const item = page.items.find((i) => i.str === 'Upright text')!;
    expect(item.upright).toBe(true);
    expect(item.x).toBeCloseTo(60, 0);
    expect(item.y).toBeCloseTo(150 + 20 * 0.94, 0);
  });

  it('writes multi-line text one line below the other', async () => {
    const pages: SourcePage[] = [{ label: 'x' }];
    const out = await buildEditedPdf({
      bytes: await makeSource(pages),
      doc: doc(entriesFor(pages), [
        { id: 't', pageId: 'p0', type: 'text', x: 50, y: 50, text: 'Line A\nLine B', size: 10, font: 'mono', bold: false, italic: true, color: '#000000' },
      ]),
      assets: new Map(),
      loadFont,
    });
    const [page] = await readPdf(out);
    const a = page.items.find((i) => i.str === 'Line A')!;
    const b = page.items.find((i) => i.str === 'Line B')!;
    expect(b.y - a.y).toBeCloseTo(12, 1);
    expect(b.x).toBeCloseTo(a.x, 3);
  });

  it('switches to the bundled Unicode font for Yoruba letters and the naira sign', async () => {
    const pages: SourcePage[] = [{ label: 'x' }];
    const text = 'Ọlá Adébáyọ̀ — ₦25,000 ✓';
    const out = await buildEditedPdf({
      bytes: await makeSource(pages),
      doc: doc(entriesFor(pages), [
        { id: 't', pageId: 'p0', type: 'text', x: 50, y: 50, text, size: 12, font: 'sans', bold: true, italic: false, color: '#000000' },
      ]),
      assets: new Map(),
      loadFont,
    });
    const [page] = await readPdf(out);
    expect(page.text.normalize('NFC')).toContain(text.normalize('NFC'));
    // Subset, not the whole ~750 KB font file.
    expect(out.length).toBeLessThan(60_000);
  });

  it('covers the original text with the page colour when replacing it', async () => {
    const pages: SourcePage[] = [{ label: 'OLD WORDS HERE' }];
    // Label baseline sits at user y=40 → display y = 842 - 40 = 802.
    const cover = { x: 38, y: 788, w: 140, h: 20, color: '#ffffff' };
    const before = await renderPage(await makeSource(pages), 1);
    const inkBefore = countDark(before, cover);
    expect(inkBefore).toBeGreaterThan(20);

    const out = await buildEditedPdf({
      bytes: await makeSource(pages),
      doc: doc(entriesFor(pages), [
        { id: 't', pageId: 'p0', type: 'text', x: 40, y: 400, text: 'New', size: 14, font: 'sans', bold: false, italic: false, color: '#000000', cover },
      ]),
      assets: new Map(),
      loadFont,
    });
    const after = await renderPage(out, 1);
    expect(countDark(after, cover)).toBe(0);
    expect((await readPdf(out))[0].text).toContain('New');
  });
});

function countDark(page: Awaited<ReturnType<typeof renderPage>>, r: { x: number; y: number; w: number; h: number }) {
  let dark = 0;
  for (let y = Math.ceil(r.y) + 1; y < r.y + r.h - 1; y += 1) {
    for (let x = Math.ceil(r.x) + 1; x < r.x + r.w - 1; x += 1) {
      const [red, green, blue] = page.at(x, y);
      if (red + green + blue < 300) dark += 1;
    }
  }
  return dark;
}

describe('buildEditedPdf — shapes, ink and images', () => {
  it.each([0, 90, 180, 270] as Rotation[])('paints rectangles and ink where they were drawn at /Rotate %i', async (rotation) => {
    const pages: SourcePage[] = [{ label: 'shapes', rotation }];
    const out = await buildEditedPdf({
      bytes: await makeSource(pages),
      doc: doc(entriesFor(pages), [
        { id: 'r', pageId: 'p0', type: 'rect', kind: 'shape', x: 100, y: 120, w: 80, h: 40, fill: '#ff0000', stroke: null, strokeWidth: 0, opacity: 1 },
        { id: 'i', pageId: 'p0', type: 'ink', points: [[300, 300], [400, 300]], color: '#0000ff', width: 6 },
      ]),
      assets: new Map(),
      loadFont,
    });
    const page = await renderPage(out, 1);
    expect(isRed(page.at(140, 140))).toBe(true);
    expect(isWhite(page.at(140, 200))).toBe(true);
    expect(isBlue(page.at(350, 300))).toBe(true);
    expect(isWhite(page.at(350, 320))).toBe(true);
  });

  it('blends highlights instead of hiding the text under them', async () => {
    const pages: SourcePage[] = [{ label: 'x' }];
    const out = await buildEditedPdf({
      bytes: await makeSource(pages),
      doc: doc(entriesFor(pages), [
        { id: 'h', pageId: 'p0', type: 'rect', kind: 'highlight', x: 10, y: 10, w: 100, h: 30, fill: '#ffeb3b', stroke: null, strokeWidth: 0, opacity: 0.4 },
      ]),
      assets: new Map(),
      loadFont,
    });
    const [r, g, b] = (await renderPage(out, 1)).at(50, 25);
    expect(r).toBeGreaterThan(230);
    expect(g).toBeGreaterThan(230);
    expect(b).toBeLessThan(220);
  });

  it.each([0, 90, 270] as Rotation[])('places images upright, not mirrored or turned, at /Rotate %i', async (rotation) => {
    const pages: SourcePage[] = [{ label: 'img', rotation }];
    const asset = await solidPng([255, 0, 0], 40, 20, [0, 0, 255]);
    const out = await buildEditedPdf({
      bytes: await makeSource(pages),
      doc: doc(entriesFor(pages), [{ id: 'im', pageId: 'p0', type: 'image', x: 100, y: 100, w: 200, h: 100, assetId: 'a1' }]),
      assets: new Map([['a1', asset]]),
      loadFont,
    });
    const page = await renderPage(out, 1);
    expect(isRed(page.at(140, 150))).toBe(true); // left half
    expect(isBlue(page.at(260, 150))).toBe(true); // right half
    expect(isWhite(page.at(200, 220))).toBe(true); // below the image
  });
});

describe('buildEditedPdf — pages', () => {
  const three: SourcePage[] = [{ label: 'Alpha page' }, { label: 'Bravo page' }, { label: 'Charlie page' }];

  it('reorders, deletes, duplicates and rotates pages', async () => {
    const [a, b, c] = entriesFor(three);
    const out = await buildEditedPdf({
      bytes: await makeSource(three),
      doc: doc([
        { ...c, rotation: 90 },
        a,
        { ...a, id: 'a-copy' },
      ], [
        { id: 't', pageId: 'a-copy', type: 'text', x: 50, y: 50, text: 'only on the copy', size: 12, font: 'sans', bold: false, italic: false, color: '#000000' },
      ]),
      assets: new Map(),
      loadFont,
    });
    void b;
    const pages = await readPdf(out);
    expect(pages.map((p) => p.text.split(' ')[0])).toEqual(['Charlie', 'Alpha', 'Alpha']);
    expect(pages[0].rotation).toBe(90);
    expect(pages[1].rotation).toBe(0);
    expect(pages[1].text).not.toContain('only on the copy');
    expect(pages[2].text).toContain('only on the copy');
  });

  it('adds blank pages of the requested size and draws on them', async () => {
    const [a] = entriesFor(three);
    const out = await buildEditedPdf({
      bytes: await makeSource(three),
      doc: doc([a, { id: 'blank', source: null, rotation: 0, width: 300, height: 400 }], [
        { id: 't', pageId: 'blank', type: 'text', x: 20, y: 20, text: 'Notes', size: 12, font: 'sans', bold: false, italic: false, color: '#000000' },
      ]),
      assets: new Map(),
      loadFont,
    });
    const pages = await readPdf(out);
    expect(pages).toHaveLength(2);
    expect(pages[1].width).toBeCloseTo(300);
    expect(pages[1].height).toBeCloseTo(400);
    const item = pages[1].items.find((i) => i.str === 'Notes')!;
    expect(item.y).toBeCloseTo(20 + 12 * 0.95, 0);
  });

  it('adds the user rotation on top of the page’s own rotation', async () => {
    const pages: SourcePage[] = [{ label: 'x', rotation: 270 }];
    const [entry] = entriesFor(pages);
    const out = await buildEditedPdf({
      bytes: await makeSource(pages),
      doc: doc([{ ...entry, rotation: 180 }]),
      assets: new Map(),
      loadFont,
    });
    expect((await readPdf(out))[0].rotation).toBe(90);
  });
});

describe('buildEditedPdf — forms', () => {
  const one: SourcePage[] = [{ label: 'Form page' }];

  it('fills text, checkbox, radio and dropdown fields', async () => {
    const out = await buildEditedPdf({
      bytes: await makeSource(one, true),
      doc: doc(entriesFor(one), [], {
        'applicant.name': 'Chiamaka Obi',
        agree: true,
        gender: 'female',
        state: 'Abuja',
      }),
      assets: new Map(),
      loadFont,
    });
    const form = (await PDFDocument.load(out)).getForm();
    expect(form.getTextField('applicant.name').getText()).toBe('Chiamaka Obi');
    expect(form.getCheckBox('agree').isChecked()).toBe(true);
    expect(form.getRadioGroup('gender').getSelected()).toBe('female');
    expect(form.getDropdown('state').getSelected()).toEqual(['Abuja']);
  });

  it('accepts Unicode in text fields', async () => {
    const out = await buildEditedPdf({
      bytes: await makeSource(one, true),
      doc: doc(entriesFor(one), [], { 'applicant.name': 'Ọlá Ẹ̀ṣọ́' }),
      assets: new Map(),
      loadFont,
    });
    const form = (await PDFDocument.load(out)).getForm();
    expect(form.getTextField('applicant.name').getText()).toBe('Ọlá Ẹ̀ṣọ́');
  });

  it('flattens fields into page content when asked', async () => {
    const out = await buildEditedPdf({
      bytes: await makeSource(one, true),
      doc: doc(entriesFor(one), [], { 'applicant.name': 'Flat Name' }),
      assets: new Map(),
      loadFont,
      flattenForms: true,
    });
    const reloaded = await PDFDocument.load(out);
    expect(reloaded.getForm().getFields()).toHaveLength(0);
    expect((await readPdf(out))[0].text).toContain('Flat Name');
  });

  it('ignores unknown field names and invalid choices instead of failing', async () => {
    const out = await buildEditedPdf({
      bytes: await makeSource(one, true),
      doc: doc(entriesFor(one), [], { nope: 'x', state: 'Kano', gender: 'other' }),
      assets: new Map(),
      loadFont,
    });
    const form = (await PDFDocument.load(out)).getForm();
    expect(form.getDropdown('state').getSelected()).toEqual([]);
  });

  it('still saves after deleting the page that holds the form', async () => {
    const two: SourcePage[] = [{ label: 'Form page' }, { label: 'Second page' }];
    const [, second] = entriesFor(two);
    const out = await buildEditedPdf({
      bytes: await makeSource(two, true),
      doc: doc([second], [], { 'applicant.name': 'x' }),
      assets: new Map(),
      loadFont,
      flattenForms: true,
    });
    const pages = await readPdf(out);
    expect(pages).toHaveLength(1);
    expect(pages[0].text).toContain('Second page');
  });
});

describe('buildEditedPdf — protected files', () => {
  async function encrypted(userPassword: string, useObjectStreams = true) {
    const pages: SourcePage[] = [{ label: 'Secret page' }];
    const source = await PDFDocument.load(await makeSource(pages));
    source.encrypt({ userPassword, ownerPassword: 'owner-secret' });
    return { bytes: await source.save({ useObjectStreams }), pages };
  }

  it.each([true, false])('edits a permissions-only PDF and writes an unencrypted copy (xref streams: %s)', async (streams) => {
    const { bytes, pages } = await encrypted('', streams);
    const out = await buildEditedPdf({
      bytes,
      doc: doc(entriesFor(pages), [
        { id: 't', pageId: 'p0', type: 'text', x: 50, y: 50, text: 'Edit survives', size: 12, font: 'sans', bold: false, italic: false, color: '#000000' },
      ]),
      assets: new Map(),
      loadFont,
    });
    expect((await PDFDocument.load(out)).isEncrypted).toBe(false);
    const [page] = await readPdf(out);
    expect(page.text).toContain('Secret page');
    expect(page.text).toContain('Edit survives');
  });

  it('asks for the password when one is required, and opens with it', async () => {
    const { bytes, pages } = await encrypted('letmein');
    const base = { bytes, doc: doc(entriesFor(pages)), assets: new Map(), loadFont };
    await expect(buildEditedPdf(base)).rejects.toBeInstanceOf(PdfPasswordError);
    await expect(buildEditedPdf({ ...base, password: 'wrong' })).rejects.toBeInstanceOf(PdfPasswordError);
    const out = await buildEditedPdf({ ...base, password: 'letmein' });
    expect((await readPdf(out))[0].text).toContain('Secret page');
  });
});

describe('buildEditedPdf — corrected lines keep their width', () => {
  async function widthOf(bytes: Uint8Array, str: string) {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const task = pdfjs.getDocument({ data: bytes.slice(), verbosity: 0 });
    const page = await (await task.promise).getPage(1);
    const items = (await page.getTextContent()).items.filter((i) => 'str' in i && i.str === str) as Array<{ width: number }>;
    await task.destroy();
    return items[0]?.width ?? 0;
  }

  it('stretches the replacement text horizontally with Tz, and still reads as text', async () => {
    const pages: SourcePage[] = [{ label: 'x' }];
    const text = (scaleX?: number) =>
      ({ id: 't', pageId: 'p0', type: 'text', x: 50, y: 100, text: 'Corrected amount 45,000', size: 12, font: 'sans', bold: false, italic: false, color: '#000000', scaleX }) as const;
    const build = async (scaleX?: number) =>
      buildEditedPdf({ bytes: await makeSource(pages), doc: doc(entriesFor(pages), [text(scaleX)]), assets: new Map(), loadFont });
    const plain = await widthOf(await build(), 'Corrected amount 45,000');
    const narrow = await widthOf(await build(0.8), 'Corrected amount 45,000');
    expect(plain).toBeGreaterThan(0);
    expect(narrow / plain).toBeCloseTo(0.8, 2);
  });
});

describe('buildEditedPdf — colour sanity', () => {
  it('draws whiteout in the chosen colour', async () => {
    const pages: SourcePage[] = [{ label: 'x' }];
    const out = await buildEditedPdf({
      bytes: await makeSource(pages),
      doc: doc(entriesFor(pages), [
        { id: 'w', pageId: 'p0', type: 'rect', kind: 'whiteout', x: 0, y: 0, w: 595, h: 842, fill: '#0000ff', stroke: null, strokeWidth: 0, opacity: 1 },
      ]),
      assets: new Map(),
      loadFont,
    });
    expect(isBlue((await renderPage(out, 1)).at(300, 400))).toBe(true);
    void rgb;
  });
});
