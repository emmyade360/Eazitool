import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { engineSourceHash } from '../../scripts/engine-source-hash.mjs';
import { initSync, Picture } from '../../engine/dist/eazitool_engine.js';

const root = join(__dirname, '..', '..');

describe('committed image engine build', () => {
  it('matches the Rust sources (run `npm run engine:build` after editing engine/)', () => {
    const built = readFileSync(join(root, 'engine', 'dist', 'source-hash.txt'), 'utf8').trim();
    expect(built).toBe(engineSourceHash());
  });

  it('loads and round-trips a picture', () => {
    initSync({ module: readFileSync(join(root, 'engine', 'dist', 'eazitool_engine_bg.wasm')) });
    const rgba = new Uint8Array(64 * 48 * 4).fill(200);
    const pic = Picture.fromRgba(64, 48, rgba);
    const half = pic.resize(32, 0, 'fill');
    const jpeg = half.encodeJpeg(85);
    const back = Picture.decode(jpeg);
    expect([back.width, back.height]).toEqual([32, 24]);
    for (const p of [pic, half, back]) p.free();
  });
});
