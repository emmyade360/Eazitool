import { describe, expect, it } from 'vitest';
import * as lib from '@cantoo/pdf-lib';
import { applySplices, loadStandardFontMetrics, planTextRemoval, removeTextInRects, tokenize } from './strip-text';

const bytes = (s: string) => new TextEncoder().encode(s);

describe('tokenize', () => {
  it('reads strings with escapes and nested brackets, hex strings, names, numbers and operators', () => {
    const tokens = [...tokenize(bytes('BT /F1 12 Tf (a\\(b\\) (c) \\101\\n) Tj <48 65> Tj [(x) -250 (y)] TJ ET % note'))];
    const ops = tokens.filter((t) => t.kind === 'op').map((t) => t.kind === 'op' && t.value);
    expect(ops).toEqual(['BT', 'Tf', 'Tj', 'Tj', 'TJ', 'ET']);
    const strs = tokens.flatMap((t) => (t.kind === 'str' ? [String.fromCharCode(...t.bytes)] : []));
    expect(strs).toEqual(['a(b) (c) A\n', 'He', 'x', 'y']);
    expect(tokens.find((t) => t.kind === 'name')).toMatchObject({ value: 'F1' });
  });

  it('skips inline image data, even when it looks like operators', () => {
    const data = bytes('q BI /W 2 /H 1 /BPC 8 /CS /G ID \x00(Tj) ET\xff EI Q BT (after) Tj ET');
    const ops = [...tokenize(data)].filter((t) => t.kind === 'op').map((t) => t.kind === 'op' && t.value);
    expect(ops).toEqual(['q', 'BI', 'ID', 'EI', 'Q', 'BT', 'Tj', 'ET']);
  });
});

describe('planTextRemoval', () => {
  const metrics = () => ({ bytes: 1 as const, width: () => 500 });

  it('replaces a show that starts in the area by an equal move, leaving others alone', () => {
    const data = bytes('BT /F1 10 Tf 50 700 Td (Hello) Tj (World) Tj ET');
    const splices = planTextRemoval(data, [{ x: 45, y: 695, width: 20, height: 15 }], metrics);
    expect(splices).toHaveLength(1);
    // 5 glyphs × 500/1000 em × 10 pt = 25 pt → -2500 thousandths of an em.
    expect(new TextDecoder().decode(applySplices(data, splices))).toBe('BT /F1 10 Tf 50 700 Td [-2500] TJ (World) Tj ET');
  });

  it('follows cm, Tm, TL/T*, Tz and TJ kerning to find where text starts', () => {
    const data = bytes('q 2 0 0 2 0 0 cm BT /F1 10 Tf 14 TL 1 0 0 1 10 300 Tm (A) Tj T* [(Bc) -1000 (d)] TJ ET Q');
    // Second line starts at (10, 286) in text space → (20, 572) on the page.
    const splices = planTextRemoval(data, [{ x: 15, y: 565, width: 10, height: 15 }], metrics);
    expect(splices).toHaveLength(1);
    // (2 + 1 glyphs) × 5 pt + 10 pt kerning = 25 pt → -2500.
    expect(new TextDecoder().decode(applySplices(data, splices))).toContain('T* [-2500] TJ ET');
  });

  it('keeps text whose font width it cannot work out', () => {
    const data = bytes('BT /F9 10 Tf 50 700 Td (Hello) Tj ET');
    expect(planTextRemoval(data, [{ x: 45, y: 695, width: 20, height: 15 }], () => null)).toEqual([]);
  });
});

describe('removeTextInRects', () => {
  it('takes corrected words out of a real page that uses a built-in font, keeping the rest of the line in place', async () => {
    await loadStandardFontMetrics();
    const pdf = await lib.PDFDocument.create();
    const font = await pdf.embedFont(lib.StandardFonts.Helvetica);
    const page = pdf.addPage([595, 842]);
    page.setFont(font);
    page.setFontSize(12);
    page.pushOperators(
      lib.beginText(),
      lib.setFontAndSize(page.node.normalizedEntries().Font.keys()[0].asString().slice(1), 12),
      lib.moveText(50, 700),
      lib.showText(font.encodeText('Old name ')),
      lib.showText(font.encodeText('stays')),
      lib.endText(),
    );
    const width = font.widthOfTextAtSize('Old name ', 12);
    const reload = await lib.PDFDocument.load(await pdf.save());
    const removed = removeTextInRects(lib, reload.getPage(0), [{ x: 49, y: 697, width: width - 2, height: 14 }]);
    expect(removed).toBe(1);

    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const task = pdfjs.getDocument({ data: await reload.save(), verbosity: 0 });
    const content = await (await (await task.promise).getPage(1)).getTextContent();
    const items = content.items.filter((i) => 'str' in i && i.str.trim()) as Array<{ str: string; transform: number[] }>;
    await task.destroy();
    expect(items.map((i) => i.str)).toEqual(['stays']);
    expect(items[0].transform[4]).toBeCloseTo(50 + width, 1);
  });
});
