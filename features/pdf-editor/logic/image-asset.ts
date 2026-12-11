import type { ImageAsset } from '../model/types';

/** Longest side kept for inserted pictures: sharp in print, light in the file. */
export const MAX_IMAGE_SIDE = 2000;

async function canvasToBytes(canvas: HTMLCanvasElement, type: 'image/png' | 'image/jpeg') {
  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read the image.'))), type, 0.9),
  );
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Turns any picture the browser can decode into a PNG or JPEG that pdf-lib can
 * embed, scaled down if huge. JPEGs stay JPEG (smaller); everything else
 * becomes PNG so transparency (signatures, logos) survives.
 */
export async function imageFileToAsset(file: Blob): Promise<ImageAsset> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('That file isn’t an image this browser can open. Try a JPG or PNG.');
  }
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const isJpeg = file.type === 'image/jpeg';
  if (isJpeg && scale === 1) {
    bitmap.close();
    return { bytes: new Uint8Array(await file.arrayBuffer()), kind: 'jpg', width, height };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  if (isJpeg) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const kind = isJpeg ? 'jpg' : 'png';
  return { bytes: await canvasToBytes(canvas, isJpeg ? 'image/jpeg' : 'image/png'), kind, width, height };
}
