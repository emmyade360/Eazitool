/**
 * The one way browser code loads pdf.js. It points pdf.js at the worker and
 * decoder assets copied into public/pdf/ by scripts/sync-pdf-worker.mjs, so
 * scanned PDFs with JPEG 2000 / JBIG2 images, CJK text and PDFs that don't
 * embed the standard fonts all render.
 */
type PdfJs = typeof import('pdfjs-dist');
type DocumentParams = Exclude<Parameters<PdfJs['getDocument']>[0], string | URL | ArrayBuffer | ArrayBufferView>;

export const PDFJS_BASE = '/pdf/';

export const PDFJS_ASSETS = {
  wasmUrl: `${PDFJS_BASE}wasm/`,
  cMapUrl: `${PDFJS_BASE}cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${PDFJS_BASE}standard_fonts/`,
  iccUrl: `${PDFJS_BASE}iccs/`,
} as const;

let pdfjsPromise: Promise<PdfJs> | null = null;

/** pdf.js loads lazily: it is only needed once a file has been chosen. */
export function loadPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= import('pdfjs-dist').then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}pdf.worker.min.mjs`;
    return pdfjs;
  });
  return pdfjsPromise;
}

/**
 * Opens a document with the asset URLs filled in. pdf.js detaches the buffer
 * it is given, so pass a copy if you still need the bytes.
 */
export async function getPdfDocument(params: DocumentParams) {
  const pdfjs = await loadPdfJs();
  return pdfjs.getDocument({ ...PDFJS_ASSETS, verbosity: 0, ...params } as DocumentParams);
}

/** All the text in a PDF as one string, or '' for a scan with no text layer. */
export async function readPdfPlainText(data: ArrayBuffer | Uint8Array): Promise<string> {
  const task = await getPdfDocument({ data: data instanceof Uint8Array ? data : new Uint8Array(data) });
  try {
    const doc = await task.promise;
    const parts: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      parts.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
    }
    return parts.join('\n').replace(/\s+/g, ' ').trim();
  } finally {
    await task.destroy();
  }
}
