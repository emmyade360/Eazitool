// Copies the pdf.js worker and its decoder assets that match the installed
// pdfjs-dist into public/pdf/, where the browser tools load them from. A
// worker from another pdfjs version breaks PDF tools at runtime and can
// reintroduce fixed security bugs, so this runs before every dev server and
// build.
//
// - wasm/: JPEG 2000 and JBIG2 image decoders (common in scanned PDFs)
// - cmaps/: character maps for CJK and other non-Latin fonts
// - standard_fonts/: the 14 standard PDF fonts, for PDFs that don't embed them
// - iccs/: colour profile for CMYK images
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve('pdfjs-dist/package.json', { paths: [root] }));
const { version } = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));

const publicDir = join(root, 'public', 'pdf');
mkdirSync(publicDir, { recursive: true });
copyFileSync(join(pkgDir, 'build', 'pdf.worker.min.mjs'), join(publicDir, 'pdf.worker.min.mjs'));
for (const dir of ['wasm', 'cmaps', 'standard_fonts', 'iccs']) {
  rmSync(join(publicDir, dir), { recursive: true, force: true });
  cpSync(join(pkgDir, dir), join(publicDir, dir), { recursive: true });
}
console.log(`pdf.js ${version} worker and assets → public/pdf/`);
