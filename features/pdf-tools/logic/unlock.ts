import { PdfPasswordError, openForEditing } from '@/lib/pdf/decrypt';

/**
 * - none: not protected at all.
 * - restrictions: opens without a password, but printing, copying or editing
 *   is restricted (an "owner" password only).
 * - password: needs a password to open (bank statements, payslips).
 */
export type LockState = 'none' | 'restrictions' | 'password';

export class NotAPdfError extends Error {
  constructor() {
    super('This file couldn’t be read as a PDF. It may be damaged.');
    this.name = 'NotAPdfError';
  }
}

async function lib() {
  return import('@cantoo/pdf-lib');
}

/** Tells what kind of protection a PDF has, without needing its password. */
export async function inspectPdf(bytes: Uint8Array): Promise<LockState> {
  const { PDFDocument } = await lib();
  try {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    return pdf.isEncrypted ? 'restrictions' : 'none';
  } catch (error) {
    if (!(error instanceof Error) || !/encrypt/i.test(error.message)) throw new NotAPdfError();
  }
  try {
    await PDFDocument.load(bytes, { password: '', updateMetadata: false });
    return 'restrictions';
  } catch (error) {
    if (error instanceof Error && /password/i.test(error.message)) return 'password';
    throw new NotAPdfError();
  }
}

export interface Unlocked {
  bytes: Uint8Array;
  pages: number;
}

/**
 * Opens the PDF with its password and saves a copy with no encryption at all,
 * so it opens without a password and has no print/copy/edit restrictions.
 * The copy is re-opened without a password before it is returned, so the
 * user never downloads a file that still asks for one.
 *
 * @throws PdfPasswordError when the password is wrong.
 */
export async function unlockPdf(bytes: Uint8Array, password: string): Promise<Unlocked> {
  const { PDFDocument } = await lib();
  const pdf = await openForEditing(await lib(), bytes, password);
  const pages = pdf.getPageCount();
  const out = await pdf.save({ useObjectStreams: true });

  const check = await PDFDocument.load(out, { updateMetadata: false });
  if (check.isEncrypted || check.getPageCount() !== pages) {
    throw new Error('The unlocked copy did not verify.');
  }
  return { bytes: out, pages };
}

export { PdfPasswordError };
