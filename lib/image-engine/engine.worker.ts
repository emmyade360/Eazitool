/// <reference lib="webworker" />
/**
 * Runs image jobs off the page's main thread, so the screen never freezes
 * while a 12 MP photo is processed.
 *
 * Decoding: the Rust engine (JPG, PNG, GIF, TIFF, WebP, BMP), libheif (iPhone
 * HEIC) and the browser itself (AVIF). Encoding: the Rust engine (JPG, PNG,
 * GIF, TIFF) and Squoosh's codecs via jSquash (WebP, AVIF). Nothing is
 * uploaded.
 */
import initEngine, { Picture } from '@/engine/dist/eazitool_engine.js';
import { outputSizeError } from '@/lib/image/server-limits';
import { encodeAvif, encodeWebp as encodeWebpImage } from './codecs';
import {
  ImageEngineError,
  MIME_FOR,
  clampQuality,
  kindOfEngineMessage,
  sniffContainer,
  type EncodeFormat,
  type EngineOutput,
  type ImageJob,
} from './jobs';

export interface WorkerRequest {
  id: number;
  file: Blob;
  /** Pixels the page drew itself (SVG); skips decoding. */
  pixels?: { width: number; height: number; data: Uint8ClampedArray };
  job: ImageJob;
}

export type WorkerResponse =
  | { id: number; ok: true; out: EngineOutput }
  | { id: number; ok: false; kind: ImageEngineError['kind']; message: string };

/** Copied here by scripts/sync-engine-assets.mjs. */
const ASSETS = '/engine/';

declare const self: DedicatedWorkerGlobalScope;

let engineReady: Promise<unknown> | null = null;
async function engine() {
  try {
    await (engineReady ??= initEngine({ module_or_path: `${ASSETS}eazitool_engine_bg.wasm` }));
  } catch (err) {
    // No WebAssembly SIMD (old iPhones), or the download failed: let the page
    // fall back, and try loading again next time.
    engineReady = null;
    throw new ImageEngineError('unavailable', `Image engine failed to load: ${err instanceof Error ? err.message : err}`);
  }
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, file, pixels, job } = event.data;
  try {
    const out = await run(file, pixels, job);
    self.postMessage({ id, ok: true, out } satisfies WorkerResponse, [out.bytes]);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const kind = err instanceof ImageEngineError ? err.kind : kindOfEngineMessage(message);
    self.postMessage({ id, ok: false, kind, message } satisfies WorkerResponse);
    // After a WebAssembly trap the engine's memory can't be trusted; the page
    // starts a fresh worker for the next job.
    if (err instanceof WebAssembly.RuntimeError) self.close();
  }
};

async function run(file: Blob, pixels: WorkerRequest['pixels'], job: ImageJob): Promise<EngineOutput> {
  await engine();
  const owned: Picture[] = [];
  const keep = (p: Picture) => (owned.push(p), p);
  try {
    const source = keep(await load(file, pixels));
    switch (job.kind) {
      case 'preview': {
        const small =
          Math.max(source.width, source.height) > job.maxEdge ? keep(source.resize(job.maxEdge, job.maxEdge, 'inside')) : source;
        return output(small.encodeJpeg(80), 'jpeg', source.width, source.height);
      }
      case 'convert':
        return output(await encode(source, job.to, job.quality), job.to, source.width, source.height);
      case 'resize': {
        const w = job.width ?? 0;
        const h = job.height ?? 0;
        guardSize(predictSize(source, w, h, job.fit));
        const resized = keep(source.resize(w, h, job.fit));
        return output(await encode(resized, job.format, job.quality), job.format, resized.width, resized.height);
      }
      case 'enlarge': {
        const w = source.width * job.scale;
        const h = source.height * job.scale;
        guardSize({ width: w, height: h });
        const big = keep(source.resize(w, h, 'fill'));
        return output(await encode(big, job.format, job.quality), job.format, big.width, big.height);
      }
      case 'compress': {
        if (job.format === 'jpeg') {
          const result = source.compressJpeg(job.targetBytes, job.maxDimension);
          try {
            return { ...output(result.bytes, 'jpeg', result.width, result.height), hit: result.hit };
          } finally {
            result.free();
          }
        }
        return await compressWebp(source, job.targetBytes, job.maxDimension, keep);
      }
    }
    throw new ImageEngineError('unsupported', 'Unknown image job.');
  } finally {
    for (const p of owned) p.free();
  }
}

function output(bytes: Uint8Array | ArrayBuffer, format: EncodeFormat, width: number, height: number): EngineOutput {
  const buffer =
    bytes instanceof ArrayBuffer ? bytes : (bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  return { bytes: buffer, mime: MIME_FOR[format], width, height };
}

function predictSize(src: Picture, w: number, h: number, fit: string): { width: number; height: number } {
  if (w && h) {
    if (fit !== 'inside') return { width: w, height: h };
    const scale = Math.min(w / src.width, h / src.height);
    return { width: Math.round(src.width * scale), height: Math.round(src.height * scale) };
  }
  return w ? { width: w, height: Math.round((w * src.height) / src.width) } : { width: Math.round((h * src.width) / src.height), height: h };
}

function guardSize({ width, height }: { width: number; height: number }) {
  const error = outputSizeError(width, height);
  if (error) throw new ImageEngineError('too-large', error);
}

// ── Decoding ────────────────────────────────────────────────────────────────

async function load(file: Blob, pixels: WorkerRequest['pixels']): Promise<Picture> {
  if (pixels) return fromImageData(pixels);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const container = sniffContainer(bytes);
  if (container === 'heif') return fromImageData(await decodeHeif(bytes));
  if (container === 'avif') return fromImageData(await decodeWithBrowser(bytes, 'image/avif'));
  if (container === 'svg') throw new ImageEngineError('unsupported', 'SVG has to be drawn on the page first.');
  try {
    return Picture.decode(bytes);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (kindOfEngineMessage(message) !== 'unsupported') throw err;
    // JPEG-compressed TIFFs (scanners, and sharp's default) aren't covered by
    // the Rust decoder; UTIF reads them.
    if (isTiff(bytes)) return fromImageData(await decodeTiff(bytes));
    // Anything else the browser itself can draw.
    return fromImageData(await decodeWithBrowser(bytes, file.type));
  }
}

function isTiff(b: Uint8Array): boolean {
  return b.length > 4 && ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 42) || (b[0] === 0x4d && b[1] === 0x4d && b[3] === 42));
}

async function decodeTiff(bytes: Uint8Array): Promise<{ width: number; height: number; data: Uint8ClampedArray }> {
  const UTIF = (await import('utif')).default;
  try {
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const pages = UTIF.decode(buffer);
    const page = pages[0];
    if (!page) throw new Error('no pages');
    UTIF.decodeImage(buffer, page, pages);
    const rgba = UTIF.toRGBA8(page);
    return { width: page.width, height: page.height, data: new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength) };
  } catch {
    throw new ImageEngineError('damaged', 'This TIFF file could not be read.');
  }
}

function fromImageData(img: { width: number; height: number; data: Uint8ClampedArray }): Picture {
  return Picture.fromRgba(img.width, img.height, new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength));
}

async function decodeWithBrowser(bytes: Uint8Array, type: string): Promise<ImageData> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type }));
  } catch {
    throw new ImageEngineError('unsupported', 'The browser could not read this image.');
  }
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ImageEngineError('unavailable', 'No 2D canvas in this worker.');
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

interface HeifImage {
  get_width(): number;
  get_height(): number;
  display(target: { data: Uint8ClampedArray; width: number; height: number }, done: (out: unknown) => void): void;
  free(): void;
}
interface LibHeif {
  HeifDecoder: new () => { decode(bytes: Uint8Array): HeifImage[] };
}

let heifReady: Promise<LibHeif> | null = null;
function libheif(): Promise<LibHeif> {
  // libheif's ES module build, with its WebAssembly inlined (about 1.4 MB),
  // served from public/engine/ and fetched only when a HEIC photo is opened.
  // It is not bundled: its Node.js branches reference modules browsers lack.
  heifReady ??= import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${ASSETS}libheif-bundle.mjs`).then(
    (mod: { default: (options: object) => unknown }) =>
      new Promise<LibHeif>((resolve, reject) => {
        // With the WebAssembly inlined, the runtime can finish starting before
        // the factory even returns, so either side may be the one to resolve.
        let ready = false;
        // Declared before the factory call: a `const` would still be in its
        // temporal dead zone if the runtime calls back synchronously.
        // eslint-disable-next-line prefer-const
        let instance: LibHeif | undefined;
        const done = () => instance && resolve({ HeifDecoder: instance.HeifDecoder });
        instance = mod.default({
          onRuntimeInitialized: () => {
            ready = true;
            done();
          },
          onAbort: (reason: unknown) => reject(new ImageEngineError('unavailable', `HEIC decoder failed to load: ${reason}`)),
        }) as LibHeif;
        if (ready) done();
      }),
  );
  heifReady.catch(() => {
    heifReady = null;
  });
  return heifReady;
}

async function decodeHeif(bytes: Uint8Array): Promise<ImageData> {
  const lib = await libheif();
  const images = new lib.HeifDecoder().decode(bytes);
  if (!images.length) throw new ImageEngineError('damaged', 'No picture found in this HEIC file.');
  // The first image is the primary photo; the rest are thumbnails or depth maps.
  const [primary, ...rest] = images;
  try {
    const width = primary.get_width();
    const height = primary.get_height();
    const target = new ImageData(width, height);
    await new Promise<void>((resolve, reject) =>
      primary.display({ data: target.data, width, height }, (out) =>
        out ? resolve() : reject(new ImageEngineError('damaged', 'This HEIC photo could not be decoded.')),
      ),
    );
    return target;
  } finally {
    for (const img of [primary, ...rest]) img.free();
  }
}

// ── Encoding ────────────────────────────────────────────────────────────────

async function encode(pic: Picture, format: EncodeFormat, quality: number): Promise<Uint8Array | ArrayBuffer> {
  const q = clampQuality(quality);
  switch (format) {
    case 'jpeg':
      return pic.encodeJpeg(q);
    case 'png':
      return pic.encodePng();
    case 'gif':
      return pic.encodeGif();
    case 'tiff':
      return pic.encodeTiff();
    case 'webp':
      return encodeWebp(pic, q);
    case 'avif':
      return encodeAvif(ASSETS, toImageData(pic), q);
    case 'heif':
      throw new ImageEngineError('unsupported', 'HEIF output is made on the server.');
  }
}

function encodeWebp(pic: Picture, quality: number): Promise<ArrayBuffer> {
  return encodeWebpImage(ASSETS, toImageData(pic), quality);
}

function toImageData(pic: Picture): ImageData {
  return new ImageData(new Uint8ClampedArray(pic.rgba().buffer as ArrayBuffer), pic.width, pic.height);
}

/** The compress-to-size search for WebP; JPEG runs the same search in Rust. */
async function compressWebp(
  source: Picture,
  targetBytes: number,
  maxDimension: number,
  keep: (p: Picture) => Picture,
): Promise<EngineOutput> {
  let current =
    maxDimension > 0 && Math.max(source.width, source.height) > maxDimension
      ? keep(source.resize(maxDimension, maxDimension, 'inside'))
      : source;
  let smallest: EngineOutput | null = null;

  for (let step = 0; step <= 6; step++) {
    const top = await encodeWebp(current, 95);
    if (top.byteLength <= targetBytes) return { ...output(top, 'webp', current.width, current.height), hit: true };
    let lo = 30;
    let hi = 94;
    let best: ArrayBuffer | null = null;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const bytes = await encodeWebp(current, mid);
      if (bytes.byteLength <= targetBytes) {
        best = bytes;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (best) return { ...output(best, 'webp', current.width, current.height), hit: true };

    const floor = await encodeWebp(current, 30);
    if (!smallest || floor.byteLength < smallest.bytes.byteLength) {
      smallest = { ...output(floor, 'webp', current.width, current.height), hit: false };
    }
    if (Math.max(current.width, current.height) <= 100) break;
    const shrink = Math.min(Math.sqrt(targetBytes / floor.byteLength) * 0.9, 0.85);
    current = keep(current.resize(Math.max(1, Math.round(current.width * shrink)), 0, 'fill'));
  }
  if (!smallest) throw new ImageEngineError('damaged', 'Could not encode the image.');
  return smallest;
}
