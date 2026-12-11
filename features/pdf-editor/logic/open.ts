type Lib = typeof import('@cantoo/pdf-lib');

export class PdfPasswordError extends Error {
  constructor() {
    super('This PDF is password-protected. Enter its password to continue.');
  }
}

/**
 * Loads a PDF for modification. Encrypted files are decrypted with the given
 * password — an empty one opens the common "permissions only" PDFs (no open
 * password, but editing restricted) — so the saved copy contains the edits.
 * Loading with `ignoreEncryption` instead silently writes edits that viewers
 * can't show.
 */
export async function openForEditing(lib: Lib, bytes: Uint8Array, password?: string) {
  try {
    return await lib.PDFDocument.load(bytes, { updateMetadata: false });
  } catch (error) {
    if (!(error instanceof Error) || !/encrypt/i.test(error.message)) throw error;
  }
  let pdf;
  try {
    pdf = await lib.PDFDocument.load(bytes, { password: password ?? '', updateMetadata: false });
  } catch (error) {
    if (error instanceof Error && /password/i.test(error.message)) throw new PdfPasswordError();
    throw error;
  }
  stripEncryptionLeftovers(lib, pdf);
  return pdf;
}

/**
 * After decryption the file's old cross-reference streams (whose dictionaries
 * still name /Encrypt) and the encryption dictionary itself linger as
 * ordinary objects. Saved as-is, readers treat the new — unencrypted — file
 * as encrypted again and show garbage or refuse it. Drop them.
 */
export function stripEncryptionLeftovers(lib: Lib, pdf: Awaited<ReturnType<Lib['PDFDocument']['load']>>) {
  const { PDFName, PDFDict } = lib;
  const XREF = PDFName.of('XRef');
  const STANDARD = PDFName.of('Standard');
  for (const [ref, object] of pdf.context.enumerateIndirectObjects()) {
    const dict = object instanceof PDFDict ? object : (object as { dict?: unknown }).dict;
    if (!(dict instanceof PDFDict)) continue;
    const isXref = dict.get(PDFName.of('Type')) === XREF;
    const isEncryptDict =
      dict.get(PDFName.of('Filter')) === STANDARD && dict.has(PDFName.of('O')) && dict.has(PDFName.of('U'));
    if (isXref || isEncryptDict) pdf.context.delete(ref);
  }
  delete (pdf.context.trailerInfo as { Encrypt?: unknown }).Encrypt;
}
