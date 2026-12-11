// Copies the pdf.js worker that matches the installed pdfjs-dist into
// public/pdf/, where the browser tools load it from. A worker from another
// pdfjs version breaks PDF tools at runtime and can reintroduce fixed
// security bugs, so this runs before every dev server and build.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve('pdfjs-dist/package.json', { paths: [root] }));
const { version } = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));

const source = join(pkgDir, 'build', 'pdf.worker.min.mjs');
const target = join(root, 'public', 'pdf', 'pdf.worker.min.mjs');
mkdirSync(dirname(target), { recursive: true });
copyFileSync(source, target);
console.log(`pdf.js worker ${version} → public/pdf/pdf.worker.min.mjs`);
