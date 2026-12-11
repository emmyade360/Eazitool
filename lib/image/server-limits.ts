/**
 * Memory guards for server-side image work (sharp). A Vercel function has a
 * fixed memory budget: a small PNG can decode to gigabytes ("decompression
 * bomb"), and a 16 000 × 16 000 RGBA output alone is ~1 GB. Every sharp()
 * call on user input must pass `SHARP_INPUT_OPTIONS`, and every requested
 * output size must pass `outputSizeError`.
 */

/** 50 megapixels — larger than any phone camera, far below sharp's 268 MP default. */
export const MAX_INPUT_PIXELS = 50_000_000;
export const MAX_OUTPUT_SIDE = 10_000;
/** ~160 MB of RGBA in memory at the limit. */
export const MAX_OUTPUT_PIXELS = 40_000_000;

export const SHARP_INPUT_OPTIONS = { limitInputPixels: MAX_INPUT_PIXELS } as const;

export function clampQuality(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.min(100, Math.round(value)));
}

/** Returns a user-facing error when the output would be too large, else null. */
export function outputSizeError(width: number, height: number): string | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    return 'Output dimensions are invalid.';
  }
  if (width > MAX_OUTPUT_SIDE || height > MAX_OUTPUT_SIDE) {
    return `Output size ${width}×${height} px is too large. Each side must be at most ${MAX_OUTPUT_SIDE.toLocaleString('en-US')} px.`;
  }
  if (width * height > MAX_OUTPUT_PIXELS) {
    return `Output size ${width}×${height} px is too large. The limit is ${MAX_OUTPUT_PIXELS / 1_000_000} megapixels.`;
  }
  return null;
}

export type ResizeFit = 'contain' | 'cover' | 'fill' | 'inside' | 'outside';

/**
 * The dimensions sharp will produce for resize(width, height, { fit }),
 * so the size can be checked before any pixels are allocated.
 */
export function predictResizeOutput(
  source: { width: number; height: number },
  target: { width?: number; height?: number },
  fit: ResizeFit,
): { width: number; height: number } {
  const { width: w, height: h } = target;
  const sx = w !== undefined ? w / source.width : undefined;
  const sy = h !== undefined ? h / source.height : undefined;

  if (sx !== undefined && sy !== undefined) {
    if (fit === 'contain' || fit === 'cover' || fit === 'fill') return { width: w!, height: h! };
    const scale = fit === 'inside' ? Math.min(sx, sy) : Math.max(sx, sy);
    return {
      width: Math.max(1, Math.round(source.width * scale)),
      height: Math.max(1, Math.round(source.height * scale)),
    };
  }

  // With one side given, 'fill' stretches that side only; the other keeps
  // its source size. Every other fit scales proportionally.
  if (fit === 'fill') {
    return { width: w ?? source.width, height: h ?? source.height };
  }

  const scale = (sx ?? sy)!;
  return {
    width: w ?? Math.max(1, Math.round(source.width * scale)),
    height: h ?? Math.max(1, Math.round(source.height * scale)),
  };
}

/** sharp throws this when an input exceeds `limitInputPixels`. */
export function isPixelLimitError(error: unknown): boolean {
  return error instanceof Error && /pixel limit/i.test(error.message);
}

export const PIXEL_LIMIT_MESSAGE = `This image is too large to process (over ${MAX_INPUT_PIXELS / 1_000_000} megapixels). Please use a smaller image.`;
