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
import { SHARP_INPUT_OPTIONS, clampQuality, outputSizeError } from '@/lib/image/server-limits';
import { errorResponse } from '@/lib/http/errors';
import { isSupportedImage } from '@/lib/image/formats';
import { readableImageBuffer } from '@/lib/image/decode';

export const maxDuration = 60;

const MIME: Record<string, string> = {
  jpeg: 'image/jpeg',
  jpg:  'image/jpeg',
  png:  'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
};

const EXT: Record<string, string> = {
  jpeg: 'jpg',
  jpg:  'jpg',
  png:  'png',
  webp: 'webp',
  avif: 'avif',
};


export async function POST(req: NextRequest) {

  if (exceedsBodyLimit(req, BODY_LIMITS.media)) {
    return payloadTooLarge('Upload is too large.');
  }

  const rateLimit = await checkRateLimit(req, RATE_LIMITS.media);
  if (!rateLimit.ok) {
    return tooManyRequests(rateLimit.retryAfterSec, 'Too many images processed. Try again shortly.');
  }

  const limited = await readBodyWithinLimit(req, BODY_LIMITS.media);
  if (!limited) {
    return payloadTooLarge('Upload is too large.');
  }
  try {
    const form    = await limited.formData();
    const file    = form.get('file')    as File | null;
    const scale   = parseInt((form.get('scale')   as string | null) ?? '2', 10);
    const format  = (form.get('format') as string | null)?.toLowerCase() ?? 'png';
    const quality = clampQuality(parseInt((form.get('quality') as string | null) ?? '90', 10), 90);

    if (!file) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
    }
    if (!isSupportedImage(file)) {
      return NextResponse.json(
        { error: 'Please upload a JPEG, PNG, WebP, AVIF, GIF, TIFF, HEIC or SVG image.' },
        { status: 415 }
      );
    }
    if (![2, 3, 4].includes(scale)) {
      return NextResponse.json({ error: 'Scale must be 2, 3, or 4.' }, { status: 400 });
    }
    if (!MIME[format]) {
      return NextResponse.json({ error: `Unsupported output format: ${format}` }, { status: 400 });
    }

    const buffer   = await readableImageBuffer(Buffer.from(await file.arrayBuffer()), file);
    const meta     = await sharp(buffer, SHARP_INPUT_OPTIONS).metadata();
    const origW    = meta.width  ?? 0;
    const origH    = meta.height ?? 0;

    if (origW === 0 || origH === 0) {
      return NextResponse.json({ error: 'Could not read image dimensions.' }, { status: 422 });
    }

    const newW = origW * scale;
    const newH = origH * scale;
    const sizeError = outputSizeError(newW, newH);
    if (sizeError) {
      return NextResponse.json({ error: `${sizeError} Use a smaller scale factor.` }, { status: 422 });
    }

    // Lanczos3 is the gold-standard resampling kernel for upscaling:
    // it preserves fine detail and sharpness better than bilinear or bicubic.
    let pipeline = sharp(buffer, SHARP_INPUT_OPTIONS).resize(newW, newH, {
      kernel: sharp.kernel.lanczos3,
      withoutEnlargement: false,
    });

    if (format === 'jpeg' || format === 'jpg') {
      pipeline = pipeline.jpeg({ quality, mozjpeg: true });
    } else if (format === 'png') {
      pipeline = pipeline.png({ compressionLevel: 7 });
    } else if (format === 'webp') {
      pipeline = pipeline.webp({ quality, lossless: quality === 100 });
    } else if (format === 'avif') {
      pipeline = pipeline.avif({ quality });
    }

    const outBuffer = await pipeline.toBuffer();
    const baseName  = file.name.replace(/\.[^.]+$/, '');
    const filename  = `${baseName}_${scale}x.${EXT[format]}`;
    const safeName = filename;

    return new NextResponse(new Uint8Array(outBuffer), {
      headers: {
        'Content-Type': MIME[format],
        'Content-Disposition': attachmentDisposition(safeName),
        'X-Original-Width':  String(origW),
        'X-Original-Height': String(origH),
        'X-Output-Width':    String(newW),
        'X-Output-Height':   String(newH),
      },
    });
  } catch (err) {
    return errorResponse(err, { context: 'image/upscale', fallback: 'Could not enlarge this image. It may be damaged or in an unsupported format.' });
  }
}
