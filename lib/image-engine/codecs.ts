/**
 * WebP and AVIF encoders (Squoosh's libwebp and libavif builds, packaged by
 * jSquash, Apache-2.0), for the image worker.
 *
 * The codec builds are loaded directly rather than through jSquash's
 * `encode.js`: that file can pull in the multi-threaded AVIF build, whose
 * pthread worker imports itself and stalls the bundler. Threads need a
 * cross-origin-isolated page anyway, which this site is not.
 */
import { defaultOptions as AVIF_DEFAULTS } from '@jsquash/avif/meta.js';
import { defaultOptions as WEBP_DEFAULTS } from '@jsquash/webp/meta.js';

interface EncoderModule {
  encode(data: BufferSource, width: number, height: number, options: object): Uint8Array | null;
}
type Factory = (options: object) => Promise<EncoderModule>;

function instantiate(factory: unknown, base: string, wasm: string): Promise<EncoderModule> {
  return (factory as Factory)({ noInitialRun: true, locateFile: () => `${base}${wasm}` });
}

let webp: Promise<EncoderModule> | null = null;
let avif: Promise<EncoderModule> | null = null;

/** `base` is the URL folder the .wasm files are served from. */
export async function encodeWebp(base: string, img: ImageData, quality: number): Promise<ArrayBuffer> {
  // The image engine itself needs WebAssembly SIMD, so the SIMD build is always usable here.
  webp ??= import('@jsquash/webp/codec/enc/webp_enc_simd.js').then((m) => instantiate(m.default, base, 'webp_enc_simd.wasm'));
  const out = (await webp).encode(img.data, img.width, img.height, { ...WEBP_DEFAULTS, quality });
  if (!out) throw new Error('damaged: WebP encoding failed');
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer;
}

export async function encodeAvif(base: string, img: ImageData, quality: number): Promise<ArrayBuffer> {
  avif ??= import('@jsquash/avif/codec/enc/avif_enc.js').then((m) => instantiate(m.default, base, 'avif_enc.wasm'));
  // Speed 8 of 10: a few seconds on a phone instead of a minute, for a file
  // a few percent larger.
  const out = (await avif).encode(new Uint8Array(img.data.buffer), img.width, img.height, {
    ...AVIF_DEFAULTS,
    quality,
    speed: 8,
  });
  if (!out) throw new Error('damaged: AVIF encoding failed');
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer;
}
