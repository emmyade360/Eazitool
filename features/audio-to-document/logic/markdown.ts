/**
 * The small Markdown subset the writer is asked to produce, parsed into blocks
 * that the page renders and the Word export writes. Anything else is kept as
 * plain paragraph text, so unexpected output is never lost.
 */

export interface Inline {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3; text: Inline[] }
  | { type: 'paragraph'; text: Inline[] }
  | { type: 'bullets'; items: Inline[][] }
  | { type: 'numbered'; items: Inline[][] }
  | { type: 'table'; header: Inline[][]; rows: Inline[][][] };

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const pattern = /\*\*(.+?)\*\*|__(.+?)__|(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?![*\w])|(?<![_\w])_(?!\s)(.+?)(?<!\s)_(?![_\w])/gu;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) out.push({ text: text.slice(last, match.index) });
    const bold = match[1] ?? match[2];
    const italic = match[3] ?? match[4];
    out.push(bold !== undefined ? { text: bold, bold: true } : { text: italic!, italic: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out.filter((part) => part.text.length > 0);
}

const BULLET = /^\s*[-*•]\s+(.*)$/u;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/u;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/u;
const TABLE_ROW = /^\s*\|(.*)\|\s*$/u;
const TABLE_RULE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/u;

function cells(line: string): Inline[][] {
  return TABLE_ROW.exec(line)![1].split('|').map((cell) => parseInline(cell.trim()));
}

export function parseMarkdown(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let paragraph: string[] = [];

  const flushParagraph = () => {
    const text = paragraph.join(' ').trim();
    if (text) blocks.push({ type: 'paragraph', text: parseInline(text) });
    paragraph = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim() || /^\s*(-{3,}|\*{3,}|_{3,})\s*$/u.test(line)) {
      flushParagraph();
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      flushParagraph();
      const level = Math.min(heading[1].length, 3) as 1 | 2 | 3;
      blocks.push({ type: 'heading', level, text: parseInline(heading[2]) });
      continue;
    }

    if (TABLE_ROW.test(line) && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1])) {
      flushParagraph();
      const header = cells(line);
      const rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && TABLE_ROW.test(lines[i])) {
        rows.push(cells(lines[i]));
        i++;
      }
      i--;
      blocks.push({ type: 'table', header, rows });
      continue;
    }

    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    if (bullet || numbered) {
      flushParagraph();
      const type = bullet ? 'bullets' : 'numbered';
      const item = parseInline((bullet ?? numbered)![1].trim());
      const previous = blocks[blocks.length - 1];
      if (previous?.type === type) previous.items.push(item);
      else blocks.push({ type, items: [item] });
      continue;
    }

    paragraph.push(line.trim());
  }
  flushParagraph();
  return blocks;
}

export function inlineText(parts: Inline[]): string {
  return parts.map((p) => p.text).join('');
}

/** Plain text for copying and sharing (WhatsApp keeps *bold*). */
export function blocksToText(blocks: Block[]): string {
  const line = (parts: Inline[]) => parts.map((p) => (p.bold ? `*${p.text}*` : p.text)).join('');
  return blocks
    .map((block) => {
      switch (block.type) {
        case 'heading':
          return `*${inlineText(block.text).toUpperCase()}*`;
        case 'paragraph':
          return line(block.text);
        case 'bullets':
          return block.items.map((item) => `• ${line(item)}`).join('\n');
        case 'numbered':
          return block.items.map((item, i) => `${i + 1}. ${line(item)}`).join('\n');
        case 'table':
          return [block.header, ...block.rows].map((row) => row.map(inlineText).join(' | ')).join('\n');
      }
    })
    .join('\n\n');
}

/** The document's title: its first heading, if any. */
export function documentTitle(blocks: Block[]): string | null {
  const heading = blocks.find((b) => b.type === 'heading');
  return heading ? inlineText(heading.text).trim() || null : null;
}
