import { NextRequest, NextResponse } from 'next/server';
import { BusyError, mergeDocument, writeDocument } from '@/features/audio-to-document/server/ai';
import { MAX_PART_CHARS, isDocFormat } from '@/features/audio-to-document/logic/formats';
import { errorResponse } from '@/lib/http/errors';
import {
  BODY_LIMITS,
  RATE_LIMITS,
  checkRateLimit,
  exceedsBodyLimit,
  payloadTooLarge,
  readBodyWithinLimit,
  tooManyRequests,
} from '@/lib/rate-limit';

export const maxDuration = 60;

/** Notes from every part of a long recording, sent back to write one document. */
const MAX_MERGE_CHARS = 120_000;

/**
 * Writes the document from a transcript. Long recordings come in parts
 * (`part`/`total`); minutes, summaries and Q&A for those are then written in
 * one more call from the joined part notes (`merge: true`).
 */
export async function POST(req: NextRequest) {
  if (exceedsBodyLimit(req, BODY_LIMITS.audioDocument)) return payloadTooLarge('This transcript is too long.');
  const rateLimit = await checkRateLimit(req, RATE_LIMITS.audioDocument);
  if (!rateLimit.ok) {
    return tooManyRequests(rateLimit.retryAfterSec, 'Too many documents at once. Please wait a few minutes and try again.');
  }
  const limited = await readBodyWithinLimit(req, BODY_LIMITS.audioDocument);
  if (!limited) return payloadTooLarge('This transcript is too long.');

  try {
    const body = (await limited.json()) as Record<string, unknown>;
    const format = body.format;
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const merge = body.merge === true;

    if (!isDocFormat(format) || format === 'transcript') {
      return NextResponse.json({ error: 'Choose what to make from the recording.' }, { status: 400 });
    }
    if (text.length < 20) {
      return NextResponse.json({ error: 'There isn’t enough speech in this recording to write a document.' }, { status: 422 });
    }

    if (merge) {
      if (format === 'notes') return NextResponse.json({ error: 'Notes are not merged.' }, { status: 400 });
      if (text.length > MAX_MERGE_CHARS) return NextResponse.json({ error: 'This recording is too long.' }, { status: 413 });
      return NextResponse.json({ markdown: await mergeDocument(format, text) });
    }

    if (text.length > MAX_PART_CHARS) return NextResponse.json({ error: 'This part of the transcript is too long.' }, { status: 413 });
    const total = Number.isInteger(body.total) ? (body.total as number) : 1;
    const index = Number.isInteger(body.part) ? (body.part as number) : 0;
    if (total < 1 || total > 50 || index < 0 || index >= total) {
      return NextResponse.json({ error: 'Invalid part.' }, { status: 400 });
    }
    // Long recordings are written as notes part by part, then merged.
    const partFormat = total > 1 ? 'notes' : format;
    return NextResponse.json({ markdown: await writeDocument(partFormat, text, { index, total }) });
  } catch (error) {
    if (error instanceof BusyError) {
      return NextResponse.json({ error: error.message, busy: true }, { status: 503, headers: { 'Retry-After': String(error.retryAfterSec) } });
    }
    return errorResponse(error, { context: 'audio/document', fallback: 'The document couldn’t be written right now. Please try again.' });
  }
}
