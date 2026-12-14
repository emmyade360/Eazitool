import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { blocksToPdf, wordsOf, wrapWords } from './to-pdf';
import { parseMarkdown } from './markdown';

const loadFont = async (file: string) => new Uint8Array(await readFile(join(process.cwd(), 'public/fonts', file)));

/** Plain text of a PDF, via pdf.js. */
async function pdfText(bytes: Uint8Array) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: false }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
  }
  return pages;
}

describe('wrapping', () => {
  const measure = (text: string) => text.length * 5;

  it('keeps styles and glued punctuation', () => {
    expect(wordsOf([{ text: 'Hello ' }, { text: 'world', bold: true }, { text: ', friend' }])).toEqual([
      { text: 'Hello', style: 'regular', space: false },
      { text: 'world', style: 'bold', space: true },
      { text: ',', style: 'regular', space: false },
      { text: 'friend', style: 'regular', space: true },
    ]);
  });

  it('fills lines and breaks words too long for one line', () => {
    const lines = wrapWords(wordsOf([{ text: 'aaaa bbbb cccc https://example.com/very/long/address' }]), 50, 11, measure);
    expect(lines.map((l) => l.map((w) => w.text).join(' '))).toEqual(['aaaa bbbb', 'cccc', 'https://ex', 'ample.com/', 'very/long/', 'address']);
  });
});

describe('blocksToPdf', () => {
  it('writes headings, lists, tables and Nigerian characters as real text', async () => {
    const blocks = parseMarkdown(
      [
        '# Ọjọ́ Ìpàdé: Board meeting',
        'Present: Adébáyọ̀, Ngozi and Ṣadé. Budget: **₦2,500,000**.',
        '## Decisions',
        '- Approve the *new* bus route',
        '- Hire two drivers',
        '1. Ngozi to call the bank',
        '| Item | Owner | Due |',
        '| --- | --- | --- |',
        '| Fuel | Bayo | Friday |',
      ].join('\n'),
    );
    const bytes = await blocksToPdf(blocks, { title: 'Board meeting', note: 'Written from a recording.' }, { loadFont });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    const [page] = await pdfText(bytes);
    for (const expected of ['Board meeting', '₦2,500,000', 'Ṣadé', 'Approve', 'Fuel', 'Friday', 'Page 1 of 1']) {
      expect(page).toContain(expected);
    }
  });

  it('flows long documents onto more pages', async () => {
    const paragraph = 'The lecturer explained how supply and demand set prices in Balogun market. '.repeat(12);
    const blocks = parseMarkdown(Array.from({ length: 30 }, (_, i) => `## Point ${i + 1}\n\n${paragraph}`).join('\n\n'));
    const pages = await pdfText(await blocksToPdf(blocks, { title: 'Lecture notes' }, { loadFont }));
    expect(pages.length).toBeGreaterThan(3);
    expect(pages.at(-1)).toContain(`Page ${pages.length} of ${pages.length}`);
  });
});
