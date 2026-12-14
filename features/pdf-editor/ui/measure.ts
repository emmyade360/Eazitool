import { CSS_FONT_STACK, LINE_HEIGHT, type FontFamily } from '../model/types';

let ctx: CanvasRenderingContext2D | null = null;

export function cssFont(font: FontFamily, sizePx: number, bold: boolean, italic: boolean) {
  return `${italic ? 'italic ' : ''}${bold ? '700 ' : '400 '}${sizePx}px ${CSS_FONT_STACK[font]}`;
}

/** Size in points of a text block as the browser will draw it. */
export function measureText(
  text: string,
  font: FontFamily,
  size: number,
  bold: boolean,
  italic: boolean,
): { w: number; h: number } {
  ctx ??= document.createElement('canvas').getContext('2d');
  const lines = text.split('\n');
  let w = 0;
  if (ctx) {
    ctx.font = cssFont(font, size, bold, italic);
    for (const line of lines) w = Math.max(w, ctx.measureText(line).width);
  } else {
    w = Math.max(...lines.map((l) => l.length)) * size * 0.55;
  }
  return { w, h: Math.max(1, lines.length) * size * LINE_HEIGHT };
}

/**
 * The stretch that makes `text`, drawn in the editor's font, as wide as the
 * original line was. Kept within ±25% so a bad width reading can't distort it.
 */
export function stretchToFit(text: string, targetWidth: number, font: FontFamily, size: number, bold: boolean, italic: boolean): number {
  const natural = measureText(text, font, size, bold, italic).w;
  if (!(natural > 0) || !(targetWidth > 0)) return 1;
  return Math.round(Math.min(1.25, Math.max(0.75, targetWidth / natural)) * 1000) / 1000;
}

/** The character position nearest to `dx` points from the start of a one-line text. */
export function caretIndexAt(
  text: string,
  dx: number,
  font: FontFamily,
  size: number,
  bold: boolean,
  italic: boolean,
  scaleX = 1,
): number {
  if (dx <= 0) return 0;
  let previous = 0;
  for (let i = 1; i <= text.length; i++) {
    const width = measureText(text.slice(0, i), font, size, bold, italic).w * scaleX;
    if (width >= dx) return dx - previous < width - dx ? i - 1 : i;
    previous = width;
  }
  return text.length;
}

const toHex = (n: number) => n.toString(16).padStart(2, '0');

export function rgbToHex(r: number, g: number, b: number) {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Background colour just outside a box on the rendered page, so an edited
 * line is covered with the page's own colour (white, cream, a table shade…).
 */
export function sampleBackground(
  canvas: HTMLCanvasElement | null,
  pxPerPt: number,
  box: { x: number; y: number; w: number; h: number },
): string {
  const c = canvas?.getContext('2d', { willReadFrequently: true });
  if (!canvas || !c) return '#ffffff';
  const points: Array<[number, number]> = [
    [box.x - 2, box.y + box.h / 2],
    [box.x + box.w + 2, box.y + box.h / 2],
    [box.x + box.w / 2, box.y - 1.5],
    [box.x + box.w / 2, box.y + box.h + 1.5],
    [box.x + 1, box.y + 1],
    [box.x + box.w - 1, box.y + box.h - 1],
  ];
  const counts = new Map<string, number>();
  for (const [x, y] of points) {
    const px = Math.round(x * pxPerPt);
    const py = Math.round(y * pxPerPt);
    if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) continue;
    const [r, g, b] = c.getImageData(px, py, 1, 1).data;
    // Quantise so anti-aliased neighbours vote together.
    const key = rgbToHex(r & 0xf0 | 0x0f, g & 0xf0 | 0x0f, b & 0xf0 | 0x0f);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best = '#ffffff';
  let bestCount = 0;
  for (const [key, count] of counts) {
    if (count > bestCount) {
      best = key;
      bestCount = count;
    }
  }
  // Near-white quantised to #ffffff-ish should be exactly white.
  return /^#f[0-9a-f]f[0-9a-f]f[0-9a-f]$/i.test(best) ? '#ffffff' : best;
}

/** Darkest colour inside a box: the text colour of an existing line. */
export function sampleInk(
  canvas: HTMLCanvasElement | null,
  pxPerPt: number,
  box: { x: number; y: number; w: number; h: number },
): string {
  const c = canvas?.getContext('2d', { willReadFrequently: true });
  if (!canvas || !c) return '#000000';
  const x = Math.max(0, Math.floor(box.x * pxPerPt));
  const y = Math.max(0, Math.floor(box.y * pxPerPt));
  const w = Math.min(canvas.width - x, Math.ceil(box.w * pxPerPt));
  const h = Math.min(canvas.height - y, Math.ceil(box.h * pxPerPt));
  if (w <= 0 || h <= 0) return '#000000';
  const data = c.getImageData(x, y, w, h).data;
  let best: [number, number, number] = [0, 0, 0];
  let bestLum = Infinity;
  for (let i = 0; i < data.length; i += 4) {
    const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    if (lum < bestLum) {
      bestLum = lum;
      best = [data[i], data[i + 1], data[i + 2]];
    }
  }
  // Anti-aliasing never reaches full ink on thin text; nudge dark greys to the
  // colour they were meant to be.
  if (bestLum > 170) return '#000000';
  return rgbToHex(...best);
}
