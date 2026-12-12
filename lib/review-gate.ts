import { getTool } from '@/lib/tools/registry';

const STORAGE_KEY = 'eazitool_reviews_seen';

/**
 * documentType is a per-action string like `image-resize-webp`. Resolve it to a
 * registry tool id so each tool gets its own once-per-day gate.
 */
export function toolKey(documentType: string): string {
  if (getTool(documentType)) return documentType;

  // "cv-builder-professional-pdf": strip suffixes until a tool id remains.
  const parts = documentType.split('-');
  for (let end = parts.length - 1; end > 0; end--) {
    const candidate = parts.slice(0, end).join('-');
    if (getTool(candidate)) return candidate;
  }

  return documentType;
}

export function hasReviewedToday(documentType: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const records: Record<string, string> = JSON.parse(raw);
    const last = records[toolKey(documentType)];
    if (!last) return false;
    return new Date(last).toDateString() === new Date().toDateString();
  } catch {
    return false;
  }
}

export function markReviewed(documentType: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const records: Record<string, string> = raw ? JSON.parse(raw) : {};
    records[toolKey(documentType)] = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {}
}
