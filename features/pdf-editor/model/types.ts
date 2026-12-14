/**
 * PDF editor document model.
 *
 * All geometry is in "page points as displayed": origin at the top-left of the
 * page as it appears with the file's own /Rotate applied, x to the right, y
 * downwards, 1 unit = 1 PDF point (1/72 inch). Rotations the user adds in the
 * editor are kept separately on the page entry, so objects stay glued to the
 * paper when a page is turned.
 */

export type Rotation = 0 | 90 | 180 | 270;

export type FontFamily = 'sans' | 'serif' | 'mono';

interface ObjectBase {
  id: string;
  pageId: string;
}

export interface CoverRect {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export interface TextObject extends ObjectBase {
  type: 'text';
  /** Top-left of the first line box. */
  x: number;
  y: number;
  text: string;
  size: number;
  font: FontFamily;
  bold: boolean;
  italic: boolean;
  color: string;
  /** Set when this replaces text already in the PDF: painted over first. */
  cover?: CoverRect;
  /** Identifies the original text run this edit replaces. */
  sourceKey?: string;
  /**
   * Horizontal stretch (1 = none). A corrected line is drawn in a standard
   * font, which is usually wider or narrower than the PDF's own; stretching
   * it to the original width keeps it in place beside the text around it.
   */
  scaleX?: number;
}

export type RectKind = 'whiteout' | 'highlight' | 'shape';

export interface RectObject extends ObjectBase {
  type: 'rect';
  kind: RectKind;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
  opacity: number;
}

export interface InkObject extends ObjectBase {
  type: 'ink';
  points: Array<[number, number]>;
  color: string;
  width: number;
}

export interface ImageObject extends ObjectBase {
  type: 'image';
  x: number;
  y: number;
  w: number;
  h: number;
  assetId: string;
}

export type EditorObject = TextObject | RectObject | InkObject | ImageObject;

export interface PageEntry {
  id: string;
  /** 0-based index of the page in the original file; null for an added blank page. */
  source: number | null;
  /** Extra clockwise rotation added in the editor. */
  rotation: Rotation;
  /** Size as displayed with the file's own rotation, in points. */
  width: number;
  height: number;
}

export type FieldValue = string | boolean;

export interface EditorDoc {
  pages: PageEntry[];
  objects: EditorObject[];
  /** Form field values changed by the user, keyed by fully-qualified field name. */
  fields: Record<string, FieldValue>;
}

export interface ImageAsset {
  bytes: Uint8Array;
  kind: 'png' | 'jpg';
  width: number;
  height: number;
}

export type Tool =
  | 'select'
  | 'edit-text'
  | 'text'
  | 'draw'
  | 'highlight'
  | 'whiteout'
  | 'rect'
  | 'check'
  | 'cross';

/** Baseline position of the first line, as a fraction of font size below the box top. */
export const BASELINE_FACTOR: Record<FontFamily, number> = {
  sans: 0.95,
  serif: 0.94,
  mono: 0.87,
};

export const LINE_HEIGHT = 1.2;

export const CSS_FONT_STACK: Record<FontFamily, string> = {
  sans: 'Helvetica, Arial, "DejaVu Sans", sans-serif',
  serif: '"Times New Roman", Times, "DejaVu Serif", serif',
  mono: '"Courier New", Courier, "DejaVu Sans Mono", monospace',
};
