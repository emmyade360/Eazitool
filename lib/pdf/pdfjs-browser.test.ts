import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PDFJS_ASSETS } from './pdfjs-browser';

const publicDir = join(process.cwd(), 'public');

describe('public pdf.js assets (run scripts/sync-pdf-worker.mjs)', () => {
  it('serves the worker that matches the installed pdfjs-dist', () => {
    const { version } = JSON.parse(readFileSync(join(process.cwd(), 'node_modules/pdfjs-dist/package.json'), 'utf8'));
    const worker = readFileSync(join(publicDir, 'pdf/pdf.worker.min.mjs'), 'utf8');
    expect(worker).toContain(`"${version}"`);
  });

  it('serves the decoders and fonts the loader points at', () => {
    expect(existsSync(join(publicDir, PDFJS_ASSETS.wasmUrl, 'openjpeg.wasm'))).toBe(true);
    expect(existsSync(join(publicDir, PDFJS_ASSETS.wasmUrl, 'jbig2.wasm'))).toBe(true);
    expect(existsSync(join(publicDir, PDFJS_ASSETS.cMapUrl, 'UniJIS-UTF16-H.bcmap'))).toBe(true);
    expect(existsSync(join(publicDir, PDFJS_ASSETS.standardFontDataUrl, 'FoxitSerif.pfb'))).toBe(true);
  });
});
