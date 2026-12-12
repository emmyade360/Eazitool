/** Display helpers shared by every tool. Pure, so they run on server and client. */

/** "512 B", "50.0 KB", "3.00 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** "62% smaller", "140% larger" or "same size", relative to the original. */
export function sizeChange(before: number, after: number): string {
  if (before <= 0) return '';
  const pct = Math.round((after / before - 1) * 100);
  if (pct === 0) return 'same size';
  return pct < 0 ? `${-pct}% smaller` : `${pct}% larger`;
}

/** A file name without its extension, for naming the output. */
export function baseName(fileName: string, fallback = 'file'): string {
  return fileName.replace(/\.[^.]+$/, '') || fallback;
}
