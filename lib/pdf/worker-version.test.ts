import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('public pdf.js worker', () => {
  it('matches the installed pdfjs-dist (run scripts/sync-pdf-worker.mjs)', () => {
    const { version } = JSON.parse(readFileSync(join(process.cwd(), 'node_modules/pdfjs-dist/package.json'), 'utf8'));
    const worker = readFileSync(join(process.cwd(), 'public/pdf/pdf.worker.min.mjs'), 'utf8');
    expect(worker).toContain(`"${version}"`);
  });
});
