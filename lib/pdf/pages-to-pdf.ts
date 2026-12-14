import { MAX_FONT_CHARS, chooseFont, fontKey, fontRouteUrl, parseCssColor, wordsOf, type FontChoice } from './fonts';

/**
 * Turns the editor's laid-out pages into a real PDF in the browser: text is
 * drawn word by word at the position the editor placed it, in the same font
 * (embedded, so it stays selectable and searchable), with table borders,
 * shading, highlights, underlines and pictures. Nothing is uploaded; only the
 * set of characters used is sent to Google Fonts to fetch the font files.
 */

type Lib = typeof import('@cantoo/pdf-lib');
type PDFFont = import('@cantoo/pdf-lib').PDFFont;

interface Rgb {
  r: number;
  g: number;
  b: number;
  a: number;
}

type Op =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; color: Rgb }
  | { kind: 'image'; x: number; y: number; w: number; h: number; src: string }
  | { kind: 'text'; x: number; baseline: number; w: number; size: number; text: string; font: string; color: Rgb };

interface CapturedPage {
  /** Points. */
  width: number;
  height: number;
  ops: Op[];
}

const PX_TO_PT = 0.75;

export interface PdfExportOptions {
  title?: string;
  onProgress?: (step: 'pages' | 'fonts' | 'writing', done: number, total: number) => void;
  /** Injected in tests. */
  fetchImpl?: typeof fetch;
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Long documents only draw pages near the screen; bring each into view and wait. */
async function ensureRendered(page: HTMLElement): Promise<void> {
  const ready = () => !!page.querySelector('.layout-paragraph, .layout-table, img, .layout-page-content > *');
  if (ready()) return;
  page.scrollIntoView({ block: 'center' });
  const deadline = performance.now() + 2000;
  while (!ready() && performance.now() < deadline) await nextFrame();
}

let measureCtx: CanvasRenderingContext2D | null = null;
function ascentPx(style: CSSStyleDeclaration): number {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  const size = parseFloat(style.fontSize) || 16;
  if (!measureCtx) return size * 0.8;
  measureCtx.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
  const metrics = measureCtx.measureText('Hg');
  return metrics.fontBoundingBoxAscent || metrics.actualBoundingBoxAscent || size * 0.8;
}

function visible(style: CSSStyleDeclaration) {
  return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) !== 0;
}

/** Reads one page into drawing operations, in points from the page's top-left. */
function capturePage(page: HTMLElement, fonts: Map<string, { choice: FontChoice; chars: Set<string> }>): CapturedPage {
  const box = page.getBoundingClientRect();
  const scale = box.width / (page.offsetWidth || box.width) || 1;
  const toPt = (v: number) => (v / scale) * PX_TO_PT;
  const ops: Op[] = [];

  // Shading, table borders, rules and highlights, in painting order.
  for (const el of page.querySelectorAll<HTMLElement>('*')) {
    const style = getComputedStyle(el);
    if (!visible(style)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const x = toPt(r.left - box.left);
    const y = toPt(r.top - box.top);
    const w = toPt(r.width);
    const h = toPt(r.height);
    const bg = parseCssColor(style.backgroundColor);
    if (bg && bg.a > 0.02 && !(bg.r > 0.995 && bg.g > 0.995 && bg.b > 0.995)) ops.push({ kind: 'rect', x, y, w, h, color: bg });
    for (const side of ['Top', 'Right', 'Bottom', 'Left'] as const) {
      const width = parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`));
      const kind = style.getPropertyValue(`border-${side.toLowerCase()}-style`);
      const color = parseCssColor(style.getPropertyValue(`border-${side.toLowerCase()}-color`));
      if (!(width > 0) || kind === 'none' || kind === 'hidden' || !color || color.a < 0.02) continue;
      const t = toPt(width);
      if (side === 'Top') ops.push({ kind: 'rect', x, y, w, h: t, color });
      if (side === 'Bottom') ops.push({ kind: 'rect', x, y: y + h - t, w, h: t, color });
      if (side === 'Left') ops.push({ kind: 'rect', x, y, w: t, h, color });
      if (side === 'Right') ops.push({ kind: 'rect', x: x + w - t, y, w: t, h, color });
    }
    if (el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0) {
      ops.push({ kind: 'image', x, y, w, h, src: el.currentSrc || el.src });
    } else if (el instanceof HTMLCanvasElement && el.width > 0) {
      try {
        ops.push({ kind: 'image', x, y, w, h, src: el.toDataURL('image/png') });
      } catch {
        // A canvas with cross-origin content can't be read.
      }
    }
  }

  // Text, word by word, so justified lines and font differences can't drift.
  const walker = page.ownerDocument.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  const range = page.ownerDocument.createRange();
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const parent = node.parentElement;
    if (!parent || !node.data.trim()) continue;
    const style = getComputedStyle(parent);
    if (!visible(style)) continue;
    const color = parseCssColor(style.color) ?? { r: 0, g: 0, b: 0, a: 1 };
    if (color.a < 0.02) continue;
    const choice = chooseFont(style.fontFamily, style.fontWeight, style.fontStyle);
    const key = fontKey(choice);
    const entry = fonts.get(key) ?? { choice, chars: new Set<string>() };
    fonts.set(key, entry);
    const sizePx = parseFloat(style.fontSize) || 16;
    const ascent = ascentPx(style);
    const decoration = style.textDecorationLine;

    for (const { word, start, end } of wordsOf(node.data)) {
      range.setStart(node, start);
      range.setEnd(node, end);
      const r = range.getBoundingClientRect();
      if (r.width === 0) continue;
      for (const ch of word) entry.chars.add(ch);
      const x = toPt(r.left - box.left);
      const baseline = toPt(r.top - box.top + ascent);
      ops.push({ kind: 'text', x, baseline, w: toPt(r.width), size: toPt(sizePx), text: word, font: key, color });
      if (/underline/.test(decoration)) ops.push({ kind: 'rect', x, y: baseline + toPt(sizePx) * 0.12, w: toPt(r.width), h: Math.max(0.5, toPt(sizePx) * 0.06), color });
      if (/line-through/.test(decoration)) ops.push({ kind: 'rect', x, y: baseline - toPt(sizePx) * 0.28, w: toPt(r.width), h: Math.max(0.5, toPt(sizePx) * 0.06), color });
    }
  }
  range.detach();

  return { width: toPt(box.width), height: toPt(box.height), ops };
}

async function imageBytes(src: string, fetchImpl: typeof fetch): Promise<{ bytes: Uint8Array; kind: 'png' | 'jpg' } | null> {
  try {
    const bytes = new Uint8Array(await (await fetchImpl(src)).arrayBuffer());
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return { bytes, kind: 'png' };
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return { bytes, kind: 'jpg' };
    // Other formats (GIF, WebP, SVG…): redraw through a canvas as PNG.
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d')!.drawImage(img, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    return blob ? { bytes: new Uint8Array(await blob.arrayBuffer()), kind: 'png' } : null;
  } catch {
    return null;
  }
}

async function loadFontFile(choice: FontChoice, chars: string, fetchImpl: typeof fetch): Promise<Uint8Array | null> {
  try {
    const res = await fetchImpl(fontRouteUrl(choice, chars));
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

async function fallbackFont(choice: FontChoice, fetchImpl: typeof fetch): Promise<Uint8Array | null> {
  const file = `DejaVuSans${choice.weight >= 600 ? (choice.italic ? '-BoldOblique' : '-Bold') : choice.italic ? '-Oblique' : ''}.ttf`;
  try {
    const res = await fetchImpl(`/fonts/${file}`);
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

/** Builds a PDF from the editor's rendered pages (`.layout-page`). */
export async function pagesToPdf(root: HTMLElement, options: PdfExportOptions = {}): Promise<Uint8Array> {
  const pages = Array.from(root.querySelectorAll<HTMLElement>('.layout-page'));
  if (pages.length === 0) throw new Error('No pages to export.');

  const scroller = (pages[0].closest('[class*="scroll"]') as HTMLElement | null) ?? null;
  const scrollTop = scroller?.scrollTop ?? 0;
  const fonts = new Map<string, { choice: FontChoice; chars: Set<string> }>();
  const captured: CapturedPage[] = [];
  try {
    for (const [i, page] of pages.entries()) {
      await ensureRendered(page);
      captured.push(capturePage(page, fonts));
      options.onProgress?.('pages', i + 1, pages.length);
    }
  } finally {
    if (scroller) scroller.scrollTop = scrollTop;
  }

  return writePdf(captured, fonts, options);
}

/** Lay out a professional CV at print width in a script-disabled document. */
export async function templateToPdf(html: string, title: string): Promise<Uint8Array> {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0;pointer-events:none';
  const loaded = new Promise<void>((resolve) => { frame.onload = () => resolve(); });
  frame.srcdoc = html;
  document.body.appendChild(frame);
  try {
    await loaded;
    const doc = frame.contentDocument;
    if (!doc) throw new Error('Could not lay out the CV.');
    await doc.fonts.ready;
    const fonts = new Map<string, { choice: FontChoice; chars: Set<string> }>();
    const full = capturePage(doc.documentElement, fonts);
    if (!full.width || !full.ops.some((op) => op.kind === 'text')) throw new Error('The CV has no visible text to export.');
    const height = full.width * 297 / 210;
    const total = Math.max(full.height, doc.documentElement.scrollHeight * PX_TO_PT);
    const pages: CapturedPage[] = [];
    for (let top = 0; top < total - 1; ) {
      let bottom = top + height;
      // Break before a line of text that would straddle two sheets.
      for (const op of full.ops) {
        if (op.kind === 'text' && op.baseline > bottom && op.baseline - op.size < bottom && op.baseline - op.size > top + height / 2) {
          bottom = op.baseline - op.size;
        }
      }
      const ops: Op[] = [];
      for (const op of full.ops) {
        if (op.kind === 'text') {
          if (op.baseline > top && op.baseline <= bottom) ops.push({ ...op, baseline: op.baseline - top });
        } else if (op.kind === 'rect') {
          const start = Math.max(top, op.y);
          const end = Math.min(bottom, op.y + op.h);
          if (end > start) ops.push({ ...op, y: start - top, h: end - start });
        } else if (op.y >= top && op.y < bottom) {
          ops.push({ ...op, y: op.y - top });
        }
      }
      pages.push({ width: full.width, height, ops });
      top = bottom;
    }
    return await writePdf(pages, fonts, { title });
  } finally {
    frame.remove();
  }
}

async function writePdf(captured: CapturedPage[], fonts: Map<string, { choice: FontChoice; chars: Set<string> }>, options: PdfExportOptions) {
  const fetchImpl = options.fetchImpl ?? fetch.bind(window);
  const lib: Lib = await import('@cantoo/pdf-lib');
  const pdf = await lib.PDFDocument.create();
  const { create } = await import('fontkit');
  pdf.registerFontkit({ create } as never);
  if (options.title) pdf.setTitle(options.title);
  pdf.setCreator('Eazitool');

  const embedded = new Map<string, PDFFont>();
  let fontsDone = 0;
  for (const [key, { choice, chars }] of fonts) {
    const text = Array.from(chars).slice(0, MAX_FONT_CHARS).join('');
    const bytes = (await loadFontFile(choice, text, fetchImpl)) ?? (await fallbackFont(choice, fetchImpl));
    let font: PDFFont | null = null;
    if (bytes) {
      try {
        font = await pdf.embedFont(bytes, { subset: true });
      } catch {
        font = null;
      }
    }
    font ??= await pdf.embedFont(choice.serif ? lib.StandardFonts.TimesRoman : lib.StandardFonts.Helvetica);
    embedded.set(key, font);
    options.onProgress?.('fonts', ++fontsDone, fonts.size);
  }

  const images = new Map<string, Awaited<ReturnType<typeof pdf.embedPng>> | null>();
  for (const [i, page] of captured.entries()) {
    const out = pdf.addPage([page.width, page.height]);
    const H = page.height;
    for (const op of page.ops) {
      if (op.kind === 'rect') {
        out.drawRectangle({ x: op.x, y: H - op.y - op.h, width: op.w, height: op.h, color: lib.rgb(op.color.r, op.color.g, op.color.b), opacity: op.color.a });
      } else if (op.kind === 'image') {
        if (!images.has(op.src)) {
          const data = await imageBytes(op.src, fetchImpl);
          images.set(op.src, data ? await (data.kind === 'png' ? pdf.embedPng(data.bytes) : pdf.embedJpg(data.bytes)).catch(() => null) : null);
        }
        const image = images.get(op.src);
        if (image) out.drawImage(image, { x: op.x, y: H - op.y - op.h, width: op.w, height: op.h });
      } else {
        const font = embedded.get(op.font)!;
        let text = op.text;
        let natural: number;
        try {
          natural = font.widthOfTextAtSize(text, op.size);
        } catch {
          // The fallback standard font can't encode this word: keep what it can.
          text = Array.from(text).filter((ch) => {
            try {
              font.encodeText(ch);
              return true;
            } catch {
              return false;
            }
          }).join('');
          if (!text) continue;
          natural = font.widthOfTextAtSize(text, op.size);
        }
        // Stretch to the width the editor gave the word, so lines end where they did.
        const stretch = natural > 0 && text.length > 1 ? Math.min(2, Math.max(0.5, op.w / natural)) : 1;
        const fit = Math.abs(stretch - 1) > 0.01;
        if (fit) out.pushOperators(lib.pushGraphicsState(), lib.setCharacterSqueeze(Math.round(stretch * 1000) / 10));
        out.drawText(text, { x: op.x, y: H - op.baseline, size: op.size, font, color: lib.rgb(op.color.r, op.color.g, op.color.b), opacity: op.color.a });
        if (fit) out.pushOperators(lib.popGraphicsState());
      }
    }
    options.onProgress?.('writing', i + 1, captured.length);
  }
  return pdf.save();
}
