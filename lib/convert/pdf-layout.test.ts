import { describe, expect, it } from 'vitest';
import { buildLines, dominantFontSize, layoutPages, type PositionedRun } from './pdf-layout';

const run = (text: string, x: number, y: number, extra: Partial<PositionedRun> = {}): PositionedRun => ({
  text, x, y, width: text.length * 5.5, fontSize: 11, bold: false, italic: false, fontFamily: 'Calibri', ...extra,
});

const page = (runs: PositionedRun[]) => ({ width: 595, height: 842, runs });

describe('buildLines', () => {
  it('restores the space pdfjs trims between runs, but not inside words', () => {
    const [line] = buildLines([
      run('Data Analyst at', 72, 700, { width: 85 }),
      run('Paystack', 161, 700, { width: 49, italic: true }),
      run('s', 210, 700, { width: 5 }),
    ]);
    expect(line.text).toBe('Data Analyst at Paystacks');
    expect(line.runs.map((r) => [r.text, r.italic])).toEqual([
      ['Data Analyst at', false], [' Paystack', true], ['s', false],
    ]);
  });

  it('marks a wide gap as a tab (e.g. a right-aligned date)', () => {
    const [line] = buildLines([run('Paystack', 72, 700, { width: 49 }), run('2021 – 2024', 450, 700)]);
    expect(line.runs[1].tabBefore).toBe(true);
    expect(line.text).toBe('Paystack\t2021 – 2024');
  });

  it('orders lines top to bottom and tolerates baseline jitter', () => {
    const lines = buildLines([run('second', 72, 680), run('first', 72, 700), run('first-b', 110, 700.4)]);
    expect(lines.map((l) => l.text)).toEqual(['first first-b', 'second']);
  });
});

describe('dominantFontSize', () => {
  it('weights by characters, so a big title does not win', () => {
    expect(dominantFontSize([run('Big Title', 0, 0, { fontSize: 24 }), run('a'.repeat(200), 0, 0, { fontSize: 10.5 })])).toBe(10.5);
  });
});

describe('layoutPages', () => {
  it('joins wrapped lines into one paragraph and repairs hyphenation', () => {
    const body = 'x'.repeat(90);
    const { blocks } = layoutPages([page([
      run(`${body} inter-`, 72, 700, { width: 450 }),
      run('national markets.', 72, 686, { width: 100 }),
    ])]);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].runs.map((r) => r.text).join('')).toBe(`${body} international markets.`);
  });

  it('splits paragraphs on a blank-line gap', () => {
    const { blocks } = layoutPages([page([
      run('a'.repeat(80), 72, 700, { width: 450 }),
      run('b'.repeat(80), 72, 660, { width: 450 }),
    ])]);
    expect(blocks).toHaveLength(2);
  });

  it('detects headings by size and by bold capitals', () => {
    const { blocks } = layoutPages([page([
      run('Adeola Ogunleye', 72, 760, { fontSize: 22 }),
      run('EXPERIENCE', 72, 720, { bold: true }),
      run('Analyst', 72, 700, { fontSize: 14 }),
      run('a'.repeat(300), 72, 680),
    ])]);
    expect(blocks.map((b) => b.kind)).toEqual(['heading1', 'heading3', 'heading2', 'paragraph']);
  });

  it('turns bullet glyphs into bullet blocks without the glyph', () => {
    const { blocks } = layoutPages([page([run('• Built dashboards', 72, 700), run('– Led a team', 72, 686), run('x'.repeat(200), 72, 600)])]);
    expect(blocks.slice(0, 2).map((b) => [b.kind, b.runs[0].text])).toEqual([
      ['bullet', 'Built dashboards'], ['bullet', 'Led a team'],
    ]);
  });

  it('detects centred lines', () => {
    const text = 'Lagos, Nigeria';
    const width = 80;
    const { blocks } = layoutPages([page([run(text, (595 - width) / 2, 700, { width }), run('x'.repeat(200), 72, 600)])]);
    expect(blocks[0].align).toBe('center');
    expect(blocks[1].align).toBe('left');
  });

  it('breaks the page before the first block of each later page', () => {
    const { blocks } = layoutPages([page([run('one', 72, 700)]), page([run('two', 72, 700)])]);
    expect(blocks.map((b) => b.pageBreakBefore)).toEqual([false, true]);
  });
});
