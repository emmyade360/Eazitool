import type { FontFamily } from '../model/types';

/** One pdf.js text item already mapped into display space (see geometry.ts). */
export interface DisplayTextItem {
  str: string;
  /** Baseline start, display points. */
  x: number;
  baseline: number;
  size: number;
  width: number;
  family: FontFamily;
  bold: boolean;
  italic: boolean;
  /** False for rotated or vertical text, which isn't offered for editing. */
  upright: boolean;
}

/** A line fragment the user can click to edit. */
export interface TextRun {
  key: string;
  text: string;
  x: number;
  top: number;
  baseline: number;
  w: number;
  h: number;
  size: number;
  family: FontFamily;
  bold: boolean;
  italic: boolean;
}

const ASCENT = 0.92;
const DESCENT = 0.26;

/**
 * Joins the fragments pdf.js returns (single glyphs, words, or styled spans)
 * into editable line pieces. Items merge when they share a baseline and size
 * and sit close together; a wide gap (table column, tab stop) starts a new run
 * so editing one cell doesn't swallow its neighbours.
 */
export function groupTextRuns(items: DisplayTextItem[], keyPrefix = ''): TextRun[] {
  const usable = items
    .filter((item) => item.upright && item.size > 0.5 && item.str.length > 0)
    .sort((a, b) => {
      const sameLine = Math.abs(a.baseline - b.baseline) < Math.max(a.size, b.size) * 0.3;
      return sameLine ? a.x - b.x : a.baseline - b.baseline;
    });

  const runs: TextRun[] = [];
  let current: (TextRun & { end: number }) | null = null;

  const flush = () => {
    if (!current) return;
    const text = current.text.replace(/\s+$/u, '');
    if (text.trim()) {
      const { end: _end, ...run } = current;
      void _end;
      runs.push({ ...run, text, key: `${keyPrefix}${runs.length}` });
    }
    current = null;
  };

  for (const item of usable) {
    if (current) {
      const sameLine = Math.abs(item.baseline - current.baseline) < current.size * 0.25;
      const sameSize = Math.abs(item.size - current.size) < current.size * 0.2;
      const gap = item.x - current.end;
      const close = gap > -current.size * 0.5 && gap < current.size * 1.2;
      if (sameLine && sameSize && close) {
        const needsSpace =
          gap > current.size * 0.15 && !/\s$/u.test(current.text) && !/^\s/u.test(item.str);
        current.text += (needsSpace ? ' ' : '') + item.str;
        current.end = Math.max(current.end, item.x + item.width);
        current.w = current.end - current.x;
        current.bold = current.bold || item.bold;
        continue;
      }
      flush();
    }

    if (!item.str.trim()) continue;
    const top = item.baseline - item.size * ASCENT;
    current = {
      key: '',
      text: item.str.replace(/^\s+/u, ''),
      x: item.x,
      top,
      baseline: item.baseline,
      w: item.width,
      h: item.size * (ASCENT + DESCENT),
      size: item.size,
      family: item.family,
      bold: item.bold,
      italic: item.italic,
      end: item.x + item.width,
    };
  }
  flush();
  return runs;
}

/** Maps a PDF font name to the closest of the three editor families. */
export function familyFromFontName(name: string | undefined, cssFamily?: string): FontFamily {
  const n = `${name ?? ''} ${cssFamily ?? ''}`.toLowerCase();
  if (/courier|mono|consol|menlo/.test(n)) return 'mono';
  if (/times|serif|georgia|garamond|cambria|roman|minion|book/.test(n) && !/sans/.test(n)) return 'serif';
  return 'sans';
}
