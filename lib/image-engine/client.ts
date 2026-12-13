/**
 * The page side of the image engine: starts the worker on first use, sends
 * it jobs and turns its answers into Blobs. Call from client components only.
 */
import {
  ImageEngineError,
  engineCanWrite,
  engineErrorMessage,
  sniffContainer,
  type EngineOutput,
  type ImageJob,
} from './jobs';
import type { WorkerRequest, WorkerResponse } from './engine.worker';

export { EXTENSION_FOR, ImageEngineError, engineErrorMessage } from './jobs';
export type { EncodeFormat, ImageJob, ResizeFit } from './jobs';

/** Vercel rejects request bodies over 4.5 MB; stay under it for server fallbacks. */
export const SERVER_UPLOAD_LIMIT = 4 * 1024 * 1024;

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (out: EngineOutput) => void; reject: (err: Error) => void }>();

function failAll(err: ImageEngineError) {
  for (const job of pending.values()) job.reject(err);
  pending.clear();
}

function getWorker(): Worker {
  if (worker) return worker;
  const w = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module', name: 'image-engine' });
  w.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const msg = event.data;
    const job = pending.get(msg.id);
    if (!job) return;
    pending.delete(msg.id);
    if (msg.ok) {
      job.resolve(msg.out);
      return;
    }
    if (msg.kind === 'memory') resetWorker();
    job.reject(new ImageEngineError(msg.kind, msg.message));
  };
  w.onerror = (event) => {
    event.preventDefault();
    resetWorker();
    failAll(new ImageEngineError('unavailable', event.message || 'The image worker stopped.'));
  };
  worker = w;
  return w;
}

function resetWorker() {
  worker?.terminate();
  worker = null;
}

let simdCheck: boolean | null = null;
/** The engine is built with WebAssembly SIMD: Chrome 91+, Safari 16.4+, Firefox 89+. */
function hasWasmSimd(): boolean {
  if (simdCheck !== null) return simdCheck;
  try {
    // (module (func (result v128) i32.const 0 i8x16.splat i8x16.popcnt))
    simdCheck = WebAssembly.validate(
      new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]),
    );
  } catch {
    simdCheck = false;
  }
  return simdCheck;
}

export function engineAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined' &&
    typeof WebAssembly === 'object' &&
    typeof OffscreenCanvas !== 'undefined' &&
    hasWasmSimd()
  );
}

/** Runs one job in the worker. Rejects with an ImageEngineError. */
export async function runImageJob(file: Blob, job: ImageJob): Promise<EngineOutput> {
  if (!engineAvailable()) {
    throw new ImageEngineError('unavailable', 'This browser cannot run the image engine.');
  }
  const head = new Uint8Array(await file.slice(0, 512).arrayBuffer());
  const pixels = sniffContainer(head) === 'svg' ? await rasterizeSvg(file) : undefined;
  return new Promise<EngineOutput>((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    const request: WorkerRequest = { id, file, pixels, job };
    getWorker().postMessage(request, pixels ? [pixels.data.buffer] : []);
  });
}

/**
 * Workers can't draw SVG, so the page does: at twice its natural size (like
 * the server's 150 dpi), capped at 4096 px on the long side.
 */
async function rasterizeSvg(file: Blob): Promise<NonNullable<WorkerRequest['pixels']>> {
  const url = URL.createObjectURL(new Blob([file], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w0 = img.naturalWidth || 512;
    const h0 = img.naturalHeight || 512;
    const scale = Math.min(2, 4096 / Math.max(w0, h0));
    const width = Math.max(1, Math.round(w0 * scale));
    const height = Math.max(1, Math.round(h0 * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ImageEngineError('unavailable', 'Canvas is not available.');
    ctx.drawImage(img, 0, 0, width, height);
    return { width, height, data: ctx.getImageData(0, 0, width, height).data };
  } catch (err) {
    if (err instanceof ImageEngineError) throw err;
    throw new ImageEngineError('damaged', 'This SVG could not be drawn.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface ProcessedImage {
  blob: Blob;
  width: number | null;
  height: number | null;
  /** compress: whether the size target was met. */
  hit?: boolean;
}

/**
 * Runs `job` on the device. If the engine can't (old browser, out of memory,
 * a format it doesn't write) and `fallback` is given, runs that instead, as
 * long as the file is within `fallback.maxBytes`.
 */
export async function processImage(
  file: Blob,
  job: ImageJob,
  fallback?: { run: () => Promise<ProcessedImage>; maxBytes?: number },
): Promise<ProcessedImage> {
  const writes = job.kind === 'convert' ? job.to : job.kind === 'preview' ? 'jpeg' : job.format;
  if (!engineCanWrite(writes)) {
    if (fallback && file.size <= (fallback.maxBytes ?? Infinity)) return fallback.run();
    throw new Error('HEIF files can only be made from images under 4 MB. Choose JPG or AVIF for larger photos.');
  }
  try {
    const out = await runImageJob(file, job);
    return { blob: new Blob([out.bytes], { type: out.mime }), width: out.width, height: out.height, hit: out.hit };
  } catch (err) {
    if (!(err instanceof ImageEngineError)) throw err;
    // A too-large picture fails on the server as well; anything else is worth a second try.
    const canRetry = fallback && err.kind !== 'too-large' && file.size <= (fallback.maxBytes ?? Infinity);
    if (!canRetry) throw new Error(err.kind === 'too-large' && err.message.startsWith('Output') ? err.message : engineErrorMessage(err.kind));
    try {
      return await fallback.run();
    } catch (fallbackErr) {
      // The engine's reason is usually the more useful one.
      throw new Error(err.kind === 'unavailable' && fallbackErr instanceof Error ? fallbackErr.message : engineErrorMessage(err.kind));
    }
  }
}
