import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import {
  BODY_LIMITS,
  RATE_LIMITS,
  checkRateLimit,
  exceedsBodyLimit,
  payloadTooLarge,
  readBodyWithinLimit,
  tooManyRequests,
} from '@/lib/rate-limit';
import { attachmentDisposition } from '@/lib/http/content-disposition';
import { SHARP_INPUT_OPTIONS, clampQuality } from '@/lib/image/server-limits';
import { errorResponse } from '@/lib/http/errors';
import { isSupportedImage } from '@/lib/image/formats';
import { readableImageBuffer } from '@/lib/image/decode';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MIME: Record<string, string> = {
  jpeg: 'image/jpeg',
  jpg:  'image/jpeg',
  png:  'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  gif:  'image/gif',
  tiff: 'image/tiff',
  tif:  'image/tiff',
  heif: 'image/heif',
};

const EXT: Record<string, string> = {
  jpeg: 'jpg',
  jpg:  'jpg',
  png:  'png',
  webp: 'webp',
  avif: 'avif',
  gif:  'gif',
  tiff: 'tiff',
  tif:  'tiff',
  heif: 'heif',
};



export async function POST(req: NextRequest) {

  if (exceedsBodyLimit(req, BODY_LIMITS.media)) {
    return payloadTooLarge('Upload is too large.');
  }

  const rateLimit = await checkRateLimit(req, RATE_LIMITS.media);
  if (!rateLimit.ok) {
    return tooManyRequests(rateLimit.retryAfterSec, 'Too many conversions. Try again shortly.');
  }

  const limited = await readBodyWithinLimit(req, BODY_LIMITS.media);
  if (!limited) {
    return payloadTooLarge('Upload is too large.');
  }
  try {
    const form    = await limited.formData();
    const file    = form.get('file')    as File | null;
    const to      = (form.get('to')     as string | null)?.toLowerCase();
    const quality = clampQuality(parseInt((form.get('quality') as string | null) ?? '85', 10), 85);

    if (!file || !to) {
      return NextResponse.json({ error: 'Missing file or target format' }, { status: 400 });
    }

    if (!isSupportedImage(file)) {
      return NextResponse.json({ error: 'Only image files are accepted (JPEG, PNG, WebP, AVIF, GIF, TIFF, HEIC/HEIF, SVG).' }, { status: 415 });
    }

    if (!MIME[to]) {
      return NextResponse.json({ error: `Unsupported output format: ${to}` }, { status: 400 });
    }

    const buffer   = await readableImageBuffer(Buffer.from(await file.arrayBuffer()), file);
    let pipeline = sharp(buffer, { ...SHARP_INPUT_OPTIONS, density: 150 });

    if (to === 'jpeg' || to === 'jpg') {
      pipeline = pipeline.jpeg({ quality, mozjpeg: true });
    } else if (to === 'png') {
      pipeline = pipeline.png({ compressionLevel: 8 });
    } else if (to === 'webp') {
      pipeline = pipeline.webp({ quality });
    } else if (to === 'avif') {
      pipeline = pipeline.avif({ quality });
    } else if (to === 'gif') {
      pipeline = pipeline.gif();
    } else if (to === 'tiff' || to === 'tif') {
      pipeline = pipeline.tiff({ quality, compression: 'lzw' });
    } else if (to === 'heif') {
      pipeline = pipeline.heif({ quality, compression: 'av1' });
    }

    const outBuffer = await pipeline.toBuffer();
    const baseName  = file.name.replace(/\.[^.]+$/, '');
    const filename  = `${baseName}.${EXT[to]}`;
    const safeName = filename;

    return new NextResponse(new Uint8Array(outBuffer), {
      headers: {
        'Content-Type': MIME[to],
        'Content-Disposition': attachmentDisposition(safeName),
      },
    });
  } catch (err) {
    return errorResponse(err, { context: 'convert/image', fallback: 'Could not convert this image. It may be damaged or in an unsupported format.' });
  }
}
