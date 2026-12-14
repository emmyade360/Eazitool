/**
 * Which downloadable font to embed for a CSS font stack, so the PDF uses the
 * same letter widths the editor laid the page out with. Word's own fonts are
 * mapped to their free metric-compatible twins on Google Fonts (Calibri →
 * Carlito, Arial → Arimo, Times New Roman → Tinos, Georgia → Gelasio…).
 */

const GOOGLE_FOR: Record<string, string> = {
  calibri: 'Carlito',
  'calibri light': 'Carlito',
  carlito: 'Carlito',
  cambria: 'Caladea',
  caladea: 'Caladea',
  arial: 'Arimo',
  'arial narrow': 'Arimo',
  arimo: 'Arimo',
  helvetica: 'Arimo',
  'helvetica neue': 'Arimo',
  'liberation sans': 'Arimo',
  'times new roman': 'Tinos',
  times: 'Tinos',
  tinos: 'Tinos',
  'liberation serif': 'Tinos',
  georgia: 'Gelasio',
  gelasio: 'Gelasio',
  'courier new': 'Cousine',
  courier: 'Cousine',
  cousine: 'Cousine',
  consolas: 'Inconsolata',
  inconsolata: 'Inconsolata',
  'lucida console': 'Cousine',
  verdana: 'Open Sans',
  tahoma: 'Open Sans',
  'segoe ui': 'Open Sans',
  'lucida sans': 'Open Sans',
  'open sans': 'Open Sans',
  'trebuchet ms': 'Fira Sans',
  'fira sans': 'Fira Sans',
  'comic sans ms': 'Comic Neue',
  'comic neue': 'Comic Neue',
  impact: 'Anton',
  anton: 'Anton',
  garamond: 'EB Garamond',
  'eb garamond': 'EB Garamond',
  'palatino linotype': 'EB Garamond',
  palatino: 'EB Garamond',
  'book antiqua': 'EB Garamond',
  'century gothic': 'Questrial',
  questrial: 'Questrial',
  roboto: 'Roboto',
  lato: 'Lato',
  montserrat: 'Montserrat',
  poppins: 'Poppins',
  'noto sans': 'Noto Sans',
  'noto serif': 'Noto Serif',
  'sans-serif': 'Arimo',
  serif: 'Tinos',
  monospace: 'Cousine',
};

/** Every family the PDF export may ask the font route for. */
export const EMBEDDABLE_FAMILIES = new Set(Object.values(GOOGLE_FOR));

/** Most characters one font request may ask for. */
export const MAX_FONT_CHARS = 2000;

/** Fonts with only regular and bold on Google Fonts. */
const TWO_WEIGHTS = new Set(['Carlito', 'Caladea', 'Arimo', 'Tinos', 'Cousine', 'Gelasio', 'Comic Neue', 'Anton', 'Questrial']);

export interface FontChoice {
  /** Google Fonts family name. */
  family: string;
  weight: number;
  italic: boolean;
  /** For the offline fallback. */
  serif: boolean;
}

export function splitFamilies(stack: string): string[] {
  return stack
    .split(',')
    .map((f) => f.trim().replace(/^["']|["']$/g, '').toLowerCase())
    .filter(Boolean);
}

export function chooseFont(stack: string, cssWeight: string | number, cssStyle: string): FontChoice {
  const families = splitFamilies(stack);
  const family = families.map((f) => GOOGLE_FOR[f]).find(Boolean) ?? 'Arimo';
  const numeric = typeof cssWeight === 'number' ? cssWeight : cssWeight === 'bold' ? 700 : Number(cssWeight) || 400;
  const weight = TWO_WEIGHTS.has(family) ? (numeric >= 600 ? 700 : 400) : Math.min(900, Math.max(100, Math.round(numeric / 100) * 100));
  const serif = ['Tinos', 'Caladea', 'Gelasio', 'EB Garamond', 'Noto Serif'].includes(family);
  // Anton and Questrial have one style only.
  const single = family === 'Anton' || family === 'Questrial';
  return { family, weight: single ? 400 : weight, italic: !single && /italic|oblique/i.test(cssStyle), serif };
}

export function fontKey(choice: FontChoice): string {
  return `${choice.family}|${choice.weight}|${choice.italic ? 'i' : 'n'}`;
}

/**
 * Our font route, which fetches this style from Google Fonts as TrueType,
 * limited to the characters the document uses. Only the set of letters is
 * sent, never the document.
 */
export function fontRouteUrl(choice: FontChoice, chars: string): string {
  const params = new URLSearchParams({ family: choice.family, weight: String(choice.weight), italic: choice.italic ? '1' : '0', text: chars });
  return `/api/font?${params}`;
}

/** The Google Fonts CSS address for one style and set of characters. */
export function googleFontCssUrl(choice: FontChoice, chars: string): string {
  const family = encodeURIComponent(choice.family).replace(/%20/g, '+');
  const axis = choice.family === 'Anton' || choice.family === 'Questrial' ? '' : `:ital,wght@${choice.italic ? 1 : 0},${choice.weight}`;
  return `https://fonts.googleapis.com/css2?family=${family}${axis}&text=${encodeURIComponent(chars)}`;
}

/** The first font file address in a Google Fonts stylesheet. */
export function fontUrlFromCss(css: string): string | null {
  return /src:\s*url\((['"]?)([^'")]+)\1\)/.exec(css)?.[2] ?? null;
}

/** Parses `rgb(…)`/`rgba(…)` from getComputedStyle into 0–1 channels. */
export function parseCssColor(value: string): { r: number; g: number; b: number; a: number } | null {
  const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/.exec(value);
  if (!m) return null;
  const alpha = m[4] === undefined ? 1 : m[4].endsWith('%') ? Number(m[4].slice(0, -1)) / 100 : Number(m[4]);
  return { r: Number(m[1]) / 255, g: Number(m[2]) / 255, b: Number(m[3]) / 255, a: alpha };
}

/** Words of a text node with their offsets, each with its trailing spaces cut off. */
export function wordsOf(text: string): Array<{ word: string; start: number; end: number }> {
  const out: Array<{ word: string; start: number; end: number }> = [];
  for (const m of text.matchAll(/[^\s ]+/gu)) out.push({ word: m[0], start: m.index, end: m.index + m[0].length });
  return out;
}
