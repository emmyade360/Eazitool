/**
 * Output formats for the Image Converter. Pure data, so it can be unit-tested
 * without a browser. Input detection lives in `lib/image/formats`, shared with
 * the API routes.
 */
import type { SourceFormat } from '@/lib/image/formats';

export type ConvertTarget = 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'tiff' | 'heif';

export const CONVERT_TARGETS: readonly {
  id: ConvertTarget;
  label: string;
  description: string;
  lossy: boolean;
}[] = [
  { id: 'jpeg', label: 'JPG', description: 'Photos. Accepted by every website and portal.', lossy: true },
  { id: 'png', label: 'PNG', description: 'Sharp text, logos and screenshots. Keeps transparency.', lossy: false },
  { id: 'webp', label: 'WebP', description: 'Smaller files for websites, with good quality.', lossy: true },
  { id: 'avif', label: 'AVIF', description: 'The smallest files. Some older sites reject it.', lossy: true },
  { id: 'gif', label: 'GIF', description: 'Simple graphics and stickers (256 colours).', lossy: false },
  { id: 'tiff', label: 'TIFF', description: 'Lossless, for printing and archiving.', lossy: false },
  { id: 'heif', label: 'HEIF', description: 'Apple’s photo format. Small, but not accepted everywhere.', lossy: true },
];

export function isConvertTarget(value: string | null | undefined): value is ConvertTarget {
  return CONVERT_TARGETS.some((t) => t.id === value);
}

/** What someone converting a file of this format most likely wants. */
export function defaultTargetFor(format: SourceFormat | null): ConvertTarget {
  return format === 'jpeg' ? 'png' : 'jpeg';
}

export function targetMatchesSource(target: ConvertTarget, source: SourceFormat | null): boolean {
  return source !== null && (target as string) === source;
}
