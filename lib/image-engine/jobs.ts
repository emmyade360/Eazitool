/**
 * What the in-browser image engine can be asked to do, and the small pure
 * helpers around it. Shared by the worker and the page side; no DOM here so
 * it can be unit-tested.
 */

export type EncodeFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'tiff' | 'heif';
export type ResizeFit = 'fill' | 'inside' | 'cover' | 'contain';

export type ImageJob =
  /** Small JPEG for showing formats the browser can't draw (HEIC, TIFF), plus the true size. */
  | { kind: 'preview'; maxEdge: number }
  | { kind: 'convert'; to: EncodeFormat; quality: number }
  /** Leave a side out to keep proportions from the other. */
  | { kind: 'resize'; width?: number; height?: number; fit: ResizeFit; format: EncodeFormat; quality: number }
  | { kind: 'enlarge'; scale: number; format: EncodeFormat; quality: number }
  | { kind: 'compress'; targetBytes: number; format: 'jpeg' | 'webp'; maxDimension: number };

export interface EngineOutput {
  bytes: ArrayBuffer;
  mime: string;
  /** Size of the output picture; for `preview`, the size of the original. */
  width: number;
  height: number;
  /** compress: whether the target was met. */
  hit?: boolean;
}

/**
 * - unavailable: this browser can't run the engine (no WebAssembly SIMD or workers).
 * - unsupported: the engine can't read this file, or can't write this format.
 * - too-large: more pixels than a phone can hold.
 * - memory: ran out of memory part way.
 * - damaged: the file is broken.
 */
export type EngineErrorKind = 'unavailable' | 'unsupported' | 'too-large' | 'memory' | 'damaged';

export class ImageEngineError extends Error {
  constructor(
    readonly kind: EngineErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'ImageEngineError';
  }
}

/** The plain-language message for each failure. */
export function engineErrorMessage(kind: EngineErrorKind): string {
  switch (kind) {
    case 'unavailable':
      return 'Your browser can’t process images on this device. Update your browser, or try a file under 4 MB.';
    case 'unsupported':
      return 'This file isn’t an image we can read. Try saving it as JPG or PNG first.';
    case 'too-large':
      return 'This image has too many pixels for your phone to process. Try a smaller photo.';
    case 'memory':
      return 'Your phone ran out of memory with this image. Close other apps and try again, or use a smaller photo.';
    case 'damaged':
      return 'This image looks damaged and can’t be opened. Try taking or exporting it again.';
  }
}

/** Errors from the Rust engine start with their kind, e.g. "unsupported: …". */
export function kindOfEngineMessage(message: string): EngineErrorKind {
  const prefix = message.split(':', 1)[0]?.trim();
  if (prefix === 'unsupported' || prefix === 'too-large' || prefix === 'damaged') return prefix;
  if (/memory|unreachable|out of bounds/i.test(message)) return 'memory';
  return 'damaged';
}

export const MIME_FOR: Record<EncodeFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  tiff: 'image/tiff',
  heif: 'image/heif',
};

export const EXTENSION_FOR: Record<EncodeFormat, string> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
  avif: 'avif',
  gif: 'gif',
  tiff: 'tiff',
  heif: 'heif',
};

/** Formats the engine writes itself. HEIF output still goes to the server. */
export function engineCanWrite(format: EncodeFormat): boolean {
  return format !== 'heif';
}

/**
 * What the bytes really are, whatever the file name says. Phones often name
 * HEIC photos .jpg, and the engine needs a different decoder for them.
 */
export function sniffContainer(bytes: Uint8Array): 'heif' | 'avif' | 'svg' | 'other' {
  // ISO-BMFF: [size]['ftyp'][major brand][minor version][compatible brands…]
  if (bytes.length >= 16 && ascii(bytes, 4, 8) === 'ftyp') {
    const size = Math.min(bytes.length, ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0 || 32);
    const brands = [ascii(bytes, 8, 12)];
    for (let i = 16; i + 4 <= size; i += 4) brands.push(ascii(bytes, i, i + 4));
    if (brands.some((b) => b === 'avif' || b === 'avis')) return 'avif';
    if (brands.some((b) => HEIF_BRANDS.has(b))) return 'heif';
    return 'other';
  }
  const head = ascii(bytes, 0, Math.min(bytes.length, 512)).trimStart().toLowerCase();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return 'svg';
  return 'other';
}

const HEIF_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1']);

function ascii(bytes: Uint8Array, from: number, to: number): string {
  let s = '';
  for (let i = from; i < to && i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
}

/** Quality on the 1–100 scale every encoder here uses. */
export function clampQuality(q: number): number {
  return Math.round(Math.min(100, Math.max(1, Number.isFinite(q) ? q : 85)));
}
