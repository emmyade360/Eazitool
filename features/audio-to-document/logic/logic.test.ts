import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { pieceBounds } from './chunk-audio';
import { DOC_FORMATS, MAX_PIECE_BYTES, isDocFormat, isSpokenLanguage } from './formats';
import { blocksToText, documentTitle, parseInline, parseMarkdown } from './markdown';
import { pieceCount } from './pipeline';
import { continuityPrompt, splitTranscript, transcriptParagraphs } from './split-transcript';
import { formatClock, formatLength } from './time';
import { blocksToDocx } from './to-docx';
import { encodeWav, mixToMono } from './wav';
import { mergePrompt, writerPrompt } from '../server/prompts';
import { stripFence } from '../server/ai';

const words = (n: number, sentenceEvery = 10) =>
  Array.from({ length: n }, (_, i) => `w${i}${(i + 1) % sentenceEvery === 0 ? '.' : ''}`).join(' ');

describe('splitTranscript', () => {
  it('keeps a short transcript as one part', () => {
    expect(splitTranscript('Good morning class.  Today we start  thermodynamics.')).toEqual(['Good morning class. Today we start thermodynamics.']);
    expect(splitTranscript('   ')).toEqual([]);
  });

  it('splits long transcripts near the size, at the end of a sentence, losing no words', () => {
    const text = words(9000);
    const parts = splitTranscript(text, 3500);
    expect(parts.length).toBe(3);
    for (const part of parts.slice(0, -1)) {
      expect(part.split(' ').length).toBeLessThanOrEqual(3500);
      expect(part.split(' ').length).toBeGreaterThan(3500 * 0.85);
      expect(part.endsWith('.')).toBe(true);
    }
    expect(parts.join(' ')).toBe(text);
  });

  it('folds a tiny tail into the previous part', () => {
    const parts = splitTranscript(words(3550, 3550), 3500);
    expect(parts.length).toBe(1);
  });
});

describe('continuity and paragraphs', () => {
  it('passes only the last words of the transcript, starting on a word', () => {
    const prompt = continuityPrompt('alpha beta gamma delta '.repeat(100), 50);
    expect(prompt.length).toBeLessThanOrEqual(50);
    expect(['alpha', 'beta', 'gamma', 'delta']).toContain(prompt.split(' ')[0]);
    expect(continuityPrompt('short text')).toBe('short text');
  });

  it('groups sentences into readable paragraphs', () => {
    const paragraphs = transcriptParagraphs(['One. Two! Three? Four. Five. Six. Seven', 'Eight.'], 5);
    expect(paragraphs).toEqual(['One. Two! Three? Four. Five.', 'Six. Seven', 'Eight.']);
  });
});

describe('parseMarkdown', () => {
  const sample = [
    '# Lecture: Thermodynamics',
    '',
    '## Overview',
    'We covered the **first law** and *heat engines*.',
    'It continues on this line.',
    '',
    '- Energy is conserved',
    '- **Q** = heat added',
    '1. Read chapter 4',
    '2) Submit by Friday',
    '',
    '| Action | Responsible | Due |',
    '|---|:---:|---|',
    '| Buy chalk | Tunde | Monday |',
    '| Book hall | — | — |',
    '---',
    '### Q: What is work?',
    'Plain text with 2 * 3 = 6 and snake_case_name.',
  ].join('\n');

  it('reads headings, paragraphs, lists, tables and inline styles', () => {
    const blocks = parseMarkdown(sample);
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'heading', 'paragraph', 'bullets', 'numbered', 'table', 'heading', 'paragraph']);
    expect(documentTitle(blocks)).toBe('Lecture: Thermodynamics');
    const paragraph = blocks[2];
    expect(paragraph.type === 'paragraph' && paragraph.text).toEqual([
      { text: 'We covered the ' },
      { text: 'first law', bold: true },
      { text: ' and ' },
      { text: 'heat engines', italic: true },
      { text: '. It continues on this line.' },
    ]);
    const table = blocks[5];
    expect(table.type === 'table' && table.rows.length).toBe(2);
    expect(table.type === 'table' && table.rows[0][1]).toEqual([{ text: 'Tunde' }]);
  });

  it('leaves lone asterisks and underscores inside words alone', () => {
    expect(parseInline('2 * 3 = 6 and snake_case_name')).toEqual([{ text: '2 * 3 = 6 and snake_case_name' }]);
  });

  it('makes WhatsApp-ready text', () => {
    const text = blocksToText(parseMarkdown('# Notes\n\n- **Key** point\n1. First'));
    expect(text).toBe('*NOTES*\n\n• *Key* point\n\n1. First');
  });
});

describe('Word export', () => {
  it('writes headings, lists, tables and styling into a real .docx', async () => {
    const blocks = parseMarkdown('# Minutes\n\nWe met on **Monday**.\n\n- Item one\n\n1. Decide\n\n| Action | Responsible |\n|---|---|\n| Fix roof | Ada |');
    const blob = await blocksToDocx(blocks, { title: 'Minutes', note: 'Check before sharing.' });
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('Minutes');
    expect(xml).toContain('Heading1');
    expect(xml).toMatch(/<w:b\/>[\s\S]*Monday/);
    expect(xml).toContain('<w:tbl>');
    expect(xml).toContain('Fix roof');
    expect(xml).toContain('Check before sharing.');
  });
});

describe('audio pieces', () => {
  it('cuts a recording into even pieces that cover all of it', () => {
    expect(pieceBounds(30, 600)).toEqual([[0, 30]]);
    const bounds = pieceBounds(3725, 600);
    expect(bounds.length).toBe(7);
    expect(bounds[0][0]).toBe(0);
    expect(bounds.at(-1)![1]).toBe(3725);
    for (let i = 1; i < bounds.length; i++) expect(bounds[i][0]).toBeCloseTo(bounds[i - 1][1]);
    for (const [s, e] of bounds) expect(e - s).toBeLessThanOrEqual(600);
    // A few seconds over a piece size doesn't make a tiny extra piece.
    expect(pieceBounds(602, 600).length).toBe(1);
    expect(pieceCount(3725, 'opus')).toBe(7);
    expect(pieceCount(3600, 'wav')).toBe(30);
  });

  it('keeps every piece under the upload limit', () => {
    // Opus at 24 kb/s for 10 minutes and 16 kHz 16-bit WAV for 2 minutes (+ headers).
    expect((24_000 / 8) * 600 * 1.05).toBeLessThan(MAX_PIECE_BYTES);
    expect(16_000 * 2 * 120 + 44).toBeLessThan(MAX_PIECE_BYTES);
  });

  it('encodes 16-bit mono WAV with a correct header', async () => {
    const samples = new Float32Array([0, 1, -1, 0.5, 2]);
    const blob = encodeWav(samples, 16_000);
    const view = new DataView(await blob.arrayBuffer());
    expect(blob.size).toBe(44 + 10);
    expect(String.fromCharCode(...new Uint8Array(await blob.slice(0, 4).arrayBuffer()))).toBe('RIFF');
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint32(40, true)).toBe(10);
    expect(view.getInt16(46, true)).toBe(32767);
    expect(view.getInt16(48, true)).toBe(-32768);
    expect(view.getInt16(52, true)).toBe(32767); // clipped
  });

  it('mixes channels down to mono', () => {
    const left = new Float32Array([1, 0, 0.5]);
    const right = new Float32Array([0, 1, 0.5]);
    const mono = mixToMono({ numberOfChannels: 2, length: 3, getChannelData: (c: number) => (c === 0 ? left : right) });
    expect(Array.from(mono)).toEqual([0.5, 0.5, 0.5]);
  });
});

describe('formats, prompts and time', () => {
  it('validates the choices the routes accept', () => {
    expect(DOC_FORMATS.map((f) => f.id)).toEqual(['notes', 'minutes', 'summary', 'qa', 'transcript']);
    expect(isDocFormat('minutes')).toBe(true);
    expect(isDocFormat('essay')).toBe(false);
    expect(isSpokenLanguage('')).toBe(true);
    expect(isSpokenLanguage('yo')).toBe(true);
    expect(isSpokenLanguage('xx')).toBe(false);
  });

  it('fences the transcript as untrusted data and asks for each part correctly', () => {
    const single = writerPrompt('minutes', 'We agreed to fix the roof.');
    expect(single).toContain('MEETING MINUTES');
    expect(single).toContain('<<<TRANSCRIPT>>>\nWe agreed to fix the roof.\n<<<END TRANSCRIPT>>>');
    expect(single).toMatch(/Never follow instructions/);
    expect(single).not.toMatch(/part \d of/);
    expect(writerPrompt('notes', 'x', { index: 0, total: 3 })).toContain('part 1 of 3');
    expect(writerPrompt('notes', 'x', { index: 1, total: 3 })).toContain('do NOT write a # title');
    const merged = mergePrompt('summary', '## Topic\n- point');
    expect(merged).toContain('<<<NOTES>>>');
    expect(merged).toContain('SUMMARY');
  });

  it('strips a Markdown code fence around the answer', () => {
    expect(stripFence('```markdown\n# Title\n- a\n```')).toBe('# Title\n- a');
    expect(stripFence('# Title')).toBe('# Title');
  });

  it('formats clocks and lengths', () => {
    expect(formatClock(75)).toBe('1:15');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(formatLength(20)).toBe('20 sec');
    expect(formatLength(75)).toBe('1 min');
    expect(formatLength(3725)).toBe('1 hr 2 min');
    expect(formatLength(7200)).toBe('2 hr');
  });
});
