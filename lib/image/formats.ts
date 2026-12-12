/**
 * Recognising uploaded image files, shared by the image API routes and the
 * image tools. Browsers often give HEIC and TIFF files an empty MIME type, so
 * the extension counts too.
 */

export type SourceFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'tiff' | 'heif' | 'svg';

/** Everything the server pipeline (sharp + heic-convert) can read. */
export const IMAGE_INPUT_ACCEPT = '.jpg,.jpeg,.png,.webp,.avif,.gif,.tiff,.tif,.heif,.heic,.svg';

export const IMAGE_INPUT_TYPES: ReadonlySet<string> = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/tiff',
  'image/heif',
  'image/heic',
  'image/svg+xml',
]);

export const SOURCE_LABEL: Record<SourceFormat, string> = {
  jpeg: 'JPG',
  png: 'PNG',
  webp: 'WebP',
  avif: 'AVIF',
  gif: 'GIF',
  tiff: 'TIFF',
  heif: 'HEIC',
  svg: 'SVG',
};

const BY_EXTENSION: Record<string, SourceFormat> = {
  jpg: 'jpeg',
  jpeg: 'jpeg',
  jfif: 'jpeg',
  png: 'png',
  webp: 'webp',
  avif: 'avif',
  gif: 'gif',
  tif: 'tiff',
  tiff: 'tiff',
  heic: 'heif',
  heif: 'heif',
  svg: 'svg',
};

const BY_MIME: Record<string, SourceFormat> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/tiff': 'tiff',
  'image/heif': 'heif',
  'image/heic': 'heif',
  'image/svg+xml': 'svg',
};

/** The format of a picked file, by MIME type first and file extension second. */
export function detectImageFormat(file: { name: string; type: string }): SourceFormat | null {
  const byMime = BY_MIME[file.type.toLowerCase()];
  if (byMime) return byMime;
  const ext = file.name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  return (ext && BY_EXTENSION[ext]) || null;
}

/**
 * Some browsers report an empty or generic MIME type for HEIC and TIFF files,
 * so accept by extension too.
 */
export function isSupportedImage(file: { name: string; type: string }): boolean {
  return IMAGE_INPUT_TYPES.has(file.type) || detectImageFormat(file) !== null;
}

/** Formats every browser can draw in an <img> or decode with createImageBitmap. */
export function isBrowserReadable(format: SourceFormat | null): boolean {
  return format === 'jpeg' || format === 'png' || format === 'webp' || format === 'gif' || format === 'avif';
}
