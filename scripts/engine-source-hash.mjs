// Prints a hash of the Rust image engine's sources. engine/build.sh stores it
// in engine/dist/source-hash.txt, and a unit test fails when the committed
// WebAssembly no longer matches the sources (someone edited engine/src
// without running `npm run engine:build`).
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const engine = join(dirname(fileURLToPath(import.meta.url)), '..', 'engine');

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

export function engineSourceHash() {
  const inputs = [join(engine, 'Cargo.toml'), join(engine, 'Cargo.lock'), join(engine, '.cargo', 'config.toml'), ...files(join(engine, 'src'))].sort();
  const hash = createHash('sha256');
  for (const file of inputs) {
    hash.update(relative(engine, file).replaceAll('\\', '/'));
    hash.update(readFileSync(file));
  }
  return hash.digest('hex');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(engineSourceHash());
