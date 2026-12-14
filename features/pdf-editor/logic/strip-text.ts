/**
 * Removes original text the user has corrected from a page's own content, so
 * the saved PDF contains only the new wording: copy-paste, search and CV
 * screening software (ATS) no longer find the old text hidden under the edit.
 *
 * Each text-showing operator whose starting point lies inside a corrected
 * area is replaced by an empty TJ that moves the text position by exactly the
 * same amount, so text later on the same line stays where it was. Widths come
 * from the font's /Widths (simple fonts) or /W (Identity-encoded CID fonts).
 * Where a width can't be worked out, the operator is kept: the page falls
 * back to the cover painted over it, as before.
 */

type Lib = typeof import('@cantoo/pdf-lib');
type PDFPage = import('@cantoo/pdf-lib').PDFPage;
type PDFDict = import('@cantoo/pdf-lib').PDFDict;

export interface UserRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// ── Tokenizer ────────────────────────────────────────────────────────────────

type Token =
  | { kind: 'num'; value: number; start: number; end: number }
  | { kind: 'str'; bytes: number[]; start: number; end: number }
  | { kind: 'name'; value: string; start: number; end: number }
  | { kind: 'arr-open' | 'arr-close' | 'dict-open' | 'dict-close'; start: number; end: number }
  | { kind: 'op'; value: string; start: number; end: number };

const WHITE = new Set([0x00, 0x09, 0x0a, 0x0c, 0x0d, 0x20]);
const DELIM = new Set([0x28, 0x29, 0x3c, 0x3e, 0x5b, 0x5d, 0x7b, 0x7d, 0x2f, 0x25]);

export function* tokenize(data: Uint8Array): Generator<Token> {
  let i = 0;
  const n = data.length;
  while (i < n) {
    const c = data[i];
    if (WHITE.has(c)) {
      i++;
      continue;
    }
    if (c === 0x25) {
      // % comment
      while (i < n && data[i] !== 0x0a && data[i] !== 0x0d) i++;
      continue;
    }
    const start = i;
    if (c === 0x28) {
      // ( literal string )
      const bytes: number[] = [];
      let depth = 1;
      i++;
      while (i < n && depth > 0) {
        const b = data[i];
        if (b === 0x5c) {
          const e = data[i + 1];
          i += 2;
          if (e === 0x6e) bytes.push(0x0a);
          else if (e === 0x72) bytes.push(0x0d);
          else if (e === 0x74) bytes.push(0x09);
          else if (e === 0x62) bytes.push(0x08);
          else if (e === 0x66) bytes.push(0x0c);
          else if (e === 0x0d) {
            if (data[i] === 0x0a) i++;
          } else if (e === 0x0a) {
            // line continuation
          } else if (e >= 0x30 && e <= 0x37) {
            let octal = e - 0x30;
            for (let k = 0; k < 2 && data[i] >= 0x30 && data[i] <= 0x37; k++) octal = octal * 8 + (data[i++] - 0x30);
            bytes.push(octal & 0xff);
          } else bytes.push(e);
          continue;
        }
        if (b === 0x28) depth++;
        if (b === 0x29 && --depth === 0) {
          i++;
          break;
        }
        bytes.push(b);
        i++;
      }
      yield { kind: 'str', bytes, start, end: i };
      continue;
    }
    if (c === 0x3c) {
      if (data[i + 1] === 0x3c) {
        i += 2;
        yield { kind: 'dict-open', start, end: i };
        continue;
      }
      // <hex string>
      i++;
      let hex = '';
      while (i < n && data[i] !== 0x3e) {
        if (!WHITE.has(data[i])) hex += String.fromCharCode(data[i]);
        i++;
      }
      i++;
      if (hex.length % 2) hex += '0';
      const bytes: number[] = [];
      for (let k = 0; k < hex.length; k += 2) bytes.push(parseInt(hex.slice(k, k + 2), 16));
      yield { kind: 'str', bytes, start, end: i };
      continue;
    }
    if (c === 0x3e && data[i + 1] === 0x3e) {
      i += 2;
      yield { kind: 'dict-close', start, end: i };
      continue;
    }
    if (c === 0x5b || c === 0x5d) {
      i++;
      yield { kind: c === 0x5b ? 'arr-open' : 'arr-close', start, end: i };
      continue;
    }
    if (c === 0x7b || c === 0x7d) {
      i++; // PostScript braces: not used in page content; skip.
      continue;
    }
    if (c === 0x2f) {
      i++;
      while (i < n && !WHITE.has(data[i]) && !DELIM.has(data[i])) i++;
      yield { kind: 'name', value: String.fromCharCode(...data.subarray(start + 1, i)), start, end: i };
      continue;
    }
    while (i < n && !WHITE.has(data[i]) && !DELIM.has(data[i])) i++;
    if (i === start) {
      i++; // stray delimiter
      continue;
    }
    const word = String.fromCharCode(...data.subarray(start, i));
    const num = /^[+-]?(\d+\.?\d*|\.\d+)$/.test(word) ? Number(word) : NaN;
    if (!Number.isNaN(num)) {
      yield { kind: 'num', value: num, start, end: i };
      continue;
    }
    yield { kind: 'op', value: word, start, end: i };
    if (word === 'ID') {
      // Inline image data runs until whitespace + EI + whitespace.
      i++;
      while (i < n) {
        if (WHITE.has(data[i]) && data[i + 1] === 0x45 && data[i + 2] === 0x49 && (i + 3 >= n || WHITE.has(data[i + 3]))) {
          i += 3;
          break;
        }
        i++;
      }
      yield { kind: 'op', value: 'EI', start: i - 2, end: i };
    }
  }
}

// ── Fonts ────────────────────────────────────────────────────────────────────

const STANDARD_14 = new Set([
  'Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique',
  'Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique',
  'Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic',
  'Symbol', 'ZapfDingbats',
]);

let standardFonts: typeof import('@pdf-lib/standard-fonts') | null = null;
const codeNames = new Map<string, Map<number, string>>();

/** Character code → glyph name for one of the built-in encodings. */
function namesFor(encoding: 'WinAnsi' | 'Symbol' | 'ZapfDingbats'): Map<number, string> {
  let map = codeNames.get(encoding);
  if (!map) {
    map = new Map();
    const enc = standardFonts!.Encodings[encoding];
    for (const cp of enc.supportedCodePoints) {
      const { code, name } = enc.encodeUnicodeCodePoint(cp);
      if (!map.has(code)) map.set(code, name);
    }
    codeNames.set(encoding, map);
  }
  return map;
}

/**
 * Widths for the 14 built-in PDF fonts, which files often use with no /Widths
 * (pdf-lib, pdfkit and many CV builders write them that way).
 */
function standardMetrics(baseFont: string): FontMetrics | null {
  const name = baseFont.replace(/^\/?([A-Z]{6}\+)?/, '');
  if (!standardFonts || !STANDARD_14.has(name)) return null;
  const font = standardFonts.Font.load(name as never);
  const names = namesFor(name === 'Symbol' ? 'Symbol' : name === 'ZapfDingbats' ? 'ZapfDingbats' : 'WinAnsi');
  return {
    bytes: 1,
    width: (code) => {
      const glyph = names.get(code);
      return (glyph && Number(font.getWidthOfGlyph(glyph))) || 0;
    },
  };
}

/** Loads the built-in font metrics once, before saving. */
export async function loadStandardFontMetrics(): Promise<void> {
  standardFonts ??= await import('@pdf-lib/standard-fonts');
}

interface FontMetrics {
  /** Bytes per character code. */
  bytes: 1 | 2;
  width: (code: number) => number;
}

function fontMetrics(lib: Lib, font: PDFDict): FontMetrics | null {
  const { PDFName, PDFArray, PDFNumber, PDFDict: Dict } = lib;
  const num = (v: unknown) => (v instanceof PDFNumber ? v.asNumber() : undefined);
  const subtype = font.get(PDFName.of('Subtype'))?.toString();

  if (subtype === '/Type0') {
    if (font.get(PDFName.of('Encoding'))?.toString() !== '/Identity-H') return null;
    const descendants = font.lookup(PDFName.of('DescendantFonts'));
    const cid = descendants instanceof PDFArray ? descendants.lookup(0) : null;
    if (!(cid instanceof Dict)) return null;
    const dw = num(cid.lookup(PDFName.of('DW'))) ?? 1000;
    const widths = new Map<number, number>();
    const w = cid.lookup(PDFName.of('W'));
    if (w instanceof PDFArray) {
      for (let k = 0; k < w.size(); ) {
        const first = num(w.lookup(k));
        const next = w.lookup(k + 1);
        if (first === undefined) break;
        if (next instanceof PDFArray) {
          for (let j = 0; j < next.size(); j++) widths.set(first + j, num(next.lookup(j)) ?? dw);
          k += 2;
        } else {
          const last = num(next);
          const width = num(w.lookup(k + 2));
          if (last === undefined || width === undefined) break;
          for (let c = first; c <= last; c++) widths.set(c, width);
          k += 3;
        }
      }
    }
    return { bytes: 2, width: (code) => widths.get(code) ?? dw };
  }

  const widths = font.lookup(PDFName.of('Widths'));
  const firstChar = num(font.lookup(PDFName.of('FirstChar')));
  if (!(widths instanceof PDFArray) || firstChar === undefined) {
    const base = font.get(PDFName.of('BaseFont'))?.toString();
    return subtype === '/Type1' && base ? standardMetrics(base) : null;
  }
  const descriptor = font.lookup(PDFName.of('FontDescriptor'));
  const missing = descriptor instanceof Dict ? (num(descriptor.lookup(PDFName.of('MissingWidth'))) ?? 0) : 0;
  const list = Array.from({ length: widths.size() }, (_, k) => num(widths.lookup(k)) ?? missing);
  return { bytes: 1, width: (code) => list[code - firstChar] ?? missing };
}

// ── Interpreter ──────────────────────────────────────────────────────────────

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[1] * n[2],
    m[0] * n[1] + m[1] * n[3],
    m[2] * n[0] + m[3] * n[2],
    m[2] * n[1] + m[3] * n[3],
    m[4] * n[0] + m[5] * n[2] + n[4],
    m[4] * n[1] + m[5] * n[3] + n[5],
  ];
}

interface TextState {
  font: FontMetrics | null;
  size: number;
  charSpace: number;
  wordSpace: number;
  scale: number;
  leading: number;
  rise: number;
}

interface Splice {
  start: number;
  end: number;
  text: string;
}

const fmt = (v: number) => (Math.round(v * 1000) / 1000).toString();

/**
 * Works out which text-showing operators start inside `rects` (user space)
 * and returns the edits that blank them while keeping the text position.
 */
export function planTextRemoval(data: Uint8Array, rects: UserRect[], fontFor: (name: string) => FontMetrics | null): Splice[] {
  const splices: Splice[] = [];
  const stack: Array<{ ctm: Matrix; ts: TextState }> = [];
  let ctm: Matrix = IDENTITY;
  let ts: TextState = { font: null, size: 0, charSpace: 0, wordSpace: 0, scale: 1, leading: 0, rise: 0 };
  let tm: Matrix = IDENTITY;
  let tlm: Matrix = IDENTITY;
  let operands: Token[] = [];
  let arrayDepth = 0;
  let arrayItems: Token[] = [];

  const inside = (x: number, y: number) =>
    rects.some((r) => x >= r.x - 0.5 && x <= r.x + r.width + 0.5 && y >= r.y - 0.5 && y <= r.y + r.height + 0.5);

  const nextLine = (tx: number, ty: number) => {
    tlm = multiply([1, 0, 0, 1, tx, ty], tlm);
    tm = tlm;
  };

  /** Advance in unscaled text space for one string, or null if unknown. */
  const advance = (bytes: number[]): number | null => {
    const font = ts.font;
    if (!font) return null;
    let total = 0;
    for (let k = 0; k + font.bytes <= bytes.length; k += font.bytes) {
      const code = font.bytes === 2 ? (bytes[k] << 8) | bytes[k + 1] : bytes[k];
      total += (font.width(code) / 1000) * ts.size + ts.charSpace + (font.bytes === 1 && code === 32 ? ts.wordSpace : 0);
    }
    return total * ts.scale;
  };

  /** Handles one show; returns the TJ number that reproduces its move, or null to keep it. */
  const show = (items: Array<number[] | number>): { kept: boolean; move: number | null } => {
    const origin = multiply(multiply([1, 0, 0, 1, 0, ts.rise], tm), ctm);
    const hit = inside(origin[4], origin[5]);
    let tx = 0;
    let known = true;
    for (const item of items) {
      if (typeof item === 'number') tx -= (item / 1000) * ts.size * ts.scale;
      else {
        const a = advance(item);
        if (a === null) known = false;
        else tx += a;
      }
    }
    if (known) tm = multiply([1, 0, 0, 1, tx, 0], tm);
    if (!hit) return { kept: true, move: null };
    if (!known || !(ts.size * ts.scale)) return { kept: true, move: null };
    return { kept: false, move: (-tx * 1000) / (ts.size * ts.scale) };
  };

  for (const token of tokenize(data)) {
    if (token.kind === 'arr-open') {
      if (arrayDepth++ === 0) arrayItems = [token];
      continue;
    }
    if (token.kind === 'arr-close') {
      if (--arrayDepth === 0) {
        arrayItems.push(token);
        operands.push({ kind: 'str', bytes: [], start: arrayItems[0].start, end: token.end, array: arrayItems } as Token & { array: Token[] });
      }
      continue;
    }
    if (arrayDepth > 0) {
      arrayItems.push(token);
      continue;
    }
    if (token.kind !== 'op') {
      operands.push(token);
      continue;
    }

    const op = token.value;
    const nums = operands.filter((t): t is Extract<Token, { kind: 'num' }> => t.kind === 'num').map((t) => t.value);
    const start = operands[0]?.start ?? token.start;

    switch (op) {
      case 'q':
        stack.push({ ctm, ts: { ...ts } });
        break;
      case 'Q': {
        const saved = stack.pop();
        if (saved) ({ ctm, ts } = saved);
        break;
      }
      case 'cm':
        if (nums.length === 6) ctm = multiply(nums as Matrix, ctm);
        break;
      case 'BT':
        tm = tlm = IDENTITY;
        break;
      case 'Tf': {
        const name = operands.find((t) => t.kind === 'name');
        ts.font = name && name.kind === 'name' ? fontFor(name.value) : null;
        ts.size = nums[0] ?? ts.size;
        break;
      }
      case 'Tc':
        ts.charSpace = nums[0] ?? 0;
        break;
      case 'Tw':
        ts.wordSpace = nums[0] ?? 0;
        break;
      case 'Tz':
        ts.scale = (nums[0] ?? 100) / 100;
        break;
      case 'TL':
        ts.leading = nums[0] ?? 0;
        break;
      case 'Ts':
        ts.rise = nums[0] ?? 0;
        break;
      case 'Td':
        nextLine(nums[0] ?? 0, nums[1] ?? 0);
        break;
      case 'TD':
        ts.leading = -(nums[1] ?? 0);
        nextLine(nums[0] ?? 0, nums[1] ?? 0);
        break;
      case 'Tm':
        if (nums.length === 6) tm = tlm = nums as Matrix;
        break;
      case 'T*':
        nextLine(0, -ts.leading);
        break;
      case 'Tj':
      case "'":
      case '"': {
        if (op === "'") nextLine(0, -ts.leading);
        if (op === '"') {
          ts.wordSpace = nums[0] ?? ts.wordSpace;
          ts.charSpace = nums[1] ?? ts.charSpace;
          nextLine(0, -ts.leading);
        }
        const str = operands.find((t) => t.kind === 'str');
        const result = show([str && str.kind === 'str' ? str.bytes : []]);
        if (!result.kept && result.move !== null) {
          const prefix = op === "'" ? 'T* ' : op === '"' ? `${fmt(nums[0] ?? 0)} Tw ${fmt(nums[1] ?? 0)} Tc T* ` : '';
          splices.push({ start, end: token.end, text: `${prefix}[${fmt(result.move)}] TJ` });
        }
        break;
      }
      case 'TJ': {
        const arr = operands.find((t) => 'array' in t) as (Token & { array: Token[] }) | undefined;
        const items: Array<number[] | number> = [];
        for (const t of arr?.array ?? []) {
          if (t.kind === 'num') items.push(t.value);
          else if (t.kind === 'str') items.push(t.bytes);
        }
        const result = show(items);
        if (!result.kept && result.move !== null) splices.push({ start, end: token.end, text: `[${fmt(result.move)}] TJ` });
        break;
      }
    }
    operands = [];
  }
  return splices;
}

export function applySplices(data: Uint8Array, splices: Splice[]): Uint8Array {
  const parts: Uint8Array[] = [];
  let at = 0;
  const encoder = new TextEncoder();
  for (const s of [...splices].sort((a, b) => a.start - b.start)) {
    parts.push(data.subarray(at, s.start), encoder.encode(s.text));
    at = s.end;
  }
  parts.push(data.subarray(at));
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

/**
 * Rewrites the page's content without the text that starts inside `rects`.
 * Returns how many text operators were removed. Never throws: a page it can't
 * read is left as it was.
 */
export function removeTextInRects(lib: Lib, page: PDFPage, rects: UserRect[]): number {
  if (rects.length === 0) return 0;
  try {
    const { PDFName, PDFArray, PDFRawStream, PDFDict: Dict, decodePDFRawStream } = lib;
    const contents = page.node.Contents();
    const streams = contents instanceof PDFArray ? Array.from({ length: contents.size() }, (_, k) => contents.lookup(k)) : [contents];
    if (streams.some((s) => !(s instanceof PDFRawStream))) return 0;
    const chunks = (streams as Array<import('@cantoo/pdf-lib').PDFRawStream>).map((s) => decodePDFRawStream(s).decode());
    // Content may be split across streams at any token boundary: read them as one.
    const joined = new Uint8Array(chunks.reduce((sum, c) => sum + c.length + 1, 0));
    let offset = 0;
    for (const c of chunks) {
      joined.set(c, offset);
      joined[offset + c.length] = 0x0a;
      offset += c.length + 1;
    }

    const fonts = page.node.Resources()?.lookup(PDFName.of('Font'));
    const cache = new Map<string, FontMetrics | null>();
    const fontFor = (name: string) => {
      if (!cache.has(name)) {
        const font = fonts instanceof Dict ? fonts.lookup(PDFName.of(name)) : null;
        cache.set(name, font instanceof Dict ? fontMetrics(lib, font) : null);
      }
      return cache.get(name)!;
    };

    const splices = planTextRemoval(joined, rects, fontFor);
    if (splices.length === 0) return 0;
    const stream = page.doc.context.flateStream(applySplices(joined, splices));
    page.node.set(PDFName.of('Contents'), page.doc.context.register(stream));
    return splices.length;
  } catch {
    return 0;
  }
}
