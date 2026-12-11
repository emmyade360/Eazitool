/**
 * Rebuilds document structure from positioned PDF text runs: lines,
 * paragraphs, headings, bullets and centred text. Pure and synchronous so it
 * can be unit-tested without a PDF; lib/convert/pdf-to-docx.ts feeds it.
 *
 * Coordinates are PDF points with y growing upwards (as pdfjs reports them).
 */

export interface PositionedRun {
  text: string;
  x: number;
  /** Baseline. */
  y: number;
  width: number;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  fontFamily: string;
}

export interface PageText {
  width: number;
  height: number;
  runs: PositionedRun[];
}

export interface StyledText {
  text: string;
  bold: boolean;
  italic: boolean;
  fontSize: number;
  fontFamily: string;
  /** A wide horizontal gap before this text (e.g. a date pushed right). */
  tabBefore?: boolean;
}

export type BlockKind = 'heading1' | 'heading2' | 'heading3' | 'paragraph' | 'bullet';

export interface Block {
  kind: BlockKind;
  align: 'left' | 'center';
  runs: StyledText[];
  /** Left indent relative to the page's text margin, in points. */
  indent: number;
  /** True for the first block of every page after the first. */
  pageBreakBefore: boolean;
}

export interface LayoutResult {
  blocks: Block[];
  bodyFontSize: number;
  marginLeft: number;
  pageWidth: number;
  pageHeight: number;
  textCharacters: number;
}

interface Line {
  y: number;
  x: number;
  right: number;
  fontSize: number;
  runs: StyledText[];
  text: string;
}

const BULLET = /^\s*([•●▪◦‣∙○■□➢►✓❖◆◇]|[-–*](?=\s))\s*/;

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** Font size used by the most characters — the body text size. */
export function dominantFontSize(runs: PositionedRun[]): number {
  const weight = new Map<number, number>();
  for (const run of runs) {
    const size = Math.round(run.fontSize * 2) / 2;
    weight.set(size, (weight.get(size) ?? 0) + run.text.length);
  }
  let best = 11;
  let bestWeight = -1;
  for (const [size, w] of weight) {
    if (w > bestWeight || (w === bestWeight && size < best)) {
      best = size;
      bestWeight = w;
    }
  }
  return best;
}

function sameStyle(a: StyledText, b: StyledText) {
  return a.bold === b.bold && a.italic === b.italic && a.fontSize === b.fontSize && a.fontFamily === b.fontFamily && !b.tabBefore;
}

/** Groups runs sharing a baseline into lines, restoring spaces from gaps. */
export function buildLines(runs: PositionedRun[]): Line[] {
  const visible = runs.filter((run) => run.text.length > 0 && run.fontSize > 0);
  const sorted = [...visible].sort((a, b) => b.y - a.y || a.x - b.x);
  const groups: PositionedRun[][] = [];

  for (const run of sorted) {
    const group = groups[groups.length - 1];
    const tolerance = Math.max(1, 0.4 * Math.min(run.fontSize, group?.[0].fontSize ?? run.fontSize));
    if (group && Math.abs(group[0].y - run.y) <= tolerance) group.push(run);
    else groups.push([run]);
  }

  return groups.map((group) => {
    group.sort((a, b) => a.x - b.x);
    const styled: StyledText[] = [];
    let text = '';
    let prevRight = group[0].x;

    group.forEach((run, index) => {
      const gap = run.x - prevRight;
      let piece = run.text;
      let tabBefore = false;
      if (index > 0) {
        if (gap > run.fontSize * 2.5) tabBefore = true;
        else if (gap > run.fontSize * 0.15 && !/\s$/.test(text) && !/^\s/.test(piece)) piece = ` ${piece}`;
      }
      const next: StyledText = {
        text: piece,
        bold: run.bold,
        italic: run.italic,
        fontSize: Math.round(run.fontSize * 2) / 2,
        fontFamily: run.fontFamily,
        ...(tabBefore ? { tabBefore } : {}),
      };
      const last = styled[styled.length - 1];
      if (last && sameStyle(last, next)) last.text += next.text;
      else styled.push(next);
      text += (tabBefore ? '\t' : '') + piece;
      prevRight = Math.max(prevRight, run.x + run.width);
    });

    return {
      y: group[0].y,
      x: group[0].x,
      right: prevRight,
      fontSize: Math.max(...group.map((run) => run.fontSize)),
      runs: styled,
      text,
    };
  });
}

function isCentered(line: Line, pageWidth: number, marginLeft: number) {
  const center = (line.x + line.right) / 2;
  return Math.abs(center - pageWidth / 2) < pageWidth * 0.03 && line.x - marginLeft > line.fontSize * 2;
}

function headingKind(fontSize: number, body: number, line: Line): BlockKind | null {
  if (fontSize >= body * 1.6) return 'heading1';
  if (fontSize >= body * 1.2) return 'heading2';
  const letters = line.text.replace(/[^\p{L}]/gu, '');
  const allBold = line.runs.every((run) => run.bold || !run.text.trim());
  const shoutCase = letters.length >= 3 && letters === letters.toUpperCase();
  if (allBold && shoutCase && line.text.trim().length <= 60) return 'heading3';
  return null;
}

function stripBullet(runs: StyledText[]): StyledText[] {
  const [first, ...rest] = runs;
  const stripped = { ...first, text: first.text.replace(BULLET, '') };
  return stripped.text ? [stripped, ...rest] : rest;
}

function appendRuns(target: StyledText[], incoming: StyledText[]) {
  const last = target[target.length - 1];
  const [first, ...rest] = incoming;
  if (!first) return;
  // Lines in a paragraph join with a space, unless a word was hyphenated.
  const joiner = last && /[\p{L}]-$/u.test(last.text) ? '' : ' ';
  if (last && joiner === '') last.text = last.text.slice(0, -1);
  const joined = { ...first, text: joiner + first.text.trimStart() };
  if (last && sameStyle(last, joined)) last.text += joined.text;
  else target.push(joined);
  for (const run of rest) {
    const tail = target[target.length - 1];
    if (sameStyle(tail, run)) tail.text += run.text;
    else target.push({ ...run });
  }
}

export function layoutPages(pages: PageText[]): LayoutResult {
  const allRuns = pages.flatMap((page) => page.runs);
  const body = dominantFontSize(allRuns);
  const textCharacters = allRuns.reduce((total, run) => total + run.text.trim().length, 0);
  const marginLeft = allRuns.length ? median(pages.flatMap((p) => buildLines(p.runs).map((l) => l.x))) : 72;
  const leftEdge = Math.min(marginLeft, ...allRuns.map((run) => run.x));

  const blocks: Block[] = [];

  pages.forEach((page, pageIndex) => {
    const lines = buildLines(page.runs).filter((line) => line.text.trim());
    const fullWidth = Math.max(...lines.map((line) => line.right - leftEdge), 1);
    let current: (Block & { lastLine: Line; lineCount: number }) | null = null;
    let firstOnPage = true;

    for (const line of lines) {
      const heading = headingKind(line.fontSize, body, line);
      const bullet = !heading && BULLET.test(line.text);
      const align = isCentered(line, page.width, leftEdge) ? 'center' : 'left';
      const indent = Math.max(0, Math.round(line.x - leftEdge));

      let startNew = !current;
      if (current) {
        const prev = current.lastLine;
        const gap = prev.y - line.y;
        const lineHeight = Math.max(prev.fontSize, line.fontSize) * 1.25;
        const prevWasShort = prev.right - leftEdge < fullWidth * 0.7;
        const continuationIndent = current.kind === 'bullet' && line.x > current.lastLine.x - 1;
        startNew =
          heading !== null ||
          bullet ||
          current.kind.startsWith('heading') ||
          gap > lineHeight * 1.45 ||
          Math.abs(line.fontSize - prev.fontSize) > 1 ||
          align !== current.align ||
          (align === 'left' && !continuationIndent && Math.abs(line.x - prev.x) > line.fontSize * 1.5) ||
          (prevWasShort && align === 'left' && current.kind !== 'bullet') ||
          line.runs.some((run) => run.tabBefore);
      }

      if (startNew) {
        if (current) blocks.push(finish(current));
        current = {
          kind: heading ?? (bullet ? 'bullet' : 'paragraph'),
          align,
          runs: bullet ? stripBullet(line.runs) : line.runs.map((run) => ({ ...run })),
          indent: align === 'center' ? 0 : indent,
          pageBreakBefore: firstOnPage && pageIndex > 0,
          lastLine: line,
          lineCount: 1,
        };
        firstOnPage = false;
      } else {
        appendRuns(current!.runs, line.runs);
        current!.lastLine = line;
        current!.lineCount += 1;
      }
    }
    if (current) blocks.push(finish(current));
  });

  return {
    blocks,
    bodyFontSize: body,
    marginLeft: leftEdge,
    pageWidth: pages[0]?.width ?? 595.28,
    pageHeight: pages[0]?.height ?? 841.89,
    textCharacters,
  };
}

function finish(block: Block & { lastLine: Line; lineCount: number }): Block {
  const { kind, align, runs, indent, pageBreakBefore } = block;
  return { kind, align, runs, indent, pageBreakBefore };
}
