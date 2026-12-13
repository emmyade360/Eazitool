// Copies the WebAssembly files (and libheif's loader) the in-browser image engine loads into
// public/engine/, where lib/image-engine/engine.worker.ts fetches them:
//
// - eazitool_engine_bg.wasm: our Rust engine (engine/, built by
//   `npm run engine:build` and committed in engine/dist/)
// - libheif-bundle.mjs: iPhone HEIC decoder, WebAssembly inlined (libheif-js,
//   LGPL-3.0, unmodified)
// - webp_enc_simd.wasm, avif_enc.wasm: Squoosh's WebP and AVIF encoders (jSquash, Apache-2.0)
//
// Runs before every dev server and build, so the files always match the
// installed packages.
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const pkg = (name) => dirname(require.resolve(`${name}/package.json`, { paths: [root] }));

const out = join(root, 'public', 'engine');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const files = [
  [join(root, 'engine', 'dist', 'eazitool_engine_bg.wasm'), 'eazitool_engine_bg.wasm'],
  [join(pkg('libheif-js'), 'libheif-wasm', 'libheif-bundle.mjs'), 'libheif-bundle.mjs'],
  [join(pkg('@jsquash/webp'), 'codec', 'enc', 'webp_enc_simd.wasm'), 'webp_enc_simd.wasm'],
  [join(pkg('@jsquash/avif'), 'codec', 'enc', 'avif_enc.wasm'), 'avif_enc.wasm'],
];
for (const [from, name] of files) copyFileSync(from, join(out, name));
console.log(`image engine: ${files.length} WebAssembly files → public/engine/`);
