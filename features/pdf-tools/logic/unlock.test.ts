import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NotAPdfError, PdfPasswordError, inspectPdf, unlockPdf } from './unlock';

/**
 * Fixtures were encrypted with qpdf, the way banks' statement systems do it:
 * user password "ade1990", in each common encryption scheme.
 */
const fixture = async (name: string) => new Uint8Array(await readFile(join(process.cwd(), 'test/fixtures/encrypted', name)));

/** Text as a viewer that knows no password sees it. */
async function textWithoutPassword(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: bytes.slice(), verbosity: 0 });
  const pdf = await task.promise;
  const texts: string[] = [];
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const content = await (await pdf.getPage(n)).getTextContent();
    texts.push(content.items.map((i) => ('str' in i ? i.str : '')).join(' '));
  }
  await task.destroy();
  return texts.join('\n');
}

describe('inspectPdf', () => {
  it('tells apart unprotected, restricted and password-protected PDFs', async () => {
    expect(await inspectPdf(await fixture('plain.pdf'))).toBe('none');
    expect(await inspectPdf(await fixture('restrict-256.pdf'))).toBe('restrictions');
    for (const name of ['rc4-40.pdf', 'rc4-128.pdf', 'aes-128.pdf', 'aes-256.pdf']) {
      expect(await inspectPdf(await fixture(name)), name).toBe('password');
    }
  });

  it('rejects a file that is not a PDF', async () => {
    await expect(inspectPdf(new TextEncoder().encode('hello'))).rejects.toBeInstanceOf(NotAPdfError);
  });
});

describe('unlockPdf', () => {
  it.each(['rc4-40.pdf', 'rc4-128.pdf', 'aes-128.pdf', 'aes-256.pdf'])(
    'removes the password from %s for good, keeping every page readable',
    async (name) => {
      const { bytes, pages } = await unlockPdf(await fixture(name), 'ade1990');
      expect(pages).toBe(2);
      // Opens with no password in an ordinary viewer, text intact.
      const text = await textWithoutPassword(bytes);
      expect(text).toContain('Statement of account');
      expect(text).toContain('Page two transactions');
      expect(text).toContain('Opening balance 12,500.00');
      expect(new TextDecoder('latin1').decode(bytes)).not.toMatch(/\/Encrypt\b/);
    },
  );

  it('refuses a wrong password and an empty one', async () => {
    const bytes = await fixture('aes-256.pdf');
    await expect(unlockPdf(bytes, 'wrong')).rejects.toBeInstanceOf(PdfPasswordError);
    await expect(unlockPdf(bytes, '')).rejects.toBeInstanceOf(PdfPasswordError);
  });

  it('removes print, copy and edit restrictions without a password', async () => {
    const { bytes } = await unlockPdf(await fixture('restrict-256.pdf'), '');
    expect(await inspectPdf(bytes)).toBe('none');
    expect(await textWithoutPassword(bytes)).toContain('Statement of account');
  });
});
