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
 * After decryption, leftovers of the encrypted file linger as ordinary
 * objects: its cross-reference streams (whose dictionaries still name
 * /Encrypt), the encryption dictionary itself, and the object streams whose
 * contents were already unpacked. Cross-reference streams are never
 * encrypted, so the library's attempt to decrypt them leaves them as
 * unparsed raw objects that get copied out byte for byte. Saved as-is,
 * readers may treat the new, unencrypted file as encrypted again or as
 * damaged. Drop them all.
 */
export function stripEncryptionLeftovers(lib: Lib, pdf: Awaited<ReturnType<Lib['PDFDocument']['load']>>) {
  const { PDFName, PDFDict, PDFInvalidObject } = lib;
  const XREF = PDFName.of('XRef');
  const OBJSTM = PDFName.of('ObjStm');
  const STANDARD = PDFName.of('Standard');
  const latin1 = new TextDecoder('latin1');
  for (const [ref, object] of pdf.context.enumerateIndirectObjects()) {
    if (object instanceof PDFInvalidObject) {
      const head = latin1.decode((object as unknown as { data: Uint8Array }).data.subarray(0, 2048));
      if (/\/Type\s*\/XRef\b/.test(head)) pdf.context.delete(ref);
      continue;
    }
    const dict = object instanceof PDFDict ? object : (object as { dict?: unknown }).dict;
    if (!(dict instanceof PDFDict)) continue;
    const type = dict.get(PDFName.of('Type'));
    const isEncryptDict =
      dict.get(PDFName.of('Filter')) === STANDARD && dict.has(PDFName.of('O')) && dict.has(PDFName.of('U'));
    if (type === XREF || type === OBJSTM || isEncryptDict) pdf.context.delete(ref);
  }
  delete (pdf.context.trailerInfo as { Encrypt?: unknown }).Encrypt;
}
