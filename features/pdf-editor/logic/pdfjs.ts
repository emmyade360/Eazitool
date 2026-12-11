import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { FontFamily, Rotation } from '../model/types';
import { normalizeRotation, type PdfBox } from './geometry';
import { familyFromFontName, groupTextRuns, type DisplayTextItem, type TextRun } from './text-runs';
import { PdfPasswordError } from './open';
import { parsePdfFontName } from '@/lib/convert/pdf-text';

type PdfJs = typeof import('pdfjs-dist');

let pdfjsPromise: Promise<PdfJs> | null = null;

/** pdf.js loads lazily: it is only needed once a file has been chosen. */
export function loadPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= import('pdfjs-dist').then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf/pdf.worker.min.mjs';
    return pdfjs;
  });
  return pdfjsPromise;
}

export class PdfWrongPasswordError extends PdfPasswordError {}

export interface SourcePageInfo {
  index: number;
  box: PdfBox;
  rotation: Rotation;
  /** Display size in points (with the file's own rotation). */
  width: number;
  height: number;
}

export interface OpenedPdf {
  pdf: PDFDocumentProxy;
  pages: SourcePageInfo[];
  hasForm: boolean;
  destroy: () => Promise<void>;
}

export async function openPdf(bytes: Uint8Array, password?: string): Promise<OpenedPdf> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({
    // pdf.js transfers (detaches) the buffer it is given; keep ours intact for saving.
    data: bytes.slice(),
    password,
    fontExtraProperties: true,
    verbosity: 0,
  } as Parameters<PdfJs['getDocument']>[0]);
  let pdf: PDFDocumentProxy;
  try {
    pdf = await task.promise;
  } catch (error) {
    await task.destroy().catch(() => {});
    const name = (error as { name?: string })?.name;
    const code = (error as { code?: number })?.code;
    if (name === 'PasswordException') {
      throw code === pdfjs.PasswordResponses.INCORRECT_PASSWORD
        ? new PdfWrongPasswordError()
        : new PdfPasswordError();
    }
    throw error;
  }

  const pages: SourcePageInfo[] = [];
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const page = await pdf.getPage(n);
    const viewport = page.getViewport({ scale: 1 });
    pages.push({
      index: n - 1,
      box: page.view as PdfBox,
      rotation: normalizeRotation(page.rotate),
      width: viewport.width,
      height: viewport.height,
    });
  }

  // getFieldObjects() is empty for some valid forms, so also look for
  // widgets on the first pages (pages further on report theirs when shown).
  let hasForm = false;
  try {
    const fields = await pdf.getFieldObjects();
    hasForm = !!fields && Object.keys(fields).length > 0;
    for (let n = 1; !hasForm && n <= Math.min(pdf.numPages, 20); n += 1) {
      const annotations = (await (await pdf.getPage(n)).getAnnotations()) as RawWidget[];
      hasForm = annotations.some((a) => a.subtype === 'Widget' && !!a.fieldName && !a.pushButton);
    }
  } catch {
    hasForm = false;
  }

  return { pdf, pages, hasForm, destroy: () => task.destroy() };
}

/** Text lines on one page, in display points, for the Edit-text tool. */
export async function readTextRuns(page: PDFPageProxy): Promise<TextRun[]> {
  const pdfjs = await loadPdfJs();
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  // Real font names (which carry Bold/Italic) are only known once the page's
  // fonts have been loaded, which rendering or the operator list does.
  await page.getOperatorList();

  const fontCache = new Map<string, { family: FontFamily; bold: boolean; italic: boolean }>();
  const fontFor = (id: string) => {
    let info = fontCache.get(id);
    if (!info) {
      let name: string | undefined;
      try {
        name = (page.commonObjs.get(id) as { name?: string } | undefined)?.name;
      } catch {
        name = undefined;
      }
      const parsed = parsePdfFontName(name);
      info = {
        family: familyFromFontName(name, content.styles[id]?.fontFamily),
        bold: parsed.bold,
        italic: parsed.italic,
      };
      fontCache.set(id, info);
    }
    return info;
  };

  const items: DisplayTextItem[] = [];
  for (const raw of content.items) {
    if (!('str' in raw) || !raw.str) continue;
    const t = pdfjs.Util.transform(viewport.transform, raw.transform as number[]);
    const size = Math.hypot(t[2], t[3]);
    const font = fontFor(raw.fontName);
    items.push({
      str: raw.str,
      x: t[4],
      baseline: t[5],
      size,
      // item.width is in user units along the text direction.
      width: raw.width * viewport.scale,
      family: font.family,
      bold: font.bold,
      italic: font.italic,
      upright: t[0] > 0 && Math.abs(t[1]) < Math.abs(t[0]) * 0.01,
    });
  }
  return groupTextRuns(items, `${page.pageNumber - 1}:`);
}

export interface FieldWidget {
  id: string;
  name: string;
  kind: 'text' | 'checkbox' | 'radio' | 'select';
  /** Display rect in points. */
  x: number;
  y: number;
  w: number;
  h: number;
  multiline: boolean;
  readOnly: boolean;
  maxLength: number | null;
  /** Checkbox "on" value or this radio button's value. */
  onValue: string;
  options: { value: string; label: string }[];
  initial: string | boolean;
}

interface RawWidget {
  id: string;
  subtype: string;
  fieldName?: string;
  fieldType?: string;
  rect: number[];
  checkBox?: boolean;
  radioButton?: boolean;
  pushButton?: boolean;
  multiLine?: boolean;
  readOnly?: boolean;
  hidden?: boolean;
  maxLen?: number;
  exportValue?: string;
  buttonValue?: string;
  fieldValue?: string | string[];
  options?: { exportValue: string; displayValue: string }[];
}

/** Fillable form widgets on one page, positioned in display points. */
export async function readFormWidgets(page: PDFPageProxy): Promise<FieldWidget[]> {
  const viewport = page.getViewport({ scale: 1 });
  const annotations = (await page.getAnnotations({ intent: 'display' })) as RawWidget[];
  const widgets: FieldWidget[] = [];

  for (const a of annotations) {
    if (a.subtype !== 'Widget' || !a.fieldName || a.hidden || a.pushButton) continue;
    const [x1, y1] = viewport.convertToViewportPoint(a.rect[0], a.rect[1]) as number[];
    const [x2, y2] = viewport.convertToViewportPoint(a.rect[2], a.rect[3]) as number[];
    const rect = { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
    if (rect.w < 2 || rect.h < 2) continue;
    const value = Array.isArray(a.fieldValue) ? a.fieldValue[0] ?? '' : a.fieldValue ?? '';

    let kind: FieldWidget['kind'] | null = null;
    let initial: string | boolean = '';
    let onValue = '';
    if (a.fieldType === 'Tx') {
      kind = 'text';
      initial = value;
    } else if (a.fieldType === 'Btn' && a.checkBox) {
      kind = 'checkbox';
      onValue = a.exportValue ?? 'Yes';
      initial = value !== '' && value !== 'Off' && value === onValue;
    } else if (a.fieldType === 'Btn' && a.radioButton) {
      kind = 'radio';
      onValue = a.buttonValue ?? '';
      initial = value === onValue ? onValue : '';
    } else if (a.fieldType === 'Ch') {
      kind = 'select';
      initial = value;
    }
    if (!kind) continue;

    widgets.push({
      id: a.id,
      name: a.fieldName,
      kind,
      ...rect,
      multiline: !!a.multiLine,
      readOnly: !!a.readOnly,
      maxLength: a.maxLen && a.maxLen > 0 ? a.maxLen : null,
      onValue,
      options: (a.options ?? []).map((o) => ({ value: o.exportValue, label: o.displayValue || o.exportValue })),
      initial,
    });
  }
  return widgets;
}
