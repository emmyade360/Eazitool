/**
 * Canvas → Blob that always finishes.
 *
 * Chromium encodes `canvas.toBlob()` in idle time, and on a busy page the
 * callback can be starved for many seconds or never arrive — the "Place
 * signature" button then did nothing. Small canvases are encoded
 * synchronously (a few milliseconds); large ones still use toBlob, so the page
 * stays responsive, with a synchronous fallback if it stalls.
 */

const SYNC_MAX_PIXELS = 1_000_000;
const TOBLOB_TIMEOUT_MS = 4000;

export function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^;,]+)(;base64)?,([\s\S]*)$/.exec(dataUrl);
  if (!match) throw new Error('Could not encode the image.');
  const [, type, base64, payload] = match;
  if (!base64) return new Blob([decodeURIComponent(payload)], { type });
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

function encodeSync(canvas: HTMLCanvasElement, type: string, quality?: number): Blob {
  const dataUrl = canvas.toDataURL(type, quality);
  // Browsers fall back to PNG for types they cannot write (e.g. WebP in old Safari).
  return dataUrlToBlob(dataUrl);
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png', quality?: number): Promise<Blob> {
  if (canvas.width * canvas.height <= SYNC_MAX_PIXELS) {
    try {
      return Promise.resolve(encodeSync(canvas, type, quality));
    } catch (err) {
      return Promise.reject(err instanceof Error ? err : new Error('Could not encode the image.'));
    }
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      fn();
    };
    const timer = window.setTimeout(() => {
      finish(() => {
        try {
          resolve(encodeSync(canvas, type, quality));
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Could not encode the image.'));
        }
      });
    }, TOBLOB_TIMEOUT_MS);
    canvas.toBlob(
      (blob) => finish(() => (blob ? resolve(blob) : reject(new Error('Could not encode the image.')))),
      type,
      quality,
    );
  });
}
