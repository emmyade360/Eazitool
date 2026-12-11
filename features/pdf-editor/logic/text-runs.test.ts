import { describe, expect, it } from 'vitest';
import { familyFromFontName, groupTextRuns, type DisplayTextItem } from './text-runs';

function item(str: string, x: number, baseline: number, width: number, extra: Partial<DisplayTextItem> = {}): DisplayTextItem {
  return { str, x, baseline, size: 12, width, family: 'sans', bold: false, italic: false, upright: true, ...extra };
}

describe('groupTextRuns', () => {
  it('joins word fragments on one line into a single editable run', () => {
    const runs = groupTextRuns([item('Hello', 50, 100, 28), item('world', 81, 100, 30)]);
    expect(runs).toHaveLength(1);
    expect(runs[0].text).toBe('Hello world');
    expect(runs[0].x).toBe(50);
    expect(runs[0].w).toBe(61);
  });

  it('does not add a space between touching glyph pieces', () => {
    const runs = groupTextRuns([item('Ad', 50, 100, 12), item('é', 62, 100, 6), item('bayo', 68, 100, 24)]);
    expect(runs[0].text).toBe('Adébayo');
  });

  it('keeps separate lines and table columns apart', () => {
    const runs = groupTextRuns([
      item('Name', 50, 100, 30),
      item('Amount', 300, 100, 40), // far right: another column
      item('Second line', 50, 115, 60),
    ]);
    expect(runs.map((r) => r.text)).toEqual(['Name', 'Amount', 'Second line']);
  });

  it('orders runs top-to-bottom, then left-to-right, whatever order pdf.js returns them in', () => {
    const runs = groupTextRuns([item('bottom', 50, 300, 30), item('right', 200, 100, 30), item('left', 50, 100, 30)]);
    expect(runs.map((r) => r.text)).toEqual(['left', 'right', 'bottom']);
  });

  it('splits runs when the size changes sharply (heading then body)', () => {
    const runs = groupTextRuns([item('Title', 50, 100, 60, { size: 24 }), item('body', 112, 100, 20)]);
    expect(runs).toHaveLength(2);
  });

  it('skips rotated text and whitespace-only items', () => {
    const runs = groupTextRuns([item('   ', 50, 100, 10), item('Sideways', 50, 200, 40, { upright: false })]);
    expect(runs).toEqual([]);
  });

  it('gives each run a box that contains its glyphs and a stable key', () => {
    const [run] = groupTextRuns([item('Box', 50, 100, 20)], 'p1:');
    expect(run.key).toBe('p1:0');
    expect(run.top).toBeLessThan(100 - 12 * 0.7);
    expect(run.top + run.h).toBeGreaterThan(100);
    expect(run.baseline).toBe(100);
  });

  it('marks a run bold when any piece is bold', () => {
    const [run] = groupTextRuns([item('Total:', 50, 100, 30, { bold: true }), item('₦5,000', 84, 100, 40)]);
    expect(run.bold).toBe(true);
    expect(run.text).toBe('Total: ₦5,000');
  });
});

describe('familyFromFontName', () => {
  it('maps common font names to sans, serif or mono', () => {
    expect(familyFromFontName('ABCDEF+TimesNewRomanPS-BoldMT')).toBe('serif');
    expect(familyFromFontName('Georgia')).toBe('serif');
    expect(familyFromFontName('CourierNewPSMT')).toBe('mono');
    expect(familyFromFontName('Calibri-Bold')).toBe('sans');
    expect(familyFromFontName('DejaVuSans')).toBe('sans');
    expect(familyFromFontName(undefined, 'serif')).toBe('serif');
    expect(familyFromFontName(undefined, 'sans-serif')).toBe('sans');
  });
});
